import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { BackLinkComponent } from '@shared/ui/atoms/back-link/back-link.component';
import { ButtonComponent } from '@shared/ui/atoms/button/button.component';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { RichTextComponent } from '@shared/ui/molecules/rich-text/rich-text.component'; // [2026-11-30]: RTE del mensaje
import { NotificationsFacade } from '../../application/notifications.facade';
import { AnnouncementSchema, userLabel, type Announcement, type AnnouncementRole, type AnnouncementTarget, type UserOption } from '../../domain/models/notifications';
// [SendNotificationPage · RF-152 · solo ADMIN]: formulario «Enviar aviso» — destino (todos / rol / usuario buscado por nombre o correo), título, mensaje, enlace interno y correo opcional | [Patrón]: Container + Form con signals + Schema-First (Zod) | [Principio]: SRP + Fail Fast (botón deshabilitado hasta que el formulario es válido) + DIP (habla con la fachada, no con HTTP) | [Paradigma]: Declarativo + Reactivo
// [A11y]: <fieldset>/<legend> para el destino, <label for> en cada campo, campos con error marcados con aria-invalid, pista del enlace con aria-describedby y resultado en role="status"/"alert"
// [Seguridad]: la ruta usa roleGuard('ADMIN') (UX) y NestJS vuelve a exigir @Roles(ADMIN)

@Component({
  selector: 'aula-send-notification-page',
  imports: [CardPageTemplate, ButtonComponent, BackLinkComponent, RichTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().notifications.send;
    <aula-card-page [heading]="t.title" [subtitle]="t.subtitle">
      <!-- [2026-11-24]: «Volver a las notificaciones» FUERA del formulario (slot pageBack, encima del título) → Gestión → Notificaciones (página de Next.js: href) -->
      <a pageBack aulaBackLink href="/admin/notificaciones">{{ t.back }}</a>
      <!-- \`novalidate\`: la validación la hace Zod (mensajes propios y accesibles) -->
      <!-- [2026-11-24]: a todo el ancho y en 2 columnas desde md (antes max-w-2xl dejaba media pantalla vacía)
           [2026-11-24 · pedido del usuario]: sin \`surface\` propia → UN solo contenedor (el de aula-card-page); antes había caja dentro de caja -->
      <form class="grid gap-5 md:grid-cols-2" novalidate (submit)="$event.preventDefault(); submit()">
        <fieldset class="grid content-start gap-2">
          <legend class="mb-1 text-sm font-semibold">{{ t.target }}</legend>
          @for (k of targets; track k) {
            <label class="flex items-center gap-2 text-sm">
              <input type="radio" name="target" [value]="k" [checked]="target() === k" (change)="target.set(k)" />
              {{ t.targets[k] }}
            </label>
          }
        </fieldset>

        @if (target() === 'role') {
          <div class="grid content-start gap-1">
            <label for="n-role" class="text-sm font-semibold">{{ t.role }}</label>
            <select id="n-role" class="control" [value]="role()" (change)="role.set($any($event.target).value)">
              @for (r of roles; track r) {
                <option [value]="r">{{ t.roles[r] }}</option>
              }
            </select>
          </div>
        }
        @if (target() === 'user') {
          <!-- [Buscador de destinatario · RF-152]: escribe → GET /users?search= (espera de 300 ms) → elige de la lista; el UUID queda oculto -->
          <div class="grid content-start gap-1">
            @if (chosen(); as u) {
              <p role="status" class="flex flex-wrap items-center gap-2 text-sm">
                <span class="badge bg-tone-brand-soft text-tone-brand">{{ i18n.fmt(t.selected, { name: label(u) }) }}</span>
                <button aulaButton variant="ghost" size="sm" type="button" (click)="clearUser()">{{ t.change }}</button>
              </p>
            } @else {
              <label for="n-user" class="text-sm font-semibold">{{ t.userId }}</label>
              <input id="n-user" type="search" class="control" autocomplete="off" aria-describedby="n-user-hint n-user-count" [value]="query()" (input)="search($any($event.target).value)" [attr.aria-invalid]="invalid('userId')" />
              <p id="n-user-hint" class="type-meta text-muted-foreground">{{ t.userHint }}</p>
              <!-- aria-live: el lector anuncia cuántos resultados hay al terminar cada búsqueda -->
              <p id="n-user-count" class="sr-only" aria-live="polite">{{ query().trim().length >= 2 ? i18n.fmt(t.results, { n: options().length }) : '' }}</p>
              @if (query().trim().length >= 2) {
                @if (options().length) {
                  <ul class="max-h-56 overflow-y-auto rounded-lg border border-border" [attr.aria-label]="t.userId">
                    @for (u of options(); track u.id) {
                      <li class="border-b border-border last:border-0">
                        <button type="button" class="block w-full px-3 py-2 text-left text-sm hover:bg-muted" (click)="pick(u)">{{ label(u) }}<span class="type-meta text-muted-foreground"> · {{ t.roles[u.role] }}</span></button>
                      </li>
                    }
                  </ul>
                } @else if (!searching()) {
                  <p class="type-meta text-muted-foreground">{{ t.noUsers }}</p>
                }
              }
            }
          </div>
        }

        <div class="grid content-start gap-1">
          <label for="n-title" class="text-sm font-semibold">{{ t.heading }}</label>
          <input id="n-title" class="control" maxlength="120" required [value]="title()" (input)="title.set($any($event.target).value)" [attr.aria-invalid]="invalid('title')" />
        </div>
        <div class="grid gap-1 md:col-span-2">
          <label for="n-body" class="text-sm font-semibold">{{ t.body }}</label>
          <!-- [2026-11-30 · pedido del usuario]: «Mensaje» con editor de texto enriquecido (negrita, títulos, listas → Markdown) -->
          <aula-rich-text inputId="n-body" [rows]="5" [maxLength]="1000" [required]="true" [(value)]="body" [invalid]="!!invalid('body')" />
        </div>
        <div class="grid content-start gap-1">
          <label for="n-href" class="text-sm font-semibold">{{ t.href }}</label>
          <input id="n-href" class="control" placeholder="/cursos" aria-describedby="n-href-hint" [value]="href()" (input)="href.set($any($event.target).value)" [attr.aria-invalid]="invalid('href')" />
          <p id="n-href-hint" class="type-meta text-muted-foreground">{{ t.hrefHint }}</p>
        </div>
        <label class="flex items-center gap-2 self-end text-sm md:pb-7">
          <input type="checkbox" [checked]="email()" (change)="email.set($any($event.target).checked)" />
          {{ t.email }}
        </label>

        <div class="grid gap-2 md:col-span-2">
        @if (touched() && !parsed().success) {
          <p role="alert" class="text-sm text-tone-danger">{{ t.invalid }}</p>
        }
        @if (error()) {
          <p role="alert" class="text-sm text-tone-danger">{{ error() }}</p>
        }
        <div class="flex justify-end">
          <button aulaButton type="submit" [loading]="busy()" [disabled]="busy()">{{ busy() ? t.sending : t.cta }}</button>
        </div>
        </div>
      </form>
    </aula-card-page>
  `,
})
export default class SendNotificationPage {
  protected readonly i18n = inject(I18nService);
  private readonly facade = inject(NotificationsFacade);
  protected readonly targets: AnnouncementTarget[] = ['all', 'role', 'user'];
  protected readonly roles: AnnouncementRole[] = ['USER', 'TEACHER', 'ADMIN'];

  // `signal` (Angular): un campo = una señal → `parsed` se recalcula solo cuando cambian
  protected readonly target = signal<AnnouncementTarget>('all');
  protected readonly role = signal<AnnouncementRole>('USER');
  protected readonly userId = signal('');
  protected readonly title = signal('');
  protected readonly body = signal('');
  protected readonly href = signal('');
  protected readonly email = signal(false);
  protected readonly touched = signal(false); // Errores solo tras el primer intento de envío
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  // [Buscador]: texto escrito, coincidencias, elegido y estado | `label` = userLabel (función pura del dominio)
  protected readonly query = signal('');
  protected readonly options = signal<UserOption[]>([]);
  protected readonly chosen = signal<UserOption | null>(null);
  protected readonly searching = signal(false);
  protected readonly label = userLabel;
  private timer?: ReturnType<typeof setTimeout>;
  private seq = 0; // [Carrera]: solo la última búsqueda pinta resultados (una respuesta lenta no pisa a una nueva)

  // [payload]: solo los campos del destino elegido (el DTO de NestJS rechaza extras con forbidNonWhitelisted)
  private readonly payload = computed<Announcement>(() => ({
    target: this.target(),
    ...(this.target() === 'user' ? { userId: this.userId().trim() } : {}),
    ...(this.target() === 'role' ? { role: this.role() } : {}),
    title: this.title(),
    body: this.body(),
    ...(this.href().trim() ? { href: this.href().trim() } : {}),
    email: this.email(),
  }));
  // `safeParse` (Zod): nunca lanza → resultado con `success` e `issues`
  protected readonly parsed = computed(() => AnnouncementSchema.safeParse(this.payload()));

  // [search]: debounce de 300 ms (`setTimeout`, Web API) → una petición cuando el admin deja de teclear
  protected search(text: string): void {
    this.query.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.runSearch(text), 300);
  }

  private async runSearch(text: string): Promise<void> {
    const id = ++this.seq;
    this.searching.set(true);
    try {
      const found = await this.facade.searchUsers(text);
      if (id === this.seq) this.options.set(found);
    } catch {
      if (id === this.seq) this.options.set([]);
    } finally {
      if (id === this.seq) this.searching.set(false);
    }
  }

  // [pick / clearUser]: elegir guarda el UUID (lo que valida Zod y recibe NestJS); «Cambiar» vuelve al buscador
  protected pick(u: UserOption): void {
    this.chosen.set(u);
    this.userId.set(u.id);
  }

  protected clearUser(): void {
    this.chosen.set(null);
    this.userId.set('');
    this.query.set('');
    this.options.set([]);
  }

  // [invalid]: aria-invalid por campo (null = atributo ausente) tras el primer intento
  protected invalid(field: keyof Announcement): true | null {
    const r = this.parsed();
    return this.touched() && !r.success && r.error.issues.some((i) => i.path[0] === field) ? true : null;
  }

  protected async submit(): Promise<void> {
    this.touched.set(true);
    this.error.set(null);
    const r = this.parsed();
    if (!r.success) return;
    this.busy.set(true);
    try {
      await this.facade.send(r.data as Announcement);
      // [2026-11-24 · borrador → publicar]: se guarda como BORRADOR y se abre Gestión → Notificaciones para aprobarlo
      // `location.assign` (Web API): página de Next.js (fuera del router de Angular) → navegación completa
      location.assign('/admin/notificaciones?creada=1');
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
    } finally {
      this.busy.set(false);
    }
  }
}
