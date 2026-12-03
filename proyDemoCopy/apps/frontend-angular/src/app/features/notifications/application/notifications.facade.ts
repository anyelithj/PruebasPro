import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, type Observable } from 'rxjs';
import { AsyncState } from '@shared/utils/async-state';
import { NotificationsRepository } from '../domain/notifications.repository.port';
import { appendPage, clearRead, hasMore, markAll, markOne, unmarkOne, receive, removeOne, type Announcement, type Inbox, type InboxFilter, type InboxQuery, type NotificationCategory, type NotificationPreferences, type UserOption } from '../domain/models/notifications';
// [NotificationsFacade · Aplicación]: casos de uso «listar (filtro + páginas)», «marcar leída(s)», «eliminar», «borrar leídas», «recibir en vivo» y «enviar aviso» (ADMIN) + contador | [Patrón]: Facade + State Machine + Observer + Optimistic Update | [Principio]: SRP + DIP | [Paradigma]: Reactivo (signals + RxJS solo en el flujo SSE)
// [UX]: marcar/eliminar es optimista (la UI cambia al instante) y se revierte si el servidor falla

@Injectable()
export class NotificationsFacade {
  private readonly repo = inject(NotificationsRepository);
  readonly inbox = new AsyncState<Inbox>((i) => i.items.length === 0);
  readonly unread = computed(() => this.inbox.data()?.unread ?? 0);
  // `signal` (Angular): pestaña activa «Todas / No leídas» y página cargada
  readonly filter = signal<InboxFilter>('all');
  private readonly page = signal(1);
  readonly hasMore = computed(() => hasMore(this.inbox.data()));
  readonly loadingMore = signal(false);
  // [2026-11-22 · diseño 58.1]: pestaña por categoría (null = todas) y texto del buscador
  readonly category = signal<NotificationCategory | null>(null);
  readonly search = signal('');
  // [2026-11-22 · diseño 58.2]: preferencias (modal «Configuración»)
  readonly prefs = new AsyncState<NotificationPreferences>(() => false);
  readonly savingPrefs = signal(false);

  // [query]: filtro + página (+ categoría y búsqueda SOLO si tienen valor → mismo contrato de siempre sin ellas) | `...(cond ? {} : {})` (ES2018)
  private query(page: number): InboxQuery {
    const category = this.category();
    const search = this.search().trim();
    return { filter: this.filter(), page, ...(category ? { category } : {}), ...(search ? { search } : {}) };
  }

  // [load]: primera página del filtro activo | `paged=false` (campana): sin query → contrato de siempre
  load(paged = false): Promise<Inbox | null> {
    this.page.set(1);
    return this.inbox.run(this.repo.inbox(paged ? this.query(1) : undefined));
  }

  // [setCategory / setSearch · 2026-11-22]: cambian la consulta y recargan desde la página 1
  setCategory(category: NotificationCategory | null): Promise<Inbox | null> {
    this.category.set(category);
    return this.load(true);
  }

  setSearch(search: string): Promise<Inbox | null> {
    this.search.set(search);
    return this.load(true);
  }

  loadPrefs(): Promise<NotificationPreferences | null> {
    return this.prefs.run(this.repo.preferences());
  }

  // [savePrefs]: guarda y deja la respuesta del servidor (fuente de verdad: p. ej. «Cuenta» sigue activa) | true = guardado
  async savePrefs(p: Pick<NotificationPreferences, 'inApp' | 'email' | 'categories'>): Promise<boolean> {
    this.savingPrefs.set(true);
    try {
      this.prefs.set(await firstValueFrom(this.repo.savePreferences(p)));
      return true;
    } catch (err) {
      this.prefs.error.set(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      this.savingPrefs.set(false);
    }
  }

  // [setFilter]: cambia de pestaña y recarga desde la página 1
  setFilter(filter: InboxFilter): Promise<Inbox | null> {
    this.filter.set(filter);
    return this.load(true);
  }

  // [loadMore]: siguiente página al final de la lista (sin pasar por «loading» → la lista no parpadea)
  async loadMore(): Promise<void> {
    if (!this.hasMore() || this.loadingMore()) return;
    this.loadingMore.set(true);
    try {
      const next = await firstValueFrom(this.repo.inbox(this.query(this.page() + 1)));
      this.page.update((p) => p + 1);
      this.inbox.set(appendPage(this.current(), next));
    } catch (err) {
      this.inbox.error.set(err instanceof Error ? err.message : String(err));
    } finally {
      this.loadingMore.set(false);
    }
  }

  // [connect]: SSE ligado al ciclo de vida de quien lo pide (página o campana) → se cierra al destruirse | `takeUntilDestroyed` (Angular)
  connect(destroyRef: DestroyRef): void {
    this.repo
      .live()
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe({
        next: (n) => this.inbox.set(receive(this.current(), n)),
        error: () => undefined, // EventSource ya reintenta; un evento inválido no debe romper la UI
      });
  }

  markRead(id: string): Promise<void> {
    if (this.current().items.find((i) => i.id === id)?.isRead) return Promise.resolve(); // Ya leída → sin petición
    return this.optimistic(markOne(this.current(), id), () => this.repo.markRead(id));
  }

  // [markUnread · 2026-11-27]: vuelve a «no leída» (optimista: punto y contador al instante; si falla, se revierte)
  markUnread(id: string): Promise<void> {
    if (!this.current().items.find((i) => i.id === id)?.isRead) return Promise.resolve(); // Ya pendiente → sin petición
    return this.optimistic(unmarkOne(this.current(), id), () => this.repo.markUnread(id));
  }

  markAllRead(): Promise<void> {
    return this.optimistic(markAll(this.current()), () => this.repo.markAllRead());
  }

  // [RF-152]: eliminar uno / «Borrar leídas»
  remove(id: string): Promise<void> {
    return this.optimistic(removeOne(this.current(), id), () => this.repo.remove(id));
  }

  clearRead(): Promise<void> {
    return this.optimistic(clearRead(this.current()), () => this.repo.clearRead());
  }

  // [send · ADMIN]: no toca la bandeja propia (si el admin se incluye, su aviso llega por SSE) → devuelve cuántos lo recibieron
  send(announcement: Announcement): Promise<{ id: string }> {
    return firstValueFrom(this.repo.send(announcement));
  }

  // [searchUsers · ADMIN]: menos de 2 letras → sin petición (evita listar todo el padrón)
  searchUsers(term: string): Promise<UserOption[]> {
    const q = term.trim();
    return q.length < 2 ? Promise.resolve([]) : firstValueFrom(this.repo.searchUsers(q));
  }

  private current(): Inbox {
    return this.inbox.data() ?? { items: [], unread: 0 };
  }

  // [optimistic]: aplica el cambio local y lo confirma; si falla, restaura y muestra el error | [Patrón]: Optimistic Update + Memento
  private async optimistic(next: Inbox, call: () => Observable<unknown>): Promise<void> {
    const before = this.current();
    this.inbox.set(next);
    try {
      await firstValueFrom(call());
    } catch (err) {
      this.inbox.set(before);
      this.inbox.error.set(err instanceof Error ? err.message : String(err));
    }
  }
}
