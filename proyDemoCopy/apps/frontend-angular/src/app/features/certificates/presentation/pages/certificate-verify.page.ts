import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { explorerTxUrl } from '@core/web3/chains';
import { I18nService } from '@core/i18n/i18n.service';
import { BadgeComponent } from '@shared/ui/atoms/badge/badge.component';
import { ButtonComponent } from '@shared/ui/atoms/button/button.component';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { UserAvatarComponent } from '@shared/ui/atoms/user-avatar/user-avatar.component'; // [2026-11-25]: avatar opcional del titular
import { FormFieldComponent } from '@shared/ui/molecules/form-field/form-field.component';
import { LevelTintDirective } from '@shared/ui/atoms/level-tint/level-tint.directive';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { RouterLink } from '@angular/router';
import { sameHash, sha256Hex, type PdfCheck, type PublicCertificate } from '../../domain/models/certificates';
import { BackLinkComponent } from '@shared/ui/atoms/back-link/back-link.component'; // [2026-10-24]: «Volver a certificados» uniforme
import { SessionService } from '@core/auth/session.service';
import { CertificatesFacade } from '../../application/certificates.facade';
// [CertificateVerifyPage · Presentación]: /certificados/verificar y /certificados/verificar/:code (Caso E: ruta única del QR) — verificación PÚBLICA por código (AULA-XXXX-XXXX) o por hash de la transacción de Sepolia (RF-93); el resultado se pinta como diploma con el color de su nivel MCER | [Patrón]: Container + Máquina de estados | [Principio]: SRP + DIP (fachada) + Fail Fast (formato validado antes de llamar) | [Paradigma]: Declarativo + Reactivo
// [Sin sesión]: ruta en ANGULAR_PUBLIC_PREFIXES de Next.js; AppComponent la pinta sin sidebar para visitantes · [A11y]: resultado en role="status", errores en role="alert", veredicto con icono + texto

@Component({
  selector: 'aula-certificate-verify-page',
  imports: [
    RouterLink,
    BackLinkComponent,
    CardPageTemplate,
    FormFieldComponent,
    BadgeComponent,
    ButtonComponent,
    SpinnerComponent,
    IconComponent,
    UserAvatarComponent,
    LevelTintDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().certificates;
    <aula-card-page [heading]="t.verifyTitle" [subtitle]="t.verifySubtitle">
      <!-- [Volver · 2026-10-24]: con sesión → «Volver a certificados» encima del título (slot pageBack); un visitante sin sesión no tiene «Mis certificados» -->
      @if (session.isAuthenticated()) {
        <a pageBack aulaBackLink routerLink="/certificados">{{ t.backToCertificates }}</a>
      }
      <!-- (submit) nativo: Enter también envía; preventDefault evita recargar la página -->
      <!-- [2026-11-25 · pedido del usuario «el botón Verificar no está alineado con el input»]: la pista va DEBAJO de la fila (antes dentro del campo y el botón
           se alineaba con la pista, más abajo) → \`sm:items-end\` alinea el botón con el input | el botón ya no muestra spinner («sin snippet»): el estado sale abajo -->
      <form
        class="flex flex-col gap-3 sm:flex-row sm:items-end"
        (submit)="$event.preventDefault(); check()"
      >
        <aula-form-field
          class="flex-1"
          fieldId="cert-lookup"
          [label]="t.lookup"
        >
          <input
            id="cert-lookup"
            class="control w-full eeg-mono"
            autocomplete="off"
            spellcheck="false"
            aria-describedby="cert-lookup-hint"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
          />
        </aula-form-field>
        <button aulaButton type="submit" class="h-10" [disabled]="facade.verification.loading()">
          {{ t.verify }}
        </button>
      </form>
      <p id="cert-lookup-hint" class="mt-1 type-meta text-muted-foreground">{{ t.lookupHint }}</p>

      <div class="mt-6" aria-live="polite">
        @switch (facade.verification.status()) {
          @case ('loading') {
            <aula-spinner [label]="t.checking" />
          }
          @case ('error') {
            <p role="alert" class="text-tone-danger">{{ facade.verification.error() }}</p>
          }
          @case ('success') {
            @let r = facade.verification.data()!;
            <!-- [Diploma · 2026-11-25 · pedido del usuario «¿por qué aquí es negro y en Gestión blanco?»]: fondo CLARO (bg-card) como el PDF y la previsualización de Gestión;
                 escuadras, sello y acentos siguen con el color del nivel MCER (--lvl) | sin colores fijos → los temas lo recalculan -->
            <section
              role="status"
              aria-labelledby="cert-result"
              [aulaLevel]="r.cefrLevel"
              class="grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem]"
            >
              <article
                class="relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-8 text-center text-foreground shadow-sm"
              >
                @for (c of corners; track c) {
                  <span
                    aria-hidden="true"
                    class="absolute size-5 border-(--lvl) opacity-80"
                    [class]="c"
                  ></span>
                }
                <div
                  class="mx-auto mb-3 grid size-16 place-items-center rounded-full border-2 border-(--lvl) bg-(--lvl)/15 text-xl font-extrabold text-(--lvl)"
                >
                  {{ r.cefrLevel ?? '★' }}
                </div>
                <p class="type-meta font-extrabold tracking-[0.2em] text-(--lvl) uppercase">
                  Aula de Idiomas · {{ r.cefrLevel ? t.level + ' ' + r.cefrLevel : t.general }}
                </p>
                <p class="mt-3 type-meta text-muted-foreground">{{ t.certifies }}</p>
                <!-- [2026-11-25]: avatar del titular SOLO si lo permitió (showOnCredential) · nunca en el PDF oficial -->
                @if (r.avatarConfig) {
                  <aula-user-avatar class="mx-auto mt-2 size-16 overflow-hidden rounded-full bg-muted" size="h-20 w-12" [config]="r.avatarConfig" />
                }
                <p class="mt-1 text-2xl font-extrabold">{{ r.recipientName }}</p>
                <p class="mt-1 type-meta text-muted-foreground">{{ t.completed }}</p>
                <h2 id="cert-result" class="title-section mt-1 text-(--lvl)">
                  {{ r.courseTitle }}
                </h2>
                <hr class="my-5 border-border" />
                <div class="flex items-center justify-center gap-6">
                  <div>
                    <p class="eeg-mono font-bold">{{ r.code }}</p>
                    <p class="type-meta text-muted-foreground">{{ t.code }}</p>
                  </div>
                  <span class="h-9 w-px bg-border" aria-hidden="true"></span>
                  <div>
                    <p class="eeg-mono font-bold">
                      <time [attr.datetime]="r.issuedAt">{{ date(r.issuedAt) }}</time>
                    </p>
                    <p class="type-meta text-muted-foreground">{{ t.date }}</p>
                  </div>
                </div>
                <!-- [QR]: marco en el color del nivel (como el diploma de NeuroLearning) · SVG de NestJS con la librería qrcode -->
                <div
                  class="mt-5 inline-block rounded-xl border-2 border-(--lvl) bg-(--lvl)/15 p-2.5"
                >
                  <img
                    [src]="facade.qrUrl(r.code)"
                    width="112"
                    height="112"
                    [alt]="t.qrAlt + ' ' + r.code"
                    class="block size-28 rounded-md bg-white"
                  />
                </div>
                <div class="mt-5 flex items-center justify-center gap-2">
                  <span
                    class="eeg-mono max-w-[16rem] truncate text-[10px] text-muted-foreground"
                    [title]="r.pdfSha256"
                    >SHA-256 {{ r.pdfSha256 }}</span
                  >
                  <button
                    type="button"
                    class="rounded bg-muted px-2 py-0.5 text-[10px] text-muted-foreground hover:bg-muted/70"
                    (click)="copy(r.pdfSha256)"
                  >
                    {{ copied() ? t.copied : t.copy }}
                  </button>
                </div>
              </article>

              <!-- [Veredicto + cadena]: tarjeta clara con el resultado en texto -->
              <aside class="space-y-3 rounded-2xl border border-border bg-muted/30 p-4 text-sm">
                <!-- [Acciones · 2026-11-25 · diseño 34.1 = detalle de Gestión]: descargar (solo el dueño, con sesión) · blockchain · LinkedIn · compartir -->
                <div class="grid gap-2">
                  @if (ownId(r.code); as id) {
                    <a aulaButton size="sm" class="w-full" [href]="'/api/certificates/' + id + '/pdf'" download><aula-icon name="download" /> {{ t.downloadPdf }}</a>
                  }
                  @if (r.anchor; as a) {
                    <a aulaButton variant="outline" size="sm" class="w-full" [href]="explorer(a.txHash)" target="_blank" rel="noopener noreferrer"><aula-icon name="shield-check" /> {{ t.verifyChain }}</a>
                  } @else {
                    <button aulaButton variant="outline" size="sm" class="w-full" type="button" [disabled]="true" [title]="t.notAnchored"><aula-icon name="shield-check" /> {{ t.verifyChain }}</button>
                  }
                  @if (r.status !== 'revoked') {
                    <a aulaButton variant="ghost" size="sm" class="w-full bg-muted/60" [href]="linkedIn(r)" target="_blank" rel="noopener noreferrer"><aula-icon name="external-link" /> {{ t.addLinkedIn }}</a>
                    <button aulaButton variant="ghost" size="sm" class="w-full bg-muted/60" type="button" (click)="share(r)"><aula-icon name="link" /> {{ shared() ? t.linkCopied : t.shareCredential }}</button>
                  }
                </div>
                <aula-badge [tone]="r.valid ? 'info' : 'danger'" [icon]="r.valid ? 'check' : 'x'">{{
                  r.valid ? t.valid : t.invalid
                }}</aula-badge>
                @if (r.status === 'revoked') {
                  <p class="text-tone-danger">
                    {{ t.revoked }}{{ r.revokeReason ? ': ' + r.revokeReason : '' }}
                  </p>
                }
                <dl class="divide-y divide-border">
                  <div class="flex justify-between gap-2 py-1.5">
                    <dt class="text-muted-foreground">{{ t.level }}</dt>
                    <dd class="font-semibold">{{ r.cefrLevel ?? t.general }}</dd>
                  </div>
                  <div class="flex justify-between gap-2 py-1.5">
                    <dt class="text-muted-foreground">{{ t.network }}</dt>
                    <dd class="font-semibold">Sepolia</dd>
                  </div>
                  @if (r.anchor; as a) {
                    <div class="flex justify-between gap-2 py-1.5">
                      <dt class="text-muted-foreground">{{ t.confirmationsLabel }}</dt>
                      <dd class="eeg-mono font-semibold">{{ a.confirmations }}</dd>
                    </div>
                  }
                </dl>
                @if (r.anchor; as a) {
                  <p>
                    {{ a.onchainValid ? t.onchainOk : t.onchainBad }} ·
                    {{ i18n.fmt(t.confirmations, { n: a.confirmations }) }}
                  </p>
                  <a
                    aulaButton
                    variant="outline"
                    size="sm"
                    class="w-full"
                    [href]="explorer(a.txHash)"
                    target="_blank"
                    rel="noopener noreferrer"
                    >{{ t.explorer }}</a
                  >
                } @else {
                  <p class="text-muted-foreground">{{ t.notAnchored }}</p>
                }
                <!-- [Caso E · 2026-11-13]: recalcular la huella del PDF EN EL NAVEGADOR y compararla con la registrada (y anclada en Sepolia) -->
                <section class="space-y-1.5 border-t border-border pt-3" [attr.aria-label]="t.pdfCheckTitle">
                  <p class="font-semibold">{{ t.pdfCheckTitle }}</p>
                  <p class="type-meta text-muted-foreground">{{ t.pdfCheckHint }}</p>
                  <label class="btn btn-outline btn-sm w-full cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                    {{ t.pdfChoose }}
                    <input type="file" accept="application/pdf" class="sr-only" (change)="checkPdf($any($event.target), r.pdfSha256)" />
                  </label>
                  <p aria-live="polite" class="type-meta font-semibold"
                     [class.text-tone-success]="pdfCheck() === 'match'"
                     [class.text-tone-danger]="pdfCheck() === 'mismatch' || pdfCheck() === 'error'">
                    @switch (pdfCheck()) {
                      @case ('checking') { {{ t.pdfChecking }} }
                      @case ('match') { {{ t.pdfMatch }} }
                      @case ('mismatch') { {{ t.pdfMismatch }} }
                      @case ('error') { {{ t.pdfError }} }
                    }
                  </p>
                </section>
              </aside>
            </section>

            <!-- [Paneles · 2026-11-25 · pedido del usuario]: Integridad · Permisos del PDF · Trazabilidad (mismos datos y textos que el detalle de Gestión) | <dl>/<ol> semánticos, estado con icono + texto -->
            <div class="mt-4 grid gap-4 md:grid-cols-3">
              <section class="surface space-y-3 p-4 text-sm" aria-labelledby="integrity-h">
                <h2 id="integrity-h" class="title-section flex items-center gap-2"><aula-icon name="key-round" class="text-primary" /> {{ t.integrityTitle }}</h2>
                <p class="rounded-xl p-3 font-semibold" [class]="r.status === 'revoked' ? 'bg-tone-danger-soft text-tone-danger' : 'bg-tone-success-soft text-tone-success'">{{ r.status === 'revoked' ? t.integrityRevoked : t.integrityOk }}</p>
                <dl class="space-y-2">
                  <div class="flex flex-wrap justify-between gap-2"><dt class="title-overline text-muted-foreground">{{ t.signState }}</dt>
                    <dd class="font-semibold" [class]="r.status === 'revoked' ? 'text-tone-danger' : r.anchor ? 'text-tone-success' : 'text-tone-warning'">{{ r.status === 'revoked' ? '✗ ' + t.signRevoked : r.anchor ? '✓ ' + t.signValid : '◷ ' + t.signQueued }}</dd></div>
                  <div class="flex flex-wrap justify-between gap-2"><dt class="title-overline text-muted-foreground">{{ t.algorithm }}</dt><dd class="eeg-mono">SHA-256</dd></div>
                  <div class="flex flex-wrap justify-between gap-2"><dt class="title-overline text-muted-foreground">{{ t.stamp }}</dt><dd>{{ dateTime(r.issuedAt) }}</dd></div>
                  @if (r.sizeBytes) {
                    <div class="flex flex-wrap justify-between gap-2"><dt class="title-overline text-muted-foreground">{{ t.formatSize }}</dt><dd>PDF · {{ kb(r.sizeBytes) }}</dd></div>
                  }
                  <!-- [2026-11-26 · «Horas lectivas acreditadas»]: intensidad del curso o de los cursos del nivel (BD) -->
                  @if (r.hours) {
                    <div class="flex flex-wrap justify-between gap-2"><dt class="title-overline text-muted-foreground">{{ t.hours }}</dt><dd class="font-semibold">{{ i18n.fmt(t.hoursValue, { n: r.hours }) }}</dd></div>
                  }
                  <div class="space-y-1 rounded-xl border border-border bg-muted/40 p-3"><dt class="title-overline text-muted-foreground">{{ t.credentialHash }}</dt><dd class="eeg-mono break-all text-[11px]">{{ r.pdfSha256 }}</dd></div>
                </dl>
              </section>
              <section class="surface space-y-3 p-4 text-sm" aria-labelledby="perms-h">
                <h2 id="perms-h" class="title-section flex items-center gap-2"><aula-icon name="lock" class="text-primary" /> {{ t.permsTitle }}</h2>
                <ul class="space-y-2">
                  @for (p of permissions(r); track p.label) {
                    <li class="flex items-center gap-2">
                      <aula-icon [name]="p.ok ? 'check' : 'x'" [class]="p.ok ? 'text-tone-success' : 'text-tone-danger'" />
                      <span class="flex-1">{{ p.label }}</span>
                      <span class="text-[11px] font-bold uppercase" [class]="p.ok ? 'text-tone-success' : 'text-tone-danger'">{{ p.ok ? t.permAllowed : t.permBlocked }}</span>
                    </li>
                  }
                </ul>
                <p class="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">{{ r.pdfProtected ? t.permsApplied : t.permsNone }}</p>
              </section>
              <section class="surface space-y-3 p-4 text-sm" aria-labelledby="trace-h">
                <h2 id="trace-h" class="title-section flex items-center gap-2"><aula-icon name="link" class="text-primary" /> {{ t.traceTitle }}</h2>
                <ol class="space-y-4">
                  @for (s of trace(r); track s.title) {
                    <li class="flex gap-3">
                      <aula-icon [name]="s.done ? 'circle-check' : 'clock'" [size]="20" class="mt-0.5" [class]="s.done ? 'text-tone-success' : 'text-tone-warning'" />
                      <div class="min-w-0">
                        <p class="font-semibold">{{ s.title }}</p>
                        <p class="text-[11px] font-bold uppercase tracking-wider" [class]="s.done ? 'text-tone-success' : 'text-tone-warning'">{{ s.done ? t.traceDone : t.tracePending }}</p>
                        <p class="type-meta break-words text-muted-foreground">{{ s.detail }}</p>
                      </div>
                    </li>
                  }
                </ol>
              </section>
            </div>
          }
        }
      </div>
    </aula-card-page>
  `,
})
export default class CertificateVerifyPage {
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(CertificatesFacade);
  protected readonly session = inject(SessionService); // `isAuthenticated` (signal computed)
  readonly code = input<string>(); // /certificados/verificar/:code (withComponentInputBinding) · el QR del PDF llega aquí
  protected readonly query = signal('');
  protected readonly explorer = explorerTxUrl;
  protected readonly copied = signal(false);
  protected readonly pdfCheck = signal<PdfCheck>('idle'); // [Caso E]: resultado de comprobar el PDF subido
  // [Escuadras]: 4 esquinas del diploma (posición + bordes que se dibujan)
  protected readonly corners = [
    'top-3 left-3 border-t-2 border-l-2',
    'top-3 right-3 border-t-2 border-r-2',
    'bottom-3 left-3 border-b-2 border-l-2',
    'bottom-3 right-3 border-b-2 border-r-2',
  ];

  protected readonly shared = signal(false);

  // [ownId · 2026-11-25]: id del certificado si es del alumno con sesión (su lista «Mis certificados») → «Descargar PDF firmado» (el PDF solo lo baja su dueño)
  protected ownId(code: string): string | null {
    return this.facade.mine.data()?.items.find((c) => c.code === code)?.id ?? null;
  }

  // [permissions]: filas de «Permisos del PDF» (sin permisos grabados → todo permitido, tal como es el archivo) | Función pura sobre la respuesta
  protected permissions(r: PublicCertificate): { label: string; ok: boolean }[] {
    const t = this.i18n.t().certificates;
    const p = r.pdfPermissions ?? {};
    const on = (v: boolean) => (r.pdfProtected ? v : true);
    return [
      { label: t.permPrint, ok: on(p.printing === 'highResolution') },
      { label: t.permCopy, ok: on(!!p.copying && !!p.contentAccessibility) },
      { label: t.permModify, ok: on(!!p.modifying) },
    ];
  }

  // [trace]: pasos del expediente (emitido · hash · sellado en Sepolia)
  protected trace(r: PublicCertificate): { title: string; done: boolean; detail: string }[] {
    const t = this.i18n.t().certificates;
    return [
      { title: t.traceIssued, done: true, detail: this.dateTime(r.issuedAt) },
      { title: t.traceHash, done: true, detail: `${r.pdfSha256.slice(0, 10)}…${r.pdfSha256.slice(-8)}` },
      { title: t.traceChain, done: !!r.anchor, detail: r.anchor ? `${t.traceChainDone} ${r.anchor.txHash.slice(0, 14)}…` : t.traceChainPending },
    ];
  }

  // [linkedIn]: «Añadir a tu perfil» (URL pública profile/add de LinkedIn, sin API ni token) | `URLSearchParams` (Web API) codifica cada valor
  protected linkedIn(r: PublicCertificate): string {
    const d = new Date(r.issuedAt);
    return `https://www.linkedin.com/profile/add?${new URLSearchParams({
      startTask: 'CERTIFICATION_NAME', name: r.courseTitle, organizationName: 'Aula de Idiomas',
      issueYear: String(d.getFullYear()), issueMonth: String(d.getMonth() + 1), certId: r.code, certUrl: this.publicUrl(r.code),
    })}`;
  }

  // [share]: `navigator.share` (Web Share API) si existe; si no, copia el enlace público | [Patrón]: Progressive Enhancement
  protected share(r: PublicCertificate): void {
    const url = this.publicUrl(r.code);
    if (navigator.share) {
      void navigator.share({ title: `${r.courseTitle} · ${r.recipientName}`, url }).catch(() => undefined);
      return;
    }
    void navigator.clipboard?.writeText(url).then(() => {
      this.shared.set(true);
      setTimeout(() => this.shared.set(false), 1800);
    }, () => undefined);
  }

  private publicUrl(code: string): string {
    return `${location.origin}/certificados/verificar/${encodeURIComponent(code)}`;
  }

  protected kb(n: number): string {
    return `${new Intl.NumberFormat(this.i18n.intl(), { maximumFractionDigits: 1 }).format(n / 1024)} KB`;
  }

  protected dateTime(iso: string): string {
    return new Date(iso).toLocaleString(this.i18n.intl());
  }

  constructor() {
    if (this.session.isAuthenticated()) void this.facade.load(); // [2026-11-25]: con sesión → sus certificados (para «Descargar PDF firmado»)
    // `effect` (Angular): al llegar por el QR se verifica sin pulsar el botón
    effect(() => {
      const c = this.code();
      if (!c) return;
      this.query.set(c);
      void this.facade.verify(c, this.i18n.t().certificates.badFormat);
    });
  }

  protected check(): void {
    void this.facade.verify(this.query(), this.i18n.t().certificates.badFormat);
  }

  // [copy]: `navigator.clipboard` (Web API, requiere contexto seguro) · sin permiso → no hace nada (el hash sigue visible en `title`)
  protected copy(text: string): void {
    void navigator.clipboard?.writeText(text).then(
      () => {
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 1800);
      },
      () => undefined,
    );
  }

  // [checkPdf]: lee el PDF elegido (`File.arrayBuffer`, Web API), calcula su SHA-256 y lo compara con el registrado | nada se sube al servidor
  protected async checkPdf(input: HTMLInputElement, expected: string): Promise<void> {
    const file = input.files?.[0];
    input.value = ''; // Permite volver a elegir el mismo archivo
    if (!file) return;
    this.pdfCheck.set('checking');
    try {
      this.pdfCheck.set(sameHash(await sha256Hex(await file.arrayBuffer()), expected) ? 'match' : 'mismatch');
    } catch {
      this.pdfCheck.set('error');
    }
  }

  protected date(iso: string): string {
    return new Date(iso).toLocaleDateString(this.i18n.intl());
  }
}
