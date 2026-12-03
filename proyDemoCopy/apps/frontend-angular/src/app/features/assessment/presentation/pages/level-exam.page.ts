import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LANGUAGES } from '@aula/shared-schemas';
import { SessionService } from '@core/auth/session.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ReturnLinkComponent } from '@core/layout/return-to';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { LevelTintDirective } from '@shared/ui/atoms/level-tint/level-tint.directive';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { LanguageChipsComponent } from '@shared/ui/molecules/language-chips/language-chips.component';
import { VoiceRecorderComponent, type Recording } from '@shared/ui/organisms/voice-recorder/voice-recorder.component';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { LevelExamFacade } from '../../application/level-exam.facade';
import { CEFR_LEVELS, clock, currentSection, eadPercent, gradeLabel, MAX_PLAYS, scaleLegend, secondsLeft, SKILLS, wordCount, type Sitting, type SittingSection, type Skill } from '../../domain/models/assessment';
import type { IconName } from '@shared/ui/atoms/icon/icon.component';
// [LevelExamPage · Presentación · 2026-11-26 · RF-154/155/159/161]: /evaluacion — convocatoria ÚNICA del examen de nivel con las cuatro destrezas
//   antes: idioma + nivel (pills/select), secciones con su tiempo y si hay consignas · durante: secciones EN ORDEN con cronómetro del servidor
//   (Reading/Listening = preguntas cerradas; Listening con audio máx. 2 veces; Writing = texto; Speaking = grabación) · después: desglose EAD por destreza,
//   nivel = destreza más baja, estado (provisional/validado), certificado y recomendaciones de la destreza más débil
// [Patrón]: Container (smart) + Facade + State Machine (sin abrir → abierta → entregada) | [Principio]: SRP + DIP | [Paradigma]: Declarativo + Reactivo (signals)
// [A11y]: <ol> de secciones con estado en texto, cronómetro con role="timer" y aviso aria-live al acabar, radios agrupados en <fieldset>/<legend>, barra EAD role="meter"

@Component({
  selector: 'aula-level-exam-page',
  imports: [RouterLink, ReturnLinkComponent, CardPageTemplate, IconComponent, LevelTintDirective, SpinnerComponent, LanguageChipsComponent, VoiceRecorderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().levelExam;
    <aula-card-page [heading]="t.title" [subtitle]="t.subtitle">
      <aula-return-link pageBack fallback="/quiz" [label]="t.back" />
      @if (staff()) {
        <!-- [Docente/Admin]: crear consignas y validar Writing/Speaking (antes mezclado en esta pantalla) -->
        <p class="mb-4"><a routerLink="/evaluacion/gestion" class="btn btn-outline btn-sm"><aula-icon name="clipboard-list" /> {{ t.manage }}</a></p>
      }
      @if (facade.error(); as err) {
        <p role="alert" class="mb-4 rounded-lg border border-tone-danger-line bg-tone-danger-soft p-3 text-sm text-tone-danger">{{ err }}</p>
      }

      @if (facade.sitting(); as s) {
        <!-- ───── Convocatoria en curso o terminada ───── -->
        <header class="mb-4 flex flex-wrap items-center gap-2">
          <span [aulaLevel]="s.level" class="badge bg-(--lvl) text-white">{{ s.level }}</span>
          <b>{{ i18n.languageName(s.language) }}</b>
          <span class="badge bg-muted">{{ t.status[s.status] }}</span>
        </header>
        <!-- [Pasos]: las 4 secciones en orden con su estado en texto -->
        <ol class="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" [attr.aria-label]="t.sections">
          @for (sec of s.sections; track sec.skill; let i = $index) {
            <li class="surface flex items-center gap-2 p-3" [attr.aria-current]="current()?.skill === sec.skill ? 'step' : null" [class.ring-2]="current()?.skill === sec.skill" [class.ring-primary]="current()?.skill === sec.skill">
              <span class="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold">{{ i + 1 }}</span>
              <span class="min-w-0 flex-1">
                <b class="block truncate text-sm">{{ t.skills[sec.skill] }}</b>
                <span class="type-meta text-muted-foreground">{{ sec.submittedAt ? t.done : current()?.skill === sec.skill ? t.current : t.pending }} · {{ i18n.fmt(t.minutes, { n: sec.task?.timeMinutes ?? 0 }) }}</span>
              </span>
              @if (sec.submittedAt) { <aula-icon name="circle-check" class="text-tone-success" /> }
            </li>
          }
        </ol>

        @if (current(); as sec) {
          @if (sec.task; as task) {
            <section class="surface space-y-4 p-4 sm:p-6" [attr.aria-labelledby]="'sec-' + sec.skill">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="title-section" [id]="'sec-' + sec.skill">{{ t.skills[sec.skill] }} · {{ task.title }}</h2>
                @if (left() !== null) {
                  <p role="timer" class="badge font-mono text-base" [class]="(left() ?? 0) < 60 ? 'bg-tone-danger-soft text-tone-danger' : 'bg-tone-brand-soft text-tone-brand'" [attr.aria-label]="t.timeLeft">⏱ {{ clockOf(left() ?? 0) }}</p>
                }
              </div>
              <p class="whitespace-pre-line" [attr.lang]="s.language">{{ task.prompt }}</p>

              @if (!sec.startedAt) {
                <p class="type-meta text-muted-foreground">{{ t.how[sec.skill] }}</p>
                <button type="button" class="btn btn-primary" [disabled]="facade.busy()" (click)="facade.open(sec.skill)">{{ i18n.fmt(t.open, { n: task.timeMinutes }) }}</button>
              } @else {
                @if (sec.skill === 'reading' && task.passage) {
                  <article class="max-h-96 overflow-y-auto whitespace-pre-line rounded-xl bg-muted/50 p-4 leading-relaxed" [attr.lang]="s.language">{{ task.passage }}</article>
                }
                @if (sec.skill === 'listening') {
                  <!-- [RF-155]: máx. 2 reproducciones, sin transcripción · el contador lo lleva el SERVIDOR -->
                  <div class="flex flex-wrap items-center gap-3">
                    <button type="button" class="btn btn-outline" [disabled]="facade.busy() || sec.plays >= maxPlays" (click)="play()"><aula-icon name="volume-2" /> {{ i18n.fmt(t.play, { n: sec.plays, max: maxPlays }) }}</button>
                    @if (sec.plays >= maxPlays) { <span class="type-meta text-muted-foreground">{{ t.noPlays }}</span> }
                  </div>
                  @if (audioUrl(); as url) { <audio class="w-full" controls autoplay [src]="url" controlsList="nodownload noplaybackrate"></audio> }
                }
                @if (sec.skill === 'reading' || sec.skill === 'listening') {
                  <form class="space-y-4" (submit)="$event.preventDefault(); deliverClosed(sec)">
                    @for (q of task.questions; track $index; let qi = $index) {
                      <fieldset class="rounded-xl border border-border p-3">
                        <legend class="px-1 text-sm font-semibold"><span class="sr-only">{{ i18n.fmt(t.question, { n: qi + 1 }) }}: </span>{{ qi + 1 }}. <span [attr.lang]="s.language">{{ q.prompt }}</span></legend>
                        <div class="grid gap-1.5 sm:grid-cols-2">
                          @for (o of q.options; track $index; let oi = $index) {
                            <label class="flex items-center gap-2 rounded-lg p-2 hover:bg-muted">
                              <input type="radio" class="size-4 accent-[var(--primary)]" [name]="'q' + qi" [checked]="answers()[qi] === oi" (change)="answer(qi, oi)" />
                              <span [attr.lang]="s.language">{{ o }}</span>
                            </label>
                          }
                        </div>
                      </fieldset>
                    }
                    <button type="submit" class="btn btn-primary" [disabled]="facade.busy()">{{ t.deliver }}</button>
                  </form>
                }
                @if (sec.skill === 'writing') {
                  <label class="grid gap-1 text-sm font-semibold" for="lx-text">{{ t.yourText }} <span class="type-meta font-normal text-muted-foreground" aria-live="polite">{{ i18n.fmt(t.words, { n: words() }) }}</span></label>
                  <textarea id="lx-text" rows="10" class="control w-full" [attr.lang]="s.language" [value]="text()" (input)="text.set($any($event.target).value)" [disabled]="facade.busy()"></textarea>
                  <button type="button" class="btn btn-primary" [disabled]="facade.busy() || !text().trim()" (click)="deliverProductive('writing')">{{ t.deliver }}</button>
                }
                @if (sec.skill === 'speaking') {
                  <p class="type-meta text-muted-foreground">{{ i18n.fmt(t.recordHint, { min: task.minSeconds, max: task.maxSeconds }) }}</p>
                  <aula-voice-recorder [labels]="i18n.t().media.recorder" [maxSeconds]="task.maxSeconds" [language]="s.language" [disabled]="facade.busy()" (recorded)="recording.set($event)" />
                  <button type="button" class="btn btn-primary" [disabled]="facade.busy() || !recording()" (click)="deliverProductive('speaking')">{{ t.deliver }}</button>
                }
                @if (facade.busy() && (sec.skill === 'writing' || sec.skill === 'speaking')) { <aula-spinner [label]="t.sending" /> }
              }
            </section>
          }
        } @else {
          <!-- ───── Resultado (RF-159/161) ───── -->
          <section class="surface space-y-4 p-4 sm:p-6" aria-labelledby="lx-result">
            <h2 id="lx-result" class="title-section">{{ t.result }}</h2>
            <!-- [Desglose de Competencias · 2026-11-26 · pedido del usuario + diseño 33.3 «The 4 Papers»]: una tarjeta por destreza con su EAD / 210,
                 grado («A · C2 Ready») y el % (aciertos o rúbrica) · leyenda de la escala con las anclas de la BD | todo de la convocatoria (NestJS) -->
            <section class="space-y-3" aria-labelledby="lx-papers">
              <div class="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 id="lx-papers" class="title-card">{{ t.papers }}</h3>
                  <p class="type-meta text-muted-foreground">{{ t.papersIntro }}</p>
                </div>
                @if (legend(); as lg) {
                  <p class="flex flex-wrap gap-2 text-xs font-semibold">
                    <span class="badge bg-tone-brand-soft text-tone-brand">{{ i18n.fmt(t.target, { range: lg.target }) }}</span>
                    @if (lg.next) { <span class="badge bg-tone-success-soft text-tone-success">{{ i18n.fmt(t.exceptional, { range: lg.next }) }}</span> }
                  </p>
                }
              </div>
              <ul class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                @for (sec of s.sections; track sec.skill) {
                  <li class="surface flex flex-col gap-2 p-4">
                    <p class="flex items-center gap-2 text-sm font-semibold"><aula-icon [name]="paperIcon[sec.skill]" class="text-primary" /> {{ t.skills[sec.skill] }}</p>
                    <p class="text-2xl font-extrabold tabular-nums">{{ sec.score?.ead ?? '—' }} <span class="text-sm font-semibold text-muted-foreground">/ 210</span></p>
                    <div role="meter" class="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-valuemin="0" aria-valuemax="210" [attr.aria-valuenow]="sec.score?.ead ?? 0" [attr.aria-label]="t.skills[sec.skill] + ' · ' + t.ead"><div class="h-full rounded-full bg-primary" [style.width.%]="bar(sec.score?.ead ?? null)"></div></div>
                    @if (gradeOf(sec.score?.grade ?? null, s.level); as g) {
                      <p class="text-sm font-bold">{{ i18n.fmt(t.gradeLabel, { grade: sec.score!.grade!, label: g }) }}</p>
                    } @else if (sec.score?.band) {
                      <p class="text-sm font-bold">{{ i18n.fmt(t.bandReached, { band: sec.score!.band! }) }}</p>
                    }
                    @if (sec.score?.percent != null) {
                      <p class="type-meta text-muted-foreground">{{ sec.score!.percent }} % {{ t.percentOf[sec.skill] }}</p>
                    }
                    <span class="badge mt-auto w-fit" [class]="sec.score?.status === 'validated' ? 'bg-tone-success-soft text-tone-success' : 'bg-tone-warning-soft text-tone-warning'">{{ sec.score?.status === 'validated' ? t.validated : t.provisional }}</span>
                  </li>
                }
              </ul>
            </section>
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead class="text-left text-xs uppercase text-muted-foreground"><tr><th scope="col" class="py-2 pr-3">{{ t.sections }}</th><th scope="col" class="py-2 pr-3">{{ t.ead }}</th><th scope="col" class="py-2 pr-3">{{ t.grade }}</th><th scope="col" class="py-2">{{ t.state }}</th></tr></thead>
                <tbody>
                  @for (sec of s.sections; track sec.skill) {
                    <tr class="border-t border-border">
                      <th scope="row" class="py-2 pr-3 font-semibold">{{ t.skills[sec.skill] }}</th>
                      <td class="py-2 pr-3">
                        @if (sec.score?.ead; as ead) {
                          <span class="font-mono font-bold">{{ ead }}</span> / 210
                          <div role="meter" class="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-muted" aria-valuemin="0" aria-valuemax="210" [attr.aria-valuenow]="ead" [attr.aria-label]="t.ead"><div class="h-full rounded-full bg-primary" [style.width.%]="bar(ead)"></div></div>
                        } @else { — }
                      </td>
                      <td class="py-2 pr-3">@if (sec.score; as sc) { {{ sc.grade ? sc.grade + ' · ' : '' }}{{ sc.band ?? '—' }} } @else { — }</td>
                      <td class="py-2"><span class="badge" [class]="sec.score?.status === 'validated' ? 'bg-tone-success-soft text-tone-success' : 'bg-tone-warning-soft text-tone-warning'">{{ sec.score?.status === 'validated' ? t.validated : t.provisional }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <dl class="grid gap-3 sm:grid-cols-3">
              <div class="rounded-xl border border-border p-3"><dt class="type-meta text-muted-foreground">{{ t.globalEad }}</dt><dd class="text-2xl font-extrabold">{{ s.globalEad ?? '—' }}</dd></div>
              <div class="rounded-xl border border-border p-3"><dt class="type-meta text-muted-foreground">{{ t.certified }}</dt><dd class="text-2xl font-extrabold">{{ s.certifiedLevel ?? '—' }}</dd></div>
              <div class="rounded-xl border border-border p-3"><dt class="type-meta text-muted-foreground">{{ t.state }}</dt><dd class="font-bold">{{ t.status[s.status] }}</dd></div>
            </dl>
            @if (s.status === 'certified') {
              <a href="/certificados" class="btn btn-primary"><aula-icon name="award" /> {{ t.certificate }}</a>
            }
            @if (s.weakest && s.recommendations.length) {
              <div>
                <h3 class="title-card mb-2">{{ t.recommendations }} · {{ i18n.fmt(t.reinforce, { skill: t.skills[s.weakest] }) }}</h3>
                <ul class="flex flex-wrap gap-2">
                  @for (r of s.recommendations; track r.href) { <li><a class="btn btn-outline btn-sm" [href]="r.href">{{ r.label }}</a></li> }
                </ul>
              </div>
            }
          </section>
        }
      } @else {
        <!-- ───── Antes de empezar ───── -->
        <section class="surface space-y-4 p-4 sm:p-6" aria-labelledby="lx-choose">
          <h2 id="lx-choose" class="title-section">{{ t.choose }}</h2>
          <aula-language-chips [(value)]="lang" [label]="t.language" [allowAll]="false" />
          <label class="grid max-w-xs gap-1 text-sm font-semibold">{{ t.level }}
            <select class="control" [value]="lvl()" (change)="lvl.set($any($event.target).value)">
              @for (l of levels; track l) { <option [value]="l">{{ l }}</option> }
            </select>
          </label>
          <ul class="grid gap-2 sm:grid-cols-2">
            @for (k of skills; track k) {
              <li class="rounded-xl border border-border p-3"><b class="block text-sm">{{ t.skills[k] }}</b><span class="type-meta text-muted-foreground">{{ t.how[k] }}</span></li>
            }
          </ul>
          <p class="type-meta text-muted-foreground">{{ t.rules }}</p>
          @if (facade.availability.data(); as a) {
            @if (a.missing.length) {
              <p role="status" class="rounded-lg bg-tone-warning-soft p-3 text-sm text-tone-warning">{{ i18n.fmt(t.missing, { skills: missingNames(a.missing) }) }}</p>
            } @else if (!a.canStart && !a.openSittingId) {
              <p role="status" class="rounded-lg bg-tone-warning-soft p-3 text-sm text-tone-warning">{{ i18n.fmt(t.limit, { date: (a.nextAt ?? '').slice(0, 10) }) }}</p>
            }
            <button type="button" class="btn btn-primary" [disabled]="facade.busy() || (!a.openSittingId && (a.missing.length > 0 || !a.canStart))" (click)="start()">{{ a.openSittingId ? t.resume : t.start }}</button>
          } @else {
            <aula-spinner [label]="i18n.t().common.loading" />
          }
        </section>
      }

      <!-- ───── Historial ───── -->
      <section class="mt-6 space-y-2" aria-labelledby="lx-history">
        <h2 id="lx-history" class="title-section">{{ t.history }}</h2>
        @if (facade.history.status() === 'empty') { <p class="text-muted-foreground">{{ t.noHistory }}</p> }
        <ul class="divide-y divide-border rounded-xl border border-border">
          @for (h of facade.history.data() ?? []; track h.id) {
            <li class="flex flex-wrap items-center justify-between gap-2 p-3">
              <span><span [aulaLevel]="h.level" class="badge bg-(--lvl) text-white">{{ h.level }}</span> {{ i18n.languageName(h.language) }} · {{ h.createdAt.slice(0, 10) }} · {{ t.status[h.status] }}{{ h.certifiedLevel ? ' · ' + h.certifiedLevel : '' }}</span>
              <button type="button" class="btn btn-outline btn-sm" (click)="view(h)">{{ t.view }}</button>
            </li>
          }
        </ul>
      </section>
    </aula-card-page>
  `,
})
export default class LevelExamPage {
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(LevelExamFacade);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  // `input()` + withComponentInputBinding (Angular): ?language=en&level=A1 (tarjetas de Exámenes) · ?id= (una convocatoria del historial)
  readonly language = input<string>();
  readonly level = input<string>();
  readonly id = input<string>();
  protected readonly levels = CEFR_LEVELS;
  protected readonly skills = SKILLS;
  protected readonly maxPlays = MAX_PLAYS;
  protected readonly staff = computed(() => this.session.hasRole('TEACHER') || this.session.hasRole('ADMIN'));
  protected readonly lang = signal<string>(LANGUAGES[0]);
  protected readonly lvl = signal<string>('A1');
  protected readonly text = signal('');
  protected readonly words = computed(() => wordCount(this.text()));
  protected readonly recording = signal<Recording | null>(null);
  protected readonly answers = signal<(number | null)[]>([]);
  protected readonly audioUrl = signal<string | null>(null);
  protected readonly current = computed(() => {
    const s = this.facade.sitting();
    return s ? currentSection(s) : null;
  });
  // [Reloj]: `now` se actualiza cada segundo → `left` (segundos que quedan según la hora límite del SERVIDOR)
  private readonly now = signal(Date.now());
  protected readonly left = computed(() => secondsLeft(this.current()?.deadline ?? null, this.now()));
  protected readonly clockOf = clock;
  protected readonly bar = eadPercent;
  protected readonly gradeOf = gradeLabel; // [2026-11-26 · diseño 33.3]: «A» → «C2 Ready»
  protected readonly paperIcon: Readonly<Record<Skill, IconName>> = { reading: 'book-open', writing: 'pen-line', listening: 'headphones', speaking: 'mic' };
  // [legend]: «C1 Target: 180–199 · C2 Exceptional: 200+» con las anclas de la BD | `computed` (signals)
  protected readonly legend = computed(() => scaleLegend(this.facade.scale.data(), this.facade.sitting()?.level ?? ''));

  constructor() {
    void this.session.load();
    const timer = setInterval(() => this.now.set(Date.now()), 1000); // `setInterval` (Web API): tic del cronómetro
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      const url = this.audioUrl();
      if (url) URL.revokeObjectURL(url); // Libera el audio de memoria
    });
    // Parámetros de la URL → idioma/nivel elegidos o una convocatoria concreta
    effect(() => {
      const [l, v, id] = [this.language(), this.level(), this.id()];
      untracked(() => {
        if (l && (LANGUAGES as readonly string[]).includes(l)) this.lang.set(l);
        if (v && (CEFR_LEVELS as readonly string[]).includes(v)) this.lvl.set(v);
        if (id) void this.facade.load(id);
      });
    });
    // Idioma o nivel nuevo → disponibilidad (consignas y convocatorias restantes)
    effect(() => {
      const [l, v] = [this.lang(), this.lvl()];
      untracked(() => this.facade.check(l, v));
    });
    // Sección nueva → respuestas, texto y grabación limpios
    effect(() => {
      const sec = this.current();
      untracked(() => {
        this.answers.set(Array.from({ length: sec?.task?.questions.length ?? 0 }, () => null));
        this.text.set('');
        this.recording.set(null);
        this.audioUrl.set(null);
      });
    });
    // [Tiempo agotado · RF-154]: al llegar a 0 se entrega lo respondido (Reading/Listening/Writing) | `untracked`: evita bucles
    effect(() => {
      const [l, sec] = [this.left(), this.current()];
      if (l !== 0 || !sec?.startedAt || this.facade.busy()) return;
      untracked(() => {
        if (sec.skill === 'reading' || sec.skill === 'listening') void this.deliverClosed(sec);
        else if (sec.skill === 'writing' && this.text().trim()) void this.deliverProductive('writing');
      });
    });
  }

  protected missingNames(m: readonly string[]): string {
    const names = this.i18n.t().levelExam.skills as Record<string, string>;
    return m.map((k) => names[k] ?? k).join(', ');
  }

  protected answer(q: number, o: number): void {
    this.answers.update((a) => a.map((x, i) => (i === q ? o : x))); // Copia inmutable
  }

  protected async start(): Promise<void> {
    if (await this.facade.start(this.lang(), this.lvl())) void this.router.navigate([], { queryParams: { id: this.facade.sitting()?.id }, replaceUrl: true });
  }

  protected async play(): Promise<void> {
    const url = await this.facade.play();
    if (!url) return;
    const prev = this.audioUrl();
    if (prev) URL.revokeObjectURL(prev);
    this.audioUrl.set(url);
  }

  protected async deliverClosed(sec: SittingSection): Promise<void> {
    if (sec.skill === 'reading' || sec.skill === 'listening') await this.facade.submitClosed(sec.skill, this.answers());
  }

  protected async deliverProductive(skill: 'writing' | 'speaking'): Promise<void> {
    const answer = skill === 'writing' ? this.text() : this.recording()?.blob;
    if (answer) await this.facade.submitProductive(skill, answer);
  }

  protected view(h: Sitting): void {
    void this.router.navigate([], { queryParams: { id: h.id }, replaceUrl: true });
    void this.facade.load(h.id);
  }
}
