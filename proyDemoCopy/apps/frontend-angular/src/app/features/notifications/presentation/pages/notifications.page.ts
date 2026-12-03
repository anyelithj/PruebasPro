import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '@core/auth/session.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ButtonComponent } from '@shared/ui/atoms/button/button.component';
import { IconComponent, type IconName } from '@shared/ui/atoms/icon/icon.component';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { MarkdownPipe } from '@features/help/presentation/pipes/markdown.pipe'; // [2026-11-30]: mensaje con formato (RTE)
import { NotificationsFacade } from '../../application/notifications.facade';
import { categoryOf, isInternalHref, plainText, NOTIFICATION_CATEGORIES, type AppNotification, type InboxFilter, type NotificationCategory } from '../../domain/models/notifications';
// [NotificationsPage · Presentación]: bandeja completa — pestañas «Todas / No leídas», «Cargar más», abrir, marcar leída(s), eliminar, «Borrar leídas», llegada en vivo y acceso «Enviar aviso» (ADMIN · RF-152) | [Patrón]: Container + Máquina de estados (carga/vacío/error/éxito) | [Principio]: SRP + DIP | [Paradigma]: Declarativo + Reactivo
// [2026-11-23 · diseño 03 bandeja completa]: cabecera con «N sin leer» y acciones, pestañas + filtro en una fila, tarjetas con punto de no leída, «Abrir ↗» y «Marcar como leída» con texto, «Cargar más (N restantes)»
// [2026-11-22 · diseños 58.1 historial completo + 58.2 preferencias]: + tarjetas de resumen (conteos REALES de NestJS), pestañas por categoría con su número, buscador,
//   lista agrupada por día (Hoy · Esta semana · Anteriores) con icono y chip de categoría, y modal «Configuración» (canales + categorías) — también se abre con ?preferencias=1 (campana de Next.js)
// [A11y]: pestañas como grupo de botones con aria-pressed · lista con aria-live (los avisos nuevos se anuncian) · estado leído/no leído con texto, no solo con color · cada «Eliminar» lleva el título en su nombre accesible
//   · modal = <dialog> nativo (foco atrapado y Esc los da el navegador) · interruptores = casillas con role="switch"

// [CATEGORY_UI]: icono y tono por categoría (el nombre sale de i18n) | `Readonly<Record<…>>` (TS): una entrada por categoría
const CATEGORY_UI: Readonly<Record<NotificationCategory, { icon: IconName; tone: string; bar: string }>> = {
  announcements: { icon: 'flag', tone: 'bg-tone-brand-soft text-tone-brand', bar: 'border-l-primary' },
  exams: { icon: 'award', tone: 'bg-tone-warning-soft text-tone-warning', bar: 'border-l-tone-warning' },
  courses: { icon: 'graduation-cap', tone: 'bg-tone-info-soft text-tone-info', bar: 'border-l-tone-info' },
  content: { icon: 'book-open', tone: 'bg-tone-success-soft text-tone-success', bar: 'border-l-tone-success' },
  community: { icon: 'messages-square', tone: 'bg-tone-info-soft text-tone-info', bar: 'border-l-tone-info' },
  reports: { icon: 'chart-column', tone: 'bg-muted text-foreground', bar: 'border-l-border' },
  account: { icon: 'shield-check', tone: 'bg-tone-danger-soft text-tone-danger', bar: 'border-l-tone-danger' },
  system: { icon: 'circle-help', tone: 'bg-muted text-muted-foreground', bar: 'border-l-border' },
};

// [Tab]: pestaña del historial = filtro (todas / no leídas) o una categoría
type Tab = InboxFilter | NotificationCategory;

@Component({
  selector: 'aula-notifications-page',
  imports: [ButtonComponent, SpinnerComponent, RouterLink, IconComponent, MarkdownPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().notifications;
    <!-- [Cabecera · diseño 03 · 2026-11-23]: título con «N sin leer», descripción y acciones (Marcar todas · Borrar leídas · + Enviar aviso) en una tarjeta
         [Datos]: conteos reales de NestJS · «Enviar aviso» solo ADMIN (RF-152) | [Patrón]: Container | [A11y]: el número sin leer va en texto, no solo en color -->
    <!-- [2026-11-23 · diseño 03]: sin <aula-card-page> (título suelto + todo dentro de una caja) → cabecera en tarjeta y tarjetas de aviso directas en la página -->
    <section class="w-full space-y-5 py-4" aria-labelledby="notif-title">
      <header class="surface flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div class="min-w-0 max-w-2xl space-y-1">
          <div class="flex flex-wrap items-center gap-3">
            <h1 id="notif-title" class="title-page">{{ t.title }}</h1>
            <span class="badge bg-tone-danger-soft text-tone-danger" role="status">{{ i18n.fmt(t.unread, { n: facade.unread() }) }}</span>
          </div>
          <p class="text-muted-foreground">{{ t.intro }}</p>
        </div>
        <!-- [2026-11-24 · pedido del usuario]: TODAS las acciones alineadas a la derecha (\`ml-auto justify-end\`) -->
        <div class="ml-auto flex flex-wrap items-center justify-end gap-2">
        @if (facade.unread() > 0) {
          <button aulaButton variant="outline" size="sm" type="button" (click)="facade.markAllRead()"><aula-icon name="check" /> {{ t.markAll }}</button>
        }
        @if (hasRead()) {
          <!-- [2026-11-24]: solo icono (nombre en aria-label y globo «tip» al pasar el ratón o enfocar) -->
          <button aulaButton variant="ghost" size="sm" type="button" class="tip size-8 p-0 text-tone-danger" [attr.data-tip]="t.clearRead" [attr.aria-label]="t.clearRead" (click)="clearRead()"><aula-icon name="trash-2" /></button>
        }
        <button aulaButton variant="ghost" size="sm" type="button" class="tip size-8 p-0" [attr.data-tip]="t.settings" [attr.aria-label]="t.settings" (click)="openPrefs()"><aula-icon name="settings" /></button>
        @if (admin()) {
          <!-- [Gestión → Avisos · 2026-11-23]: ver, editar y eliminar los avisos enviados (página de Next.js → navegación completa con href) -->
          <!-- [2026-11-24 · pedido del usuario]: «Gestión de notificaciones» y «Crear notificación» solo con icono (nombre en aria-label + globo «tip») -->
          <a aulaButton variant="ghost" size="sm" class="tip size-8 p-0" href="/admin/notificaciones" [attr.data-tip]="t.manage" [attr.aria-label]="t.manage"><aula-icon name="pen" /></a>
          <a aulaButton size="sm" class="tip size-8 p-0" routerLink="/notificaciones/enviar" [attr.data-tip]="t.send.cta" [attr.aria-label]="t.send.cta"><aula-icon name="plus" /></a>
        }
        </div>
      </header>

      <!-- [Pestañas + buscador · diseño 03]: pestañas a la izquierda (Todas · No leídas · categorías con avisos, número del servidor) y filtro a la derecha | flex-wrap → sin scroll horizontal -->
      <!-- [2026-11-24 · pedido del usuario]: pestañas y buscador DENTRO de un contenedor \`surface\` (antes sueltos sobre el fondo) -->
      <div class="surface flex flex-wrap items-center justify-between gap-3 p-3">
        <div role="group" [attr.aria-label]="t.filterLabel" class="flex flex-wrap items-center gap-1 rounded-2xl bg-muted p-0.5">
          @for (x of tabs(); track x.key) {
            <!-- [2026-11-24]: pestaña activa en morado (token --secondary de la marca, sin hex fijos) · misma altura que el buscador (h-9) -->
            <button type="button" class="inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold" [class]="tab() === x.key ? 'bg-secondary text-secondary-foreground shadow-sm' : 'text-muted-foreground hover:bg-card'" [attr.aria-pressed]="tab() === x.key" (click)="select(x.key)">
              {{ x.label }} <span class="rounded-full bg-black/10 px-1.5 text-xs">{{ x.n }}</span>
            </button>
          }
        </div>
        <!-- [Buscador · 2026-11-24 · diseño 03]: lupa DENTRO del campo (antes botón aparte, más alto y separado) · Enter busca -->
        <form role="search" class="relative min-w-0 flex-1 sm:max-w-sm" (submit)="$event.preventDefault(); facade.setSearch(searchBox.value)">
          <label class="sr-only" for="notif-search">{{ t.searchLabel }}</label>
          <aula-icon name="search" [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input #searchBox id="notif-search" type="search" class="control h-9 w-full pl-9" [placeholder]="t.searchPlaceholder" [value]="facade.search()" />
        </form>
      </div>

      <!-- [Error de una acción optimista]: la lista sigue visible; el aviso explica qué falló -->
      @if (facade.inbox.error() && facade.inbox.status() !== 'error') {
        <p role="alert" class="mb-3 text-sm text-tone-danger">{{ facade.inbox.error() }}</p>
      }

      @switch (facade.inbox.status()) {
        @case ('loading') {
          <aula-spinner [label]="i18n.t().common.loading" />
        }
        @case ('error') {
          <div role="alert" class="space-y-2 text-sm text-tone-danger">
            <p>{{ facade.inbox.error() }}</p>
            <button aulaButton variant="outline" size="sm" type="button" (click)="facade.load(true)">{{ i18n.t().common.retry }}</button>
          </div>
        }
        @case ('empty') {
          <p class="py-6 text-center text-muted-foreground">{{ t.empty }}</p>
        }
        @default {
          <!-- [Grupos por día · diseño 58.1]: «Hoy · N sin leer», «Esta semana», «Anteriores» -->
          <div aria-live="polite">
                <ul class="space-y-3">
                  @for (n of facade.inbox.data()?.items ?? []; track n.id) {
                    @let c = cat(n);
                    <!-- [Tarjeta · diseño 03 · 2026-11-23]: punto (no leída) · chips · título · cuerpo · hora | acciones: Abrir ↗ · Marcar como leída · Eliminar -->
                    <!-- [2026-11-24]: MISMO diseño que la campana (diseño 58): icono de la categoría en círculo de su tono · fondo suave si no está leída · punto tras el título -->
                    <li class="surface flex flex-wrap items-start gap-4 p-4 sm:p-5" [class.bg-tone-brand-soft]="!n.isRead">
                      <span class="grid size-10 shrink-0 place-items-center rounded-full" [class]="ui[c].tone" aria-hidden="true"><aula-icon [name]="ui[c].icon" [size]="18" /></span>
                      <div class="min-w-0 flex-1 space-y-1">
                        <!-- [Badges · diseño 03]: categoría · origen (aviso del administrador o automática) · «Nueva» (texto, no solo color) -->
                        <p class="flex flex-wrap items-center gap-1.5">
                          <span class="badge text-[11px]" [class]="ui[c].tone"><aula-icon [name]="ui[c].icon" [size]="12" /> {{ t.categories[c] }}</span>
                          <span class="badge bg-muted text-[11px] text-muted-foreground">{{ n.payload?.['announcement'] ? t.originManual : t.originAuto }}</span>
                          @if (!n.isRead) {
                            <span class="badge bg-tone-danger-soft text-[11px] text-tone-danger">{{ t.newTag }}</span>
                          }
                        </p>
                        <p class="flex items-start gap-1.5 text-base font-semibold" [class.font-bold]="!n.isRead">
                          <span class="min-w-0">{{ n.title }}</span>
                          @if (!n.isRead) {
                            <span class="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true"></span>
                          }
                        </p>
                        <p class="text-sm text-muted-foreground">{{ plain(n.body) }}</p>
                        <p class="flex flex-wrap items-center gap-1.5 text-xs" [class]="n.isRead ? 'text-muted-foreground' : 'text-primary'">
                          <aula-icon name="clock" [size]="14" /> <time [attr.datetime]="n.createdAt">{{ format(n.createdAt) }}</time>
                          <span aria-hidden="true">·</span> <span class="text-muted-foreground">{{ t.categories[c] }}</span>
                        </p>
                      </div>
                      <!-- Acciones en UNA fila (flex-nowrap) · «Abrir» y «Marcar como leída» con texto (diseño 03) · eliminar = icono con nombre accesible y globo «tip» -->
                      <div class="flex shrink-0 flex-nowrap items-center gap-1 self-center">
                        @if (internal(n.payload?.href); as href) {
                          <!-- Abrir también marca como leída (mismo comportamiento que la campana) -->
                          <!-- [2026-11-24]: «Abrir» solo con icono (nombre accesible + globo) -->
                          <a aulaButton variant="ghost" size="sm" class="tip size-8 p-0 text-primary" [href]="href" [attr.data-tip]="t.open" [attr.aria-label]="t.open + ': ' + n.title" (click)="facade.markRead(n.id)"><aula-icon name="external-link" /></a>
                        } @else {
                          <!-- [2026-11-26 · pedido del usuario «los mensajes administrativos no tienen la opción de abrir»]: sin enlace → se abre en un <dialog> y se marca leída -->
                          <button aulaButton variant="ghost" size="sm" type="button" class="tip size-8 p-0 text-primary" [attr.data-tip]="t.open" [attr.aria-label]="t.open + ': ' + n.title" (click)="openNotice(n)"><aula-icon name="external-link" /></button>
                        }
                        @if (!n.isRead) {
                          <button aulaButton variant="ghost" size="sm" type="button" class="bg-tone-brand-soft text-tone-brand" [attr.aria-label]="t.markRead + ': ' + n.title" (click)="facade.markRead(n.id)"><aula-icon name="check" /> {{ t.markRead }}</button>
                        } @else {
                          <!-- [2026-11-27 · «agrega la opción o marcadores de no leído»]: una leída vuelve a pendiente (punto + «Nueva» + cuenta en la campana) -->
                          <button aulaButton variant="ghost" size="sm" type="button" class="tip size-8 p-0 text-primary" [attr.data-tip]="t.markUnread" [attr.aria-label]="t.markUnread + ': ' + n.title" (click)="facade.markUnread(n.id)"><aula-icon name="mail" /></button>
                        }
                        <button aulaButton variant="ghost" size="sm" type="button" class="tip size-8 p-0 text-tone-danger" [attr.data-tip]="t.remove" [attr.aria-label]="i18n.fmt(t.removeLabel, { title: n.title })" (click)="facade.remove(n.id)"><aula-icon name="trash-2" /></button>
                      </div>
                    </li>
                  }
                </ul>
          </div>
          <!-- [Paginación · diseño 03]: «Cargar más (N restantes)» + «Mostrando X de Y» (conteos del servidor) -->
          <div class="mt-5 space-y-2 text-center">
            @if (facade.hasMore()) {
              <button aulaButton variant="outline" type="button" [loading]="facade.loadingMore()" (click)="facade.loadMore()"><aula-icon name="chevron-down" /> {{ i18n.fmt(t.loadMoreLeft, { n: remaining() }) }}</button>
            }
            <p class="type-meta text-muted-foreground">{{ i18n.fmt(t.showing, { n: loaded(), total: tabTotal() }) }}</p>
          </div>
        }
      }

      <!-- [Aviso abierto · 2026-11-26]: <dialog> nativo (showModal → foco atrapado, Esc cierra) con el aviso completo de la BD -->
      <dialog #noticeDialog class="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-2xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40" aria-labelledby="notice-title" (close)="opened.set(null)">
        @if (opened(); as o) {
          <div class="space-y-3 p-5">
            <p class="badge w-fit text-[11px]" [class]="ui[cat(o)].tone"><aula-icon [name]="ui[cat(o)].icon" [size]="12" /> {{ t.categories[cat(o)] }}</p>
            <h2 id="notice-title" class="title-section">{{ o.title }}</h2>
            <!-- [2026-11-30]: el mensaje se pinta con formato (Markdown del RTE → MarkdownPipe: marked + DOMPurify) -->
            <div class="rich-text text-sm" [innerHTML]="o.body | aulaMarkdown"></div>
            <p class="flex items-center gap-1.5 text-xs text-muted-foreground"><aula-icon name="clock" [size]="14" /> <time [attr.datetime]="o.createdAt">{{ format(o.createdAt) }}</time></p>
            <form method="dialog" class="flex justify-end"><button aulaButton variant="outline" size="sm" type="submit">{{ i18n.t().common.close }}</button></form>
          </div>
        }
      </dialog>

      <!-- [Preferencias · diseño 58.2]: <dialog> nativo (showModal → foco atrapado, Esc cierra) · borrador local hasta «Guardar» -->
      <dialog #prefsDialog class="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-2xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40" aria-labelledby="prefs-title" (close)="draft.set(null)">
        @if (draft(); as d) {
          <form method="dialog" class="flex max-h-[85dvh] flex-col" (submit)="$event.preventDefault(); savePrefs()">
            <header class="flex items-start gap-3 border-b border-border p-5">
              <span class="grid size-10 place-items-center rounded-xl bg-tone-brand-soft text-tone-brand" aria-hidden="true"><aula-icon name="bell" /></span>
              <div class="min-w-0 flex-1">
                <h2 id="prefs-title" class="title-section">{{ t.prefsTitle }}</h2>
                <p class="type-meta text-muted-foreground">{{ t.prefsIntro }}</p>
              </div>
              <button type="button" class="grid size-8 place-items-center rounded-lg hover:bg-muted" [attr.aria-label]="t.cancel" (click)="prefsDialog.close()"><aula-icon name="x" /></button>
            </header>
            <div class="space-y-5 overflow-y-auto p-5">
              <fieldset class="space-y-2">
                <legend class="mb-2 flex w-full justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ t.channels }} <span class="font-normal normal-case">{{ i18n.fmt(t.activeOf, { n: (d.inApp ? 1 : 0) + (d.email ? 1 : 0), total: 2 }) }}</span></legend>
                @for (ch of channels; track ch.key) {
                  <label class="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-3">
                    <aula-icon [name]="ch.icon" class="text-primary" />
                    <span class="min-w-0 flex-1"><b class="block text-sm">{{ t[ch.key] }}</b><span class="type-meta text-muted-foreground">{{ t[ch.hint] }}</span></span>
                    <input type="checkbox" role="switch" class="size-5 accent-[var(--primary)]" [checked]="d[ch.key]" (change)="setChannel(ch.key, $any($event.target).checked)" />
                  </label>
                }
              </fieldset>
              <fieldset class="space-y-2">
                <legend class="mb-2 flex w-full justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ t.categoriesTitle }} <span class="font-normal normal-case">{{ i18n.fmt(t.activeOf, { n: activeCategories(), total: categories.length }) }}</span></legend>
                @for (c of categories; track c) {
                  @let locked = d.locked.includes(c);
                  <label class="flex items-center gap-3 rounded-xl border border-border p-3" [class.cursor-pointer]="!locked">
                    <span class="grid size-8 shrink-0 place-items-center rounded-lg" [class]="ui[c].tone" aria-hidden="true"><aula-icon [name]="ui[c].icon" [size]="16" /></span>
                    <span class="min-w-0 flex-1">
                      <b class="block text-sm">{{ t.categories[c] }} @if (locked) { <span class="badge ml-1 bg-muted text-muted-foreground">{{ t.locked }}</span> }</b>
                      <span class="type-meta text-muted-foreground">{{ t.categoryHints[c] }}</span>
                    </span>
                    <input type="checkbox" role="switch" class="size-5 accent-[var(--primary)]" [checked]="d.categories[c] !== false" [disabled]="locked" (change)="setCategory(c, $any($event.target).checked)" />
                  </label>
                }
              </fieldset>
              @if (facade.prefs.error(); as err) {
                <p role="alert" class="text-sm text-tone-danger">{{ err }}</p>
              }
            </div>
            <footer class="flex justify-end gap-2 border-t border-border p-4">
              <button aulaButton variant="ghost" type="button" (click)="prefsDialog.close()">{{ t.cancel }}</button>
              <button aulaButton type="submit" [loading]="facade.savingPrefs()">{{ t.save }}</button>
            </footer>
          </form>
        } @else {
          <div class="p-6"><aula-spinner [label]="i18n.t().common.loading" /></div>
        }
      </dialog>
      @if (savedNote()) {
        <p role="status" class="mt-3 text-sm font-semibold text-tone-success">{{ t.saved }}</p>
      }
    </section>
  `,
})
export default class NotificationsPage {
  protected readonly plain = plainText; // [2026-11-30]: vista de una línea sin marcas de Markdown
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(NotificationsFacade);
  private readonly session = inject(SessionService);
  protected readonly ui = CATEGORY_UI;
  protected readonly categories = NOTIFICATION_CATEGORIES;
  protected readonly channels = [
    { key: 'inApp', hint: 'inAppHint', icon: 'bell' },
    { key: 'email', hint: 'emailHint', icon: 'send' },
  ] as const;
  protected readonly admin = computed(() => this.session.hasRole('ADMIN'));
  // [hasRead]: «Borrar leídas» solo cuando hay algo que borrar
  protected readonly hasRead = computed(() => (this.facade.inbox.data()?.items ?? []).some((i) => i.isRead));

  readonly preferencias = input<string>(); // ?preferencias=1 (withComponentInputBinding) → abre el modal (enlace de la campana de Next.js)
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('prefsDialog');
  private readonly noticeDialog = viewChild.required<ElementRef<HTMLDialogElement>>('noticeDialog');
  protected readonly opened = signal<AppNotification | null>(null); // [2026-11-26]: aviso abierto en el diálogo

  // [openNotice · 2026-11-26]: abre el aviso sin enlace en el <dialog> y lo marca leído (mismo efecto que «Abrir» con enlace) | [Patrón]: Command
  protected openNotice(n: AppNotification): void {
    this.opened.set(n);
    if (!n.isRead) this.facade.markRead(n.id);
    this.noticeDialog().nativeElement.showModal?.(); // `?.()`: jsdom (pruebas) no implementa showModal
  }
  // [draft]: copia editable de las preferencias (null = modal cerrado) | `signal` (Angular)
  protected readonly draft = signal<{ inApp: boolean; email: boolean; categories: Record<string, boolean>; locked: string[] } | null>(null);
  protected readonly savedNote = signal(false);

  // [counts]: conteos por categoría del servidor (todas las páginas) | `computed` (signals)
  private readonly counts = computed(() => this.facade.inbox.data()?.counts ?? {});
  protected readonly total = computed(() => Object.values(this.counts()).reduce((a, b) => a + b, 0));
  protected readonly tab = computed<Tab>(() => this.facade.category() ?? this.facade.filter());
  protected readonly tabs = computed(() => {
    const t = this.i18n.t().notifications;
    return [
      { key: 'all' as Tab, label: t.tabs.all, n: this.total() },
      { key: 'unread' as Tab, label: t.tabs.unread, n: this.facade.unread() },
      ...NOTIFICATION_CATEGORIES.filter((c) => (this.counts()[c] ?? 0) > 0).map((c) => ({ key: c as Tab, label: t.categories[c], n: this.counts()[c] ?? 0 })),
    ];
  });
  // [Paginación · diseño 03]: cargadas · total de la pestaña activa (conteo del servidor) · restantes (nunca negativo) | `computed` (signals)
  protected readonly loaded = computed(() => this.facade.inbox.data()?.items.length ?? 0);
  protected readonly tabTotal = computed(() => Math.max(this.loaded(), this.tabs().find((x) => x.key === this.tab())?.n ?? 0)); // `max`: nunca «1 de 0» si el conteo aún no llegó
  protected readonly remaining = computed(() => Math.max(0, this.tabTotal() - this.loaded()));
  protected readonly activeCategories = computed(() => {
    const d = this.draft();
    return d ? NOTIFICATION_CATEGORIES.filter((c) => d.categories[c] !== false).length : 0;
  });
  protected readonly cat = categoryOf;

  constructor() {
    void this.facade.load(true); // `true`: bandeja paginada (filtro + página)
    void this.session.load(); // Idempotente (memo): el guard ya la pidió; aquí asegura `admin()` también fuera del router (pruebas, Custom Element)
    this.facade.connect(inject(DestroyRef));
    // [Deep link]: ?preferencias=1 → abre el modal una vez | `untracked`: abrirlo no crea dependencias del efecto
    effect(() => {
      if (this.preferencias() === '1') untracked(() => void this.openPrefs());
    });
  }

  // [select]: pestaña → filtro (todas / no leídas) o categoría | una categoría muestra todas sus notificaciones (leídas o no)
  protected select(tab: Tab): void {
    if (tab === 'all' || tab === 'unread') {
      this.facade.category.set(null);
      void this.facade.setFilter(tab);
    } else {
      this.facade.filter.set('all');
      void this.facade.setCategory(tab);
    }
  }

  // [openPrefs]: abre el <dialog> y carga las preferencias (la copia editable se crea al llegar)
  protected async openPrefs(): Promise<void> {
    this.savedNote.set(false);
    this.dialog().nativeElement.showModal?.(); // `?.()`: jsdom (pruebas) no implementa showModal
    const p = await this.facade.loadPrefs();
    if (p) this.draft.set({ ...p, categories: { ...p.categories } });
  }

  protected setChannel(key: 'inApp' | 'email', on: boolean): void {
    this.draft.update((d) => d && { ...d, [key]: on });
  }

  protected setCategory(c: NotificationCategory, on: boolean): void {
    this.draft.update((d) => d && { ...d, categories: { ...d.categories, [c]: on } });
  }

  // [savePrefs]: guarda; si sale bien cierra el modal y lo anuncia (role="status")
  protected async savePrefs(): Promise<void> {
    const d = this.draft();
    if (!d) return;
    if (await this.facade.savePrefs({ inApp: d.inApp, email: d.email, categories: d.categories })) {
      this.dialog().nativeElement.close?.();
      this.draft.set(null);
      this.savedNote.set(true);
    }
  }

  // [clearRead]: acción destructiva en lote → confirmación nativa (`confirm`, Web API) antes de borrar
  protected clearRead(): void {
    if (confirm(this.i18n.t().notifications.confirmClear)) void this.facade.clearRead();
  }

  // [internal]: href solo si es interno (o null → la plantilla no muestra el enlace) | [Seguridad]: sin open redirect
  protected internal(href: string | undefined): string | null {
    return isInternalHref(href) ? href : null;
  }

  // `toLocaleString` (ECMA-402): fecha en el formato del idioma activo
  // [2026-11-23 · diseño 03]: + tiempo relativo «(hace 8 min)» con `Intl.RelativeTimeFormat` (ECMA-402) → se lee de un vistazo | Función pura sobre la fecha
  protected format(iso: string): string {
    const date = new Date(iso);
    const mins = Math.round((date.getTime() - Date.now()) / 60_000); // negativo = pasado
    const rtf = new Intl.RelativeTimeFormat(this.i18n.intl(), { numeric: 'auto' });
    const rel =
      Math.abs(mins) < 60 ? rtf.format(mins, 'minute') : Math.abs(mins) < 1440 ? rtf.format(Math.round(mins / 60), 'hour') : rtf.format(Math.round(mins / 1440), 'day');
    return `${date.toLocaleString(this.i18n.intl(), { dateStyle: 'medium', timeStyle: 'short' })} (${rel})`;
  }
}
