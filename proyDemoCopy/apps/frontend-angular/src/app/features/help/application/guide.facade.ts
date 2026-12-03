import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, type Subscription } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { HelpRepository } from '../domain/help.repository.port';
import type { BotMode, GuideTurn } from '../domain/models/help';

// [GuideSession · 2026-11-25 · pedido del usuario «Soporte y Guía con SESIONES N registradas como el Tutor»]: índice de MIS conversaciones (id del servidor + título + modo)
// ponytail: el índice vive en localStorage (FastAPI no expone «listar mis conversaciones» del Guía); el contenido se carga del servidor al abrirla → endpoint GET /help/conversations si hace falta multi-dispositivo
export interface GuideSession { id: string; mode: BotMode; title: string; at: string }
const SESSIONS_KEY = 'aula.guide.sessions';
const readSessions = (): GuideSession[] => {
  try {
    return JSON.parse(localStorage.getItem(SESSIONS_KEY) ?? '[]') as GuideSession[]; // `JSON.parse` (ES5): índice guardado
  } catch {
    return []; // Índice corrupto → empezar de cero
  }
};
// [GuideFacade · Aplicación]: casos de uso «preguntar al Agente Guía (SSE)», «valorar respuesta» y «borrar conversación» + estado con signals | [Patrón]: Facade + Observer + State (idle/streaming/error) | [Principio]: SRP + DIP | [Paradigma]: Reactivo (signals; RxJS solo en el flujo)
// [Contexto]: envía la ruta actual (`location.pathname`) y el idioma de la interfaz → «en esta pantalla…» · el rol lo pone el JWT en el servidor

@Injectable()
export class GuideFacade {
  private readonly repo = inject(HelpRepository);
  private readonly i18n = inject(I18nService);
  private sub?: Subscription;

  readonly turns = signal<GuideTurn[]>([]);
  readonly sessionId = signal<string | undefined>(undefined);
  readonly streaming = signal(false);
  readonly error = signal<string | null>(null);
  readonly isEmpty = computed(() => this.turns().length === 0);
  readonly mode = signal<BotMode>('guide');
  // [sessions · 2026-11-25]: todas las sesiones guardadas y las del modo activo (Soporte · Guía), más recientes primero | `computed` (signals)
  private readonly allSessions = signal<GuideSession[]>(readSessions());
  readonly sessions = computed(() => this.allSessions().filter((x) => x.mode === this.mode()));
  readonly loadingSession = signal(false); // [2026-10-19 → 2026-10-28]: Soporte · Guía (cada modo es una conversación aparte; sin tutor) · «guide» por defecto (el manual /ayuda lo usa así)

  constructor() {
    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe()); // Cerrar el widget/página cancela la respuesta en curso
  }

  ask(message: string, route: string = location.pathname): void {
    const text = message.trim();
    if (text.length < 2 || this.streaming()) return;
    this.error.set(null);
    this.streaming.set(true);
    this.turns.update((t) => [...t, { role: 'user', content: text }, { role: 'assistant', content: '' }]);
    this.sub = this.repo.ask({ message: text, sessionId: this.sessionId(), route: /^\/[\w\-/]*$/.test(route) ? route : undefined, locale: this.i18n.locale(), mode: this.mode() }).subscribe({
      next: (chunk) => {
        switch (chunk.type) {
          case 'session':
            this.sessionId.set(chunk.sessionId);
            this.remember(chunk.sessionId, text); // [2026-11-25]: la sesión nueva entra en «Sesiones»
            break;
          case 'token':
            this.patchLast((last) => ({ content: last.content + chunk.text }));
            break;
          case 'sources':
            this.patchLast(() => ({ sources: chunk.sources, answeredBy: chunk.answeredBy, degraded: chunk.degraded }));
            break;
          case 'done':
            this.streaming.set(false);
            break;
        }
      },
      error: (err: unknown) => {
        // [2026-10-27 · Nunca solo un error]: el turno vacío del agente se rellena con una respuesta amable (FAQ y manual) + el detalle técnico en la alerta
        const reply = this.i18n.t().help.unavailableReply;
        this.turns.update((t) => {
          const last = t.at(-1);
          if (last?.role !== 'assistant') return t;
          return [...t.slice(0, -1), last.content ? last : { ...last, content: reply, answeredBy: 'none', degraded: true, offline: true }];
        });
        this.error.set(err instanceof Error ? err.message : String(err));
        this.streaming.set(false);
      },
      complete: () => this.streaming.set(false),
    });
  }

  // [rate]: `index` = posición del turno del agente (la misma que guarda FastAPI) → NestJS lee la pregunta real de la conversación
  async rate(index: number, helpful: boolean): Promise<void> {
    const turn = this.turns()[index];
    const session = this.sessionId();
    if (!turn || turn.role !== 'assistant' || !session) return;
    try {
      await firstValueFrom(this.repo.rate(session, index, helpful, turn.answeredBy ?? 'llm', location.pathname));
      this.turns.update((t) => t.map((x, i) => (i === index ? { ...x, rating: helpful } : x)));
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
    }
  }

  // [setMode]: cambiar de modo empieza otra conversación (el contexto de soporte no se mezcla con el de la guía)
  setMode(mode: BotMode): void {
    if (mode === this.mode()) return;
    void this.clear();
    this.mode.set(mode);
  }

  // [reset · 2026-11-09]: «Nueva conversación» → empieza de cero sin borrar la anterior del servidor
  reset(): void {
    this.sub?.unsubscribe();
    this.turns.set([]);
    this.sessionId.set(undefined);
    this.streaming.set(false);
    this.error.set(null);
  }

  // [clear]: borra la conversación en el servidor (si existe) y empieza de cero
  async clear(): Promise<void> {
    this.sub?.unsubscribe();
    const session = this.sessionId();
    this.turns.set([]);
    this.sessionId.set(undefined);
    this.streaming.set(false);
    this.error.set(null);
    if (session) {
      this.forget(session); // [2026-11-25]: fuera de «Sesiones»
      await firstValueFrom(this.repo.deleteConversation(session)).catch(() => undefined); // Caducada en el servidor = ya borrada
    }
  }

  // [open · 2026-11-25]: reabre una sesión guardada → turnos desde el servidor | sesión caducada → se quita del índice
  async open(id: string): Promise<void> {
    if (id === this.sessionId() || this.streaming()) return;
    this.sub?.unsubscribe();
    this.loadingSession.set(true);
    this.error.set(null);
    try {
      this.turns.set(await firstValueFrom(this.repo.conversation(id)));
      this.sessionId.set(id);
    } catch {
      this.forget(id);
      this.error.set(this.i18n.t().help.unavailableReply);
    } finally {
      this.loadingSession.set(false);
    }
  }

  // [remember / forget]: alta y baja en el índice (inmutable) + persistencia | `localStorage.setItem` (Web Storage API)
  private remember(id: string, firstMessage: string): void {
    if (this.allSessions().some((x) => x.id === id)) return;
    this.persist([{ id, mode: this.mode(), title: firstMessage.slice(0, 60), at: new Date().toISOString() }, ...this.allSessions()].slice(0, 50));
  }

  forget(id: string): void {
    this.persist(this.allSessions().filter((x) => x.id !== id));
  }

  private persist(list: GuideSession[]): void {
    this.allSessions.set(list);
    try {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(list));
    } catch {
      /* Almacenamiento lleno o bloqueado: el índice vive solo en memoria */
    }
  }

  private patchLast(patch: (last: GuideTurn) => Partial<GuideTurn>): void {
    this.turns.update((t) => {
      const last = t.at(-1);
      return last?.role === 'assistant' ? [...t.slice(0, -1), { ...last, ...patch(last) }] : t;
    });
  }
}
