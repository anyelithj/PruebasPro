import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { I18nService } from '@core/i18n/i18n.service';
import { ButtonComponent } from '@shared/ui/atoms/button/button.component';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { LevelTintDirective } from '@shared/ui/atoms/level-tint/level-tint.directive';
import { TextInputComponent } from '@shared/ui/atoms/text-input/text-input.component';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { AssistantFacade } from '../../application/assistant.facade';
import {
  TUTOR_LANGUAGES,
  TUTOR_LEVELS,
  usagePercent,
  type ConversationSummary,
  type TutorLanguage,
  type TutorLevel,
} from '../../domain/models/assistant';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { ConversationChatComponent } from '../components/conversation-chat.component';
import { ConversationListComponent } from '../components/conversation-list.component';
import { LanguageUsageMeterComponent } from '../components/language-usage-meter.component';
import { GuideChatComponent } from '@features/help/presentation/components/guide-chat.component';
import { GuideFacade } from '@features/help/application/guide.facade';
import { HELP_PROVIDERS } from '@features/help/help.routes';
import { DictationButtonComponent } from '@shared/ui/atoms/dictation-button/dictation-button.component'; // [2026-11-24]: micrófono dentro del campo (átomo compartido con los chats)
// [AssistantPage · Presentación]: chat conversacional con el tutor RAG (respuesta en streaming) + [2026-10-28] «Mis conversaciones» (abrir, renombrar, eliminar), editar/eliminar mensajes y uso del idioma meta | [Patrón]: Container (inyecta la fachada, sin HTTP) | [Principio]: SRP + DIP | [Paradigma]: Declarativo + Reactivo
// [A11y]: etiqueta visible para el mensaje e idioma · Enter envía y Mayús+Enter salta de línea · avisos de IA y errores con roles adecuados · borrados con diálogo modal (sin window.confirm)
// [Responsive]: < lg → la lista va plegada encima del chat (<details>) · ≥ lg → columna lateral de 18 rem

// [Nombre legible por idioma]: `Intl.DisplayNames` (ECMA-402) → «inglés», «francés»… sin tabla propia
const languageName = (code: string, locale: string) =>
  new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code;

// [PendingDelete]: qué espera confirmación en el diálogo | unión discriminada por `kind`

type PendingDelete = { kind: 'conversation'; conversation: ConversationSummary } | { kind: 'message'; id: string };

@Component({
  selector: 'aula-assistant-page',
  imports: [
    NgTemplateOutlet, // Una sola plantilla de la lista para móvil (<details>) y escritorio (columna) | [Principio]: DRY
    FormField,
    CardPageTemplate,
    ConversationChatComponent,
    ConversationListComponent,
    ConfirmDialogComponent,
    LanguageUsageMeterComponent,
    TextInputComponent,
    ButtonComponent,
    IconComponent,
    LevelTintDirective,
    GuideChatComponent,
    DictationButtonComponent,
  ],
  providers: HELP_PROVIDERS, // [2026-11-09]: Soporte y Guía también en /tutor (mismo chat que el asistente flotante)
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().assistant;
    @let h = i18n.t().help;
    <aula-card-page [heading]="section() === 'tutor' ? t.title : h.botTitles[section()]" [subtitle]="section() === 'tutor' ? t.subtitle : h.modes[section() === 'support' ? 'support' : 'guide'].hint">
      @if (section() !== 'tutor') {
        <!-- [2026-11-25 · pedido del usuario «Soporte y Guía con el MISMO diseño del Tutor»]: columna izquierda «Sesiones · N registradas» + «Tópicos sugeridos»
             y el chat a la derecha (mismas clases que el Tutor) | sesiones = mis conversaciones del modo (contenido del servidor) -->
        @let gm = h.modes[section() === 'support' ? 'support' : 'guide'];
        <div class="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <aside class="min-w-0 space-y-3 lg:border-r lg:border-border lg:pr-4">
            <p class="flex items-baseline justify-between gap-2 border-b border-border pb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {{ t.sessionsTitle }} <span class="font-mono normal-case">{{ i18n.fmt(t.sessionsCount, { n: guide.sessions().length }) }}</span>
            </p>
            <ul class="max-h-[min(40dvh,20rem)] space-y-1 overflow-y-auto" [attr.aria-label]="t.sessionsTitle" [attr.aria-busy]="guide.loadingSession()">
              @for (g of guide.sessions(); track g.id) {
                <li>
                  <button type="button" class="flex w-full flex-col items-start rounded-lg px-3 py-2 text-left text-sm hover:bg-muted" [class.bg-tone-brand-soft]="g.id === guide.sessionId()" [attr.aria-current]="g.id === guide.sessionId() ? 'true' : null" (click)="guide.open(g.id)">
                    <span class="line-clamp-1 font-semibold">{{ g.title }}</span>
                    <span class="type-meta text-muted-foreground">{{ dateTime(g.at) }}</span>
                  </button>
                </li>
              } @empty {
                <li class="type-meta text-muted-foreground">{{ t.empty }}</li>
              }
            </ul>
            <nav class="space-y-2" [attr.aria-label]="t.suggestionsLabel">
              <h2 class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ t.topicsTitle }}</h2>
              @for (q of gm.quickReplies; track q) {
                <button type="button" class="flex w-full items-start gap-2 rounded-xl border border-border px-3 py-2 text-left text-sm hover:bg-muted disabled:opacity-50" [disabled]="guide.streaming()" (click)="guide.ask(q)">
                  <aula-icon name="message-circle" [size]="16" class="mt-0.5 shrink-0 text-primary" /> {{ q }}
                </button>
              }
            </nav>
          </aside>
          <aula-guide-chat class="h-[min(70dvh,40rem)]" maxHeight="none" [hideQuickReplies]="true" />
        </div>
      }
      <!-- [Barra del tutor · 2026-11-25 · «sáquelo del contenedor y que esté más ordenada»]: TODO fuera de la tarjeta (slot pageActions) en una barra:
           izquierda = Tutor · Soporte · Guía | derecha = Nivel objetivo · Idioma · Tu nivel · Nueva conversación · debajo, métricas y acciones (solo en Tutor) -->
      <ng-container pageActions>
      <div class="surface flex w-full flex-wrap items-center justify-between gap-3 p-2">
      <!-- [2026-11-09]: Tutor · Soporte · Guía en la misma página (antes solo el tutor) -->
      <nav class="flex flex-wrap gap-2" [attr.aria-label]="h.modesLabel">
        @for (s of sections; track s) {
          <button type="button" class="btn btn-sm" [class]="section() === s ? 'btn-primary' : 'btn-outline'" [attr.aria-pressed]="section() === s" (click)="select(s)">
            <aula-icon [name]="sectionIcons[s]" /> {{ s === 'tutor' ? t.tutor : modeLabel(s) }}
          </button>
        }
      </nav>
        @if (section() === 'tutor') {
        <div class="flex flex-wrap items-center gap-2">
        <!-- [Nivel objetivo · 2026-11-22 · diseño 14]: píldora con el nivel elegido (texto + color del nivel) -->
        <span class="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {{ t.targetLevel }}
          <span [aulaLevel]="facade.level()" class="rounded-full bg-(--lvl) px-2 py-0.5 text-white">{{ facade.level() }}</span>
        </span>
        <label class="sr-only" for="tutor-language">{{ t.language }}</label>
        <select
          id="tutor-language"
          class="control"
          [value]="facade.language()"
          (change)="facade.language.set($any($event.target).value)"
        >
          @for (l of languages; track l) {
            <option [value]="l">{{ name(l) }}</option>
          }
        </select>
        <label class="sr-only" for="tutor-level">{{ t.level }}</label>
        <select
          id="tutor-level"
          class="control"
          [value]="facade.level()"
          (change)="facade.pickLevel($any($event.target).value)"
        >
          @for (l of levels; track l) {
            <option [value]="l">{{ t.level }}: {{ l }}</option>
          }
        </select>
        <!-- [2026-10-24]: tamaño md (2.5 rem) = misma altura que los <select class="control"> (min-h-10) -->
        <button aulaButton variant="outline" type="button" [disabled]="facade.streaming()" (click)="facade.reset()">
          <aula-icon name="plus" /> {{ t.newChat }}
        </button>
        </div>
        }
      </div>
      @if (section() === 'tutor') {
      <!-- [Diseño 14/40 · 2026-11-24]: métricas y acciones arriba; debajo 2 columnas (sesiones + tópicos · chat); «Sesiones» se pliega con su botón y el chat gana el ancho -->
      <!-- [Encabezado del tutor · 2026-11-24 · pedido del usuario]: «Métricas de la sesión» y «Acciones pedagógicas» suben junto a Nivel objetivo · Idioma · Tu nivel
           (antes en una tercera columna) → el chat gana ancho; ningún elemento se elimina, solo se reordena | \`sm:grid-cols-[1fr_auto]\` (Tailwind): métricas a la izquierda, acciones a la derecha -->
      <div class="grid w-full gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <section class="surface space-y-3 p-4" [attr.aria-label]="t.metricsTitle">
          <h2 class="title-card">{{ t.metricsTitle }}</h2>
          @if (metrics().length) {
            <dl class="grid gap-3 text-sm sm:grid-cols-3">
              @for (m of metrics(); track m.label) {
                <div>
                  <div class="flex justify-between gap-2"><dt>{{ m.label }}</dt><dd class="font-mono font-bold">{{ m.value }}</dd></div>
                  @if (m.pct !== null) {
                    <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" role="presentation"><div class="h-full rounded-full bg-primary" [style.width.%]="m.pct"></div></div>
                  }
                </div>
              }
            </dl>
          } @else {
            <p class="type-meta text-muted-foreground">{{ t.metricsEmpty }}</p>
          }
        </section>
        <section class="surface space-y-2 p-4">
          <h2 class="title-card">{{ t.actionsTitle }}</h2>
          <button type="button" class="btn btn-outline btn-sm w-full justify-start" [disabled]="!facade.turns().length" (click)="exportTranscript()"><aula-icon name="download" /> {{ t.exportTranscript }}</button>
          <a href="/estudio/plan" class="btn btn-outline btn-sm w-full justify-start"><aula-icon name="book" /> {{ t.linkPlan }}</a>
        </section>
      </div>
      }
      </ng-container>

      @if (section() === 'tutor') {
      <div class="grid gap-4" [class]="showSessions() ? 'lg:grid-cols-[18rem_minmax(0,1fr)]' : 'lg:grid-cols-[auto_minmax(0,1fr)]'">
        <!-- [Mis conversaciones · 2026-10-28]: plegable en móvil (<details> nativo: teclado y lector sin JS) · abierta en escritorio -->
        <aside class="min-w-0 lg:border-r lg:border-border lg:pr-4">
          <details class="group lg:hidden">
            <summary class="flex cursor-pointer list-none items-center justify-between rounded-lg border border-border px-3 py-2 text-sm font-semibold">
              {{ t.conversationsTitle }} ({{ facade.conversations().length }})
              <aula-icon name="chevron-down" [size]="16" class="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <div class="mt-2 max-h-72 overflow-y-auto">
              <ng-container *ngTemplateOutlet="list" />
            </div>
          </details>
          <!-- [Sesiones · 2026-11-22 · diseño 14]: cabecera «Sesiones · N registradas» + pie con privacidad (IA local) y latencia MEDIDA en esta visita -->
          <div class="hidden lg:block">
            <!-- [Menú de sesiones · 2026-11-24 · pedido del usuario]: el botón que muestra/oculta va AL LADO del título «Sesiones · N registradas» (antes en la franja del chat)
                 Plegado: queda solo el botón (columna \`auto\`) | \`aria-expanded\` + \`aria-controls\` (WAI-ARIA disclosure) -->
            <div class="mb-2 flex items-center gap-2" [class]="showSessions() ? 'border-b border-border pb-2' : ''">
              <button type="button" class="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                aria-controls="tutor-sessions" [attr.aria-expanded]="showSessions()" [attr.aria-label]="t.sessionsTitle" [title]="t.sessionsTitle" (click)="showSessions.update((v) => !v)">
                <aula-icon [name]="showSessions() ? 'panel-left-close' : 'panel-left-open'" [size]="16" />
              </button>
              @if (showSessions()) {
                <p class="flex flex-1 items-baseline justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {{ t.sessionsTitle }} <span class="font-mono normal-case">{{ i18n.fmt(t.sessionsCount, { n: facade.conversations().length }) }}</span>
                </p>
              }
            </div>
            <div id="tutor-sessions" [class]="showSessions() ? '' : 'hidden'">
            <div class="max-h-[min(50dvh,30rem)] overflow-y-auto">
              <ng-container *ngTemplateOutlet="list" />
            </div>
            <dl class="mt-3 space-y-1 rounded-xl border border-border bg-muted/40 p-3 text-xs">
              <div class="flex justify-between gap-2"><dt class="text-muted-foreground">{{ t.privacy }}</dt><dd class="font-semibold text-tone-brand">● {{ t.privacyLocal }}</dd></div>
              @if (facade.avgLatency(); as ms) {
                <div class="flex justify-between gap-2"><dt class="text-muted-foreground">{{ t.latency }}</dt><dd class="font-mono">{{ ms }} ms</dd></div>
              }
            </dl>
            </div>
          </div>
          <!-- [Tópicos sugeridos · 2026-11-24 · pedido del usuario]: debajo de «Sesiones» (antes en la columna derecha) · también en móvil; se pliega con las sesiones en escritorio -->
          <nav class="mt-3 space-y-2" [class]="showSessions() ? '' : 'lg:hidden'" [attr.aria-label]="t.suggestionsLabel">
            <h2 class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ t.topicsTitle }}</h2>
            @for (s of t.suggestions; track s) {
              <button type="button" class="flex w-full items-start gap-2 rounded-xl border border-border px-3 py-2 text-left text-sm hover:bg-muted disabled:opacity-50" [disabled]="facade.streaming() || facade.busy()" (click)="ask(s)">
                <aula-icon name="message-circle" [size]="16" class="mt-0.5 shrink-0 text-primary" /> {{ s }}
              </button>
            }
          </nav>
        </aside>

        <!-- [2026-10-23]: franja y burbujas con el degradado MORADO de la marca (antes el color MCER pintaba todo de verde en A1);
             el color del nivel queda solo en su insignia (y el nivel siempre en texto) -->
        <div class="min-w-0 space-y-3">
          <div class="flex items-center gap-3 rounded-xl bg-gradient-brand px-4 py-3 text-white">
            <span
              [aulaLevel]="facade.level()"
              class="grid size-10 shrink-0 place-items-center rounded-full bg-(--lvl) text-sm font-extrabold ring-2 ring-white/70"
              >{{ facade.level() }}</span
            >
            <span class="min-w-0">
              <span class="flex items-center gap-1.5 text-sm font-bold"
                ><aula-icon name="sparkles" [size]="16" /> {{ t.title }}</span
              >
              <span class="block truncate text-xs opacity-85"
                >{{ t.sessionHeader }}{{ activeTitle() ? ' · ' + activeTitle() : '' }} · {{ name(facade.language()) }} · {{ t.level }} {{ facade.level() }}</span
              >
            </span>
            <!-- [Descargar · 2026-11-22 · diseño 14]: transcripción de la sesión en .txt (Blob, Web API) -->
            @if (facade.turns().length) {
              <button type="button" class="ml-auto grid size-9 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white" [attr.aria-label]="t.exportTranscript" [title]="t.exportTranscript" (click)="exportTranscript()">
                <aula-icon name="download" [size]="16" />
              </button>
            }
          </div>

          <!-- [Política de idioma]: qué se espera del alumno en su nivel (misma meta que aplica el tutor en FastAPI) -->
          <aside class="rounded-xl border border-tone-brand-line bg-tone-brand-soft px-4 py-3 text-sm" [attr.aria-label]="t.policyTitle">
            <p class="flex items-center gap-1.5 font-bold text-tone-brand"><aula-icon name="languages" [size]="16" /> {{ t.policyTitle }}</p>
            <p class="mt-1 text-foreground">{{ policy() }}</p>
          </aside>

          <!-- [Uso del idioma · 2026-10-28]: «Uso del idioma: 45 % / meta 60 %» (no aplica si se estudia español) -->
          @if (facade.language() !== 'es') {
            <aula-language-usage-meter [usage]="facade.usage()" [goal]="facade.goal()" [languageName]="name(facade.language())" />
          }

          <aula-conversation-chat
            [turns]="facade.turns()"
            [streaming]="facade.streaming()"
            [busy]="facade.busy()"
            [label]="t.title"
            [youLabel]="t.you"
            [tutorLabel]="t.tutor"
            [emptyLabel]="t.empty"
            [greeting]="t.greeting"
            (edited)="facade.editMessage($event.id, $event.content)"
            (removeRequested)="pending.set({ kind: 'message', id: $event })"
          />

          <!-- [Sugerencias · 2026-11-22]: pasaron a «Tópicos sugeridos» (columna derecha, siempre visibles) -->
          @if (facade.error(); as err) {
            <p role="alert" class="text-tone-danger">{{ err }}</p>
          }
          <!-- [2026-11-24 · pedido del usuario]: campo de UNA línea (antes 2 + botones estirados → muy alto) con el micrófono DENTRO del campo; Enviar a la altura normal del botón -->
          <form class="flex flex-col gap-2 sm:flex-row sm:items-end" (submit)="onSubmit($event)" novalidate>
            <!-- [Fix 2026-11-24 · botón más abajo que el campo]: el <textarea> es inline-block → dejaba el hueco de la línea base debajo; \`block\` lo quita y el borde inferior coincide con el del botón -->
            <div class="relative min-w-0 flex-1 [&_textarea]:block [&_textarea]:min-h-10 [&_textarea]:pr-11">
              <label class="sr-only" for="tutor-message">{{ t.placeholder }}</label>
              <aula-text-input
                [formField]="f.message"
                inputId="tutor-message"
                [multiline]="true"
                [rows]="1"
                [placeholder]="t.placeholder"
                (keydown.enter)="onEnter($any($event))"
              />
              <!-- [Dictado · diseño 40]: Web Speech API escribe en el editor (se AÑADE a lo escrito) | se oculta si el navegador no la tiene -->
              <aula-dictation-button class="absolute bottom-1.5 right-1.5" [lang]="facade.language()" (heard)="appendDictation($event)" />
            </div>
            <button aulaButton type="submit" [loading]="facade.streaming()" [disabled]="facade.busy()">
              {{ facade.streaming() ? t.sending : t.send }}
            </button>
          </form>
        </div>

      </div>
      }

      <ng-template #list>
        <aula-conversation-list
          [conversations]="facade.conversations()"
          [activeId]="facade.sessionId()"
          [loading]="facade.loadingList()"
          [busy]="facade.busy() || facade.streaming()"
          (opened)="facade.open($event)"
          (renamed)="facade.rename($event.id, $event.title)"
          (removeRequested)="pending.set({ kind: 'conversation', conversation: $event })"
        />
      </ng-template>

      <!-- [Confirmar borrado · 2026-10-28]: un solo diálogo para conversación y mensaje -->
      <aula-confirm-dialog
        [open]="pending() !== null"
        [title]="confirmTexts().title"
        [body]="confirmTexts().body"
        [confirmLabel]="t.delete"
        [cancelLabel]="t.cancel"
        [busy]="facade.busy()"
        (confirmed)="confirmDelete()"
        (closed)="pending.set(null)"
      />
    </aula-card-page>
  `,
})
export default class AssistantPage {
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(AssistantFacade);
  protected readonly languages = TUTOR_LANGUAGES;
  protected readonly levels: readonly TutorLevel[] = TUTOR_LEVELS;
  protected readonly pending = signal<PendingDelete | null>(null);
  // [section · 2026-11-09]: Tutor · Soporte · Guía
  protected readonly sections = ['tutor', 'support', 'guide'] as const;
  protected readonly sectionIcons = { tutor: 'graduation-cap', support: 'wrench', guide: 'compass' } as const;
  protected readonly section = signal<(typeof this.sections)[number]>('tutor');
  protected readonly guide = inject(GuideFacade); // [2026-11-25]: `protected` → la plantilla pinta sus sesiones y tópicos
  protected modeLabel(s: 'support' | 'guide'): string {
    return this.i18n.t().help.modes[s].label;
  }
  // [dateTime]: fecha de la sesión en el idioma activo | `toLocaleString` (ECMA-402)
  protected dateTime(iso: string): string {
    return new Date(iso).toLocaleString(this.i18n.intl(), { dateStyle: 'short', timeStyle: 'short' });
  }

  protected select(s: (typeof this.sections)[number]): void {
    this.section.set(s);
    if (s !== 'tutor') this.guide.setMode(s);
  }

  // [activeTitle]: título de la conversación abierta (lista de NestJS) | `computed` (Signals)
  protected readonly activeTitle = computed(() => this.facade.conversations().find((c) => c.id === this.facade.sessionId())?.title ?? '');
  // [metrics · 2026-11-22]: filas de «Métricas de la sesión» desde languageUsage (ratio, palabras y turnos medidos por FastAPI) | pct null = sin barra
  protected readonly metrics = computed(() => {
    const u = this.facade.usage();
    const t = this.i18n.t().assistant;
    if (!u) return [];
    return [
      { label: t.metricsUsage, value: `${usagePercent(u.ratio)} % / ${usagePercent(u.target)} %`, pct: Math.min(100, usagePercent(u.ratio)) as number | null },
      { label: t.metricsWords, value: `${u.words} / ${u.target_words}`, pct: u.target_words ? Math.min(100, Math.round((100 * u.words) / u.target_words)) : null },
      { label: t.metricsTurns, value: String(u.turns), pct: null },
    ];
  });

  // [showSessions · 2026-11-24]: columna de sesiones visible u oculta (escritorio) | `signal` (Angular)
  protected readonly showSessions = signal(true);

  // [appendDictation]: lo dictado se AÑADE a lo escrito (no lo pisa) | lo produce <aula-dictation-button>
  protected appendDictation(said: string): void {
    this.model.update((m) => ({ message: `${m.message} ${said}`.trim() }));
  }

  // [exportTranscript]: turnos → «Tú: …» / «Tutor: …» en .txt | Blob + <a download> (Web API)
  protected exportTranscript(): void {
    const t = this.i18n.t().assistant;
    const text = this.facade.turns().map((x) => `${x.role === 'user' ? t.you : t.tutor}: ${x.content}`).join('\n\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: `tutor-${this.activeTitle() || 'sesion'}.txt` }).click();
    URL.revokeObjectURL(url);
  }

  private readonly model = signal({ message: '' });
  protected readonly f = form(this.model, (p) => required(p.message));

  // [policy]: texto de la banda MCER del nivel elegido con el nombre del idioma y la META del nivel | `computed` (Signals)
  protected readonly policy = computed(() => {
    const band = this.facade.level().charAt(0) as 'A' | 'B' | 'C';
    return this.i18n.fmt(this.i18n.t().assistant.policy[band], { lang: this.name(this.facade.language()), goal: usagePercent(this.facade.goal()) });
  });

  // [confirmTexts]: título y cuerpo del diálogo según lo que se va a borrar
  protected readonly confirmTexts = computed(() => {
    const t = this.i18n.t().assistant;
    const p = this.pending();
    return p?.kind === 'conversation'
      ? { title: t.deleteConversationTitle, body: this.i18n.fmt(t.deleteConversationBody, { title: p.conversation.title }) }
      : { title: t.deleteMessageTitle, body: t.deleteMessageBody };
  });

  constructor() {
    void this.facade.loadConversations();
    // [unsent]: si el envío falló, el texto vuelve al editor (no se pierde lo escrito) | `effect` (Signals)
    effect(() => {
      const text = this.facade.unsent();
      if (text === null) return;
      this.model.set({ message: text });
      this.facade.unsent.set(null);
    });
  }

  protected ask(text: string): void {
    this.facade.send(text);
  }

  protected name(code: TutorLanguage): string {
    return languageName(code, this.i18n.locale());
  }

  // [confirmDelete]: borra lo pendiente y cierra el diálogo solo si salió bien (si falla, el toast lo explica y se puede reintentar)
  protected async confirmDelete(): Promise<void> {
    const p = this.pending();
    if (!p) return;
    const ok = p.kind === 'conversation' ? await this.facade.remove(p.conversation.id) : await this.facade.deleteMessage(p.id);
    if (ok) this.pending.set(null);
  }

  // [onEnter]: Enter envía; Mayús+Enter deja el salto de línea nativo
  protected onEnter(e: KeyboardEvent): void {
    if (e.shiftKey) return;
    e.preventDefault();
    this.send();
  }

  protected onSubmit(e: Event): void {
    e.preventDefault();
    this.send();
  }

  private send(): void {
    const text = this.model().message;
    if (!text.trim()) return;
    this.facade.send(text);
    this.model.set({ message: '' }); // Limpia el editor al instante (el turno ya está en la conversación)
  }
}
