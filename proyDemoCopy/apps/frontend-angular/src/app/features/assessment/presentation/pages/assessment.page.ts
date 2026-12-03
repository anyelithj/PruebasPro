import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { LANGUAGES } from '@aula/shared-schemas';
import { SessionService } from '@core/auth/session.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ButtonComponent } from '@shared/ui/atoms/button/button.component';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { LevelTintDirective } from '@shared/ui/atoms/level-tint/level-tint.directive';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { VoiceRecorderComponent, type Recording } from '@shared/ui/organisms/voice-recorder/voice-recorder.component'; // [Fase 3]: grabadora compartida (MediaRecorder)
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { AssessmentFacade } from '../../application/assessment.facade';
import { CEFR_LEVELS, eadPercent, lengthIssue, parseQuestions, SKILLS, wordCount, type AssessmentTask, type Skill, type SkillScore, type TaskSkill } from '../../domain/models/assessment';
// [AssessmentPage · Presentación · 2026-11-22 · docs/diseno_evaluacion_competencias.md §9]: /evaluacion
//   Estudiante: tareas de escritura por idioma y nivel → escribir (contador de palabras en vivo) → resultado PROVISIONAL (EAD, banda, calificación, rúbrica con evidencia)
//   Docente/Admin: crear y archivar tareas + cola «Por revisar» (validar o ajustar la nota con motivo)
// [Patrón]: Container (smart) + Facade + Máquina de estados (AsyncState) | [Principio]: SRP + DIP | [Paradigma]: Declarativo + Reactivo (signals)
// [A11y]: etiquetas visibles, contador y estado en `aria-live`, barra EAD con `role="meter"` y valor en texto, estado provisional/validado con texto (no solo color)

import { BackLinkComponent } from '@shared/ui/atoms/back-link/back-link.component'; // [2026-11-27]: «Volver a Exámenes» (enlace a Next.js)
@Component({
  selector: 'aula-assessment-page',
  imports: [BackLinkComponent, NgTemplateOutlet, VoiceRecorderComponent, CardPageTemplate, ButtonComponent, IconComponent, SpinnerComponent, LevelTintDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().assessment;
    <aula-card-page [heading]="t.title" [subtitle]="t.subtitle">
      <!-- [2026-11-23]: integrada en Exámenes → «Volver» regresa al catálogo de Exámenes (/quiz) -->
      <!-- [Fix 2026-11-27 · «Volver a Exámenes» daba 404]: /admin/users?tab=examenes no es ruta del remoto Angular → \`href\` a Exámenes de Next.js (/quiz, navegación completa) -->
      <a aulaBackLink pageBack href="/quiz">{{ t.back }}</a>
      <!-- [Filtros]: idioma y nivel (selects nativos con etiqueta visible) -->
      <div class="surface mb-5 flex flex-wrap items-end gap-3 p-4">
        <label class="grid gap-1 text-sm font-semibold">{{ t.language }}
          <select class="control min-w-40" [value]="language()" (change)="setLanguage($any($event.target).value)">
            <option value="">{{ t.all }}</option>
            @for (l of languages; track l) { <option [value]="l">{{ i18n.languageName(l) }}</option> }
          </select>
        </label>
        <label class="grid gap-1 text-sm font-semibold">{{ t.level }}
          <select class="control min-w-28" [value]="level()" (change)="setLevel($any($event.target).value)">
            <option value="">{{ t.all }}</option>
            @for (l of levels; track l) { <option [value]="l">{{ l }}</option> }
          </select>
        </label>
        <!-- [Escala EAD]: bandas de la BD (inicio de cada nivel) -->
        @if (facade.scale.data(); as sc) {
          <p class="ml-auto type-meta text-muted-foreground">{{ t.scaleTitle }}:
            @for (b of sc.bands; track b.level) { <span class="ml-1 font-mono"><b>{{ b.level }}</b> {{ b.start }}</span> }
          </p>
        }
      </div>

      @if (facade.error(); as err) {
        <p role="alert" class="mb-4 rounded-lg border border-tone-danger-line bg-tone-danger-soft p-3 text-sm text-tone-danger">{{ err }}</p>
      }

      <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <!-- ── Tareas + editor ── -->
        <section class="space-y-3" aria-labelledby="tasks-h">
          <h2 id="tasks-h" class="title-section">{{ t.tasks }}</h2>
          <!-- [Fase 3]: Escritura · Expresión oral (grupo de botones con aria-pressed) -->
          <div role="group" [attr.aria-label]="t.tasks" class="inline-flex rounded-full border border-border p-1">
            @for (k of skills; track k) {
              <button type="button" class="rounded-full px-3 py-1 text-sm font-semibold" [class]="facade.skill() === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'" [attr.aria-pressed]="facade.skill() === k" (click)="setSkill(k)">
                <aula-icon [name]="k === 'writing' ? 'pen-line' : 'mic'" /> {{ t.skills[k] }}
              </button>
            }
          </div>
          @if (facade.selected(); as task) {
            <article class="surface space-y-3 p-4">
              <p class="flex flex-wrap items-center gap-2"><span [aulaLevel]="task.level" class="badge bg-(--lvl) text-white">{{ task.level }}</span> <b>{{ task.title }}</b></p>
              <p class="whitespace-pre-line rounded-lg bg-muted/50 p-3" [attr.lang]="task.language">{{ task.prompt }}</p>
              @if (task.skill === 'speaking') {
                <!-- [Fase 3 · Speaking]: graba (MediaRecorder); FastAPI transcribe y mide la fluidez; el audio no se guarda -->
                <p class="type-meta">{{ i18n.fmt(t.seconds, { min: task.minSeconds, max: task.maxSeconds }) }}</p>
                <aula-voice-recorder [labels]="i18n.t().media.recorder" [maxSeconds]="task.maxSeconds" [language]="task.language" [disabled]="facade.submitting()" (recorded)="recording.set($event)" />
              } @else {
                <label class="grid gap-1 text-sm font-semibold" for="assess-text">{{ t.yourText }}</label>
                <textarea id="assess-text" rows="10" class="control w-full" [attr.lang]="task.language" [value]="text()" (input)="text.set($any($event.target).value)" [disabled]="facade.submitting()"></textarea>
                <p class="flex flex-wrap justify-between gap-2 type-meta" aria-live="polite">
                  <span>{{ i18n.fmt(t.words, { n: words() }) }} · {{ task.maxWords ? i18n.fmt(t.range, { min: task.minWords, max: task.maxWords }) : i18n.fmt(t.min, { min: task.minWords }) }}</span>
                  @if (issue(); as i) { <span class="font-semibold text-tone-warning">{{ i === 'short' ? t.short : t.long }}</span> }
                </p>
              }
              @if (facade.submitting()) { <aula-spinner [label]="t.submitting" /> }
              <div class="flex justify-end gap-2">
                <button aulaButton variant="ghost" type="button" (click)="close()" [disabled]="facade.submitting()">{{ t.cancel }}</button>
                <button aulaButton type="button" [loading]="facade.submitting()" [disabled]="!canSubmit()" (click)="submit()">{{ t.submit }}</button>
              </div>
            </article>
          } @else {
            @switch (facade.tasks.status()) {
              @case ('loading') { <aula-spinner [label]="i18n.t().common.loading" /> }
              @case ('empty') { <p class="surface p-6 text-center text-muted-foreground">{{ t.noTasks }}</p> }
              @case ('error') { <p role="alert" class="text-tone-danger">{{ facade.tasks.error() }}</p> }
              @default {
                <ul class="grid gap-3 grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]">
                  @for (task of facade.tasks.data() ?? []; track task.id) {
                    <li class="surface flex flex-col gap-2 p-4">
                      <p class="flex flex-wrap items-center gap-2"><span [aulaLevel]="task.level" class="badge bg-(--lvl) text-white">{{ task.level }}</span><span class="type-meta font-mono">{{ task.language.toUpperCase() }}</span></p>
                      <h3 class="title-card">{{ task.title }}</h3>
                      <p class="line-clamp-3 text-sm text-muted-foreground">{{ task.prompt }}</p>
                      <div class="mt-auto flex gap-2">
                        <button aulaButton class="flex-1" type="button" (click)="open(task)"><aula-icon name="pen-line" /> {{ t.start }}</button>
                        @if (staff()) {
                          <button aulaButton variant="ghost" type="button" class="tip text-tone-danger" [attr.data-tip]="t.archive" [attr.aria-label]="i18n.fmt(t.archiveLabel, { title: task.title })" (click)="facade.archiveTask(task.id)"><aula-icon name="archive" /></button>
                        }
                      </div>
                    </li>
                  }
                </ul>
              }
            }
          }
        </section>

        <!-- ── Mis resultados ── -->
        <section class="space-y-3" aria-labelledby="results-h">
          <h2 id="results-h" class="title-section">{{ t.myResults }}</h2>
          @if (facade.mine.status() === 'loading') { <aula-spinner [label]="i18n.t().common.loading" /> }
          @if (facade.mine.status() === 'empty') { <p class="surface p-6 text-center text-muted-foreground">{{ t.noResults }}</p> }
          <ul class="space-y-3" aria-live="polite">
            @for (s of facade.mine.data() ?? []; track s.id) {
              <li><ng-container *ngTemplateOutlet="scoreCard; context: { $implicit: s }" /></li>
            }
          </ul>
        </section>
      </div>

      <!-- ── Docente / Admin ── -->
      @if (staff()) {
        <div class="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <form class="surface space-y-3 p-4" (submit)="$event.preventDefault(); createTask()" aria-labelledby="new-h">
            <h2 id="new-h" class="title-section">{{ t.newTask }}</h2>
            <label class="grid gap-1 text-sm font-semibold">{{ t.taskTitle }}<input class="control" maxlength="160" [value]="draft().title" (input)="patch('title', $any($event.target).value)" required /></label>
            <label class="grid gap-1 text-sm font-semibold">{{ t.prompt }}<textarea class="control" rows="4" maxlength="1000" [value]="draft().prompt" (input)="patch('prompt', $any($event.target).value)" required></textarea></label>
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="grid gap-1 text-sm font-semibold sm:col-span-2">{{ t.skill }}
                <!-- [2026-11-26 · RF-154/155]: las 4 destrezas del examen de nivel (Reading y Listening con texto + preguntas con clave) -->
                <select class="control" [value]="draft().skill" (change)="patch('skill', $any($event.target).value)">@for (k of createSkills; track k) { <option [value]="k">{{ i18n.t().levelExam.skills[k] }}</option> }</select>
              </label>
              <label class="grid gap-1 text-sm font-semibold">{{ i18n.t().levelExam.sectionMinutes }}<input class="control" type="number" min="1" max="120" [value]="draft().timeMinutes" (input)="patch('timeMinutes', +$any($event.target).value)" /></label>
              @if (draft().skill === 'reading' || draft().skill === 'listening') {
                <label class="grid gap-1 text-sm font-semibold sm:col-span-2">{{ draft().skill === 'reading' ? 'Texto de lectura' : 'Texto que se escuchará (el alumno no lo ve)' }}
                  <textarea class="control" rows="6" maxlength="6000" [value]="draft().passage" (input)="patch('passage', $any($event.target).value)"></textarea>
                </label>
                <label class="grid gap-1 text-sm font-semibold sm:col-span-2">Preguntas (una por bloque; 1.ª línea = pregunta, luego opciones; marca la correcta con *)
                  <textarea class="control font-mono text-xs" rows="8" [value]="draft().questionsText" (input)="patch('questionsText', $any($event.target).value)" placeholder="Where does Ana live?&#10;*In Madrid&#10;In Paris&#10;&#10;Ana is a teacher.&#10;*True&#10;False"></textarea>
                  <span class="type-meta font-normal text-muted-foreground" aria-live="polite">{{ questions().length }} preguntas válidas</span>
                </label>
              }
              <label class="grid gap-1 text-sm font-semibold">{{ t.language }}
                <select class="control" [value]="draft().language" (change)="patch('language', $any($event.target).value)">@for (l of languages; track l) { <option [value]="l">{{ i18n.languageName(l) }}</option> }</select>
              </label>
              <label class="grid gap-1 text-sm font-semibold">{{ t.level }}
                <select class="control" [value]="draft().level" (change)="patch('level', $any($event.target).value)">@for (l of levels; track l) { <option [value]="l">{{ l }}</option> }</select>
              </label>
              @if (draft().skill === 'speaking') {
                <label class="grid gap-1 text-sm font-semibold">{{ t.minSeconds }}<input class="control" type="number" min="5" max="600" [value]="draft().minSeconds" (input)="patch('minSeconds', +$any($event.target).value)" /></label>
                <label class="grid gap-1 text-sm font-semibold">{{ t.maxSeconds }}<input class="control" type="number" min="5" max="600" [value]="draft().maxSeconds" (input)="patch('maxSeconds', +$any($event.target).value)" /></label>
              } @else {
                <label class="grid gap-1 text-sm font-semibold">{{ t.minWords }}<input class="control" type="number" min="0" max="2000" [value]="draft().minWords" (input)="patch('minWords', +$any($event.target).value)" /></label>
                <label class="grid gap-1 text-sm font-semibold">{{ t.maxWords }}<input class="control" type="number" min="0" max="2000" [value]="draft().maxWords" (input)="patch('maxWords', +$any($event.target).value)" /></label>
              }
            </div>
            <div class="flex justify-end"><button aulaButton type="submit" [disabled]="draft().title.trim().length < 3 || draft().prompt.trim().length < 10 || ((draft().skill === 'reading' || draft().skill === 'listening') && (!draft().passage.trim() || !questions().length))">{{ t.create }}</button></div>
          </form>

          <section class="space-y-3" aria-labelledby="review-h">
            <h2 id="review-h" class="title-section">{{ t.review }}</h2>
            @if (facade.queue.status() === 'empty') { <p class="surface p-6 text-center text-muted-foreground">{{ t.noReview }}</p> }
            @for (s of facade.queue.data() ?? []; track s.id) {
              <article class="surface space-y-3 p-4">
                <p class="flex flex-wrap items-center gap-2"><span [aulaLevel]="s.level" class="badge bg-(--lvl) text-white">{{ s.level }}</span> <b>{{ s.task?.title }}</b> <span class="type-meta">{{ i18n.fmt(t.words, { n: count(s.response) }) }}</span></p>
                <p class="max-h-48 overflow-y-auto whitespace-pre-line rounded-lg bg-muted/50 p-3 text-sm" [attr.lang]="s.language">{{ s.response }}</p>
                @if (s.metrics; as m) { <p class="type-meta">{{ i18n.fmt(t.metrics, { wpm: round(m['words_per_minute']), pauses: m['pauses'] ?? 0, secs: round(m['speaking_time_s']) }) }}</p> }
                <p class="type-meta font-semibold text-muted-foreground">{{ t.aiProposal }} ({{ s.model }})</p>
                <ul class="space-y-2">
                  @for (c of s.rubric; track c.key) {
                    <li class="grid gap-2 sm:grid-cols-[1fr_5rem] sm:items-center">
                      <span class="text-sm"><b>{{ c.nameEs }}</b>
                        @if (c.evidence) { <span class="block type-meta text-muted-foreground">{{ t.evidence }}: «{{ c.evidence }}»</span> }
                        @if (c.commentEs) { <span class="block type-meta">{{ c.commentEs }}</span> }
                      </span>
                      <label class="sr-only" [attr.for]="'sc-' + s.id + c.key">{{ c.nameEs }}</label>
                      <input [id]="'sc-' + s.id + c.key" type="number" min="0" max="5" class="control" [value]="c.score ?? ''" (input)="setScore(s.id, c.key, $any($event.target).value)" />
                    </li>
                  }
                </ul>
                <label class="grid gap-1 text-sm font-semibold">{{ t.note }}<textarea class="control" rows="2" maxlength="1000" (input)="setNote(s.id, $any($event.target).value)"></textarea></label>
                <div class="flex justify-end"><button aulaButton type="button" (click)="validate(s)">{{ t.validate }}</button></div>
              </article>
            }
          </section>
        </div>
      }

      <!-- [Tarjeta de resultado]: EAD con barra (role="meter"), banda, calificación, estado y rúbrica con evidencia -->
      <ng-template #scoreCard let-s>
        <article class="surface space-y-3 p-4">
          <p class="flex flex-wrap items-center gap-2">
            <span [aulaLevel]="s.level" class="badge bg-(--lvl) text-white">{{ s.level }}</span>
            <b class="min-w-0 flex-1">{{ s.task?.title }}</b>
            <span class="badge" [class]="s.status === 'validated' ? 'bg-tone-success-soft text-tone-success' : 'bg-tone-warning-soft text-tone-warning'">{{ s.status === 'validated' ? t.validated : t.provisional }}</span>
          </p>
          @if (s.ead !== null) {
            <div>
              <p class="flex flex-wrap items-baseline gap-x-3"><span class="text-3xl font-extrabold">{{ s.ead }}</span><span class="type-meta">/ 210 {{ t.ead }}</span>
                <span class="type-meta">{{ i18n.fmt(t.band, { band: s.band }) }} · {{ s.grade ? i18n.fmt(t.grade, { grade: s.grade }) : t.noGrade }} · {{ s.percent }} %</span></p>
              <div role="meter" class="mt-1 h-2 overflow-hidden rounded-full bg-muted" aria-valuemin="0" aria-valuemax="210" [attr.aria-valuenow]="s.ead" [attr.aria-label]="t.ead">
                <div class="h-full rounded-full bg-primary" [style.width.%]="bar(s.ead)"></div>
              </div>
            </div>
          } @else {
            <p class="type-meta text-tone-warning">{{ t.aiDown }}</p>
          }
          @if (s.metrics; as m) {
            <p class="type-meta">{{ i18n.fmt(t.metrics, { wpm: round(m['words_per_minute']), pauses: m['pauses'] ?? 0, secs: round(m['speaking_time_s']) }) }}</p>
            <details class="text-sm"><summary class="cursor-pointer font-semibold">{{ t.transcript }}</summary><p class="mt-1 whitespace-pre-line text-muted-foreground" [attr.lang]="s.language">{{ s.response }}</p></details>
          }
          <ul class="space-y-1 text-sm">
            @for (c of s.rubric; track c.key) {
              <li class="flex flex-wrap gap-x-2"><b>{{ c.nameEs }}</b> <span class="font-mono">{{ c.score ?? '—' }}/5</span>
                @if (c.commentEs) { <span class="w-full type-meta text-muted-foreground">{{ c.commentEs }}</span> }
              </li>
            }
          </ul>
        </article>
      </ng-template>
    </aula-card-page>
  `,
})
export default class AssessmentPage {
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(AssessmentFacade);
  private readonly session = inject(SessionService);
  protected readonly languages = LANGUAGES;
  protected readonly levels = CEFR_LEVELS;
  protected readonly staff = computed(() => this.session.hasRole('TEACHER') || this.session.hasRole('ADMIN'));
  protected readonly language = signal('');
  protected readonly level = signal('');
  protected readonly text = signal('');
  protected readonly words = computed(() => wordCount(this.text()));
  protected readonly issue = computed(() => {
    const task = this.facade.selected();
    return task ? lengthIssue(this.text(), task) : 'short';
  });
  // [2026-11-26]: + texto, preguntas (formato de texto) y minutos de la sección para Reading/Listening
  protected readonly draft = signal({ title: '', prompt: '', language: 'en', level: 'A2', skill: 'writing' as Skill, minWords: 60, maxWords: 120, minSeconds: 30, maxSeconds: 120, timeMinutes: 20, passage: '', questionsText: '' });
  protected readonly skills: readonly TaskSkill[] = ['writing', 'speaking'];
  protected readonly createSkills = SKILLS; // [2026-11-26]: el docente crea consignas de las 4 destrezas
  protected readonly questions = computed(() => parseQuestions(this.draft().questionsText)); // `computed` (signals): preguntas válidas en vivo
  protected readonly recording = signal<Recording | null>(null); // [Fase 3]: última grabación lista para enviar
  // [canSubmit]: escritura → longitud válida · oral → hay grabación
  protected readonly canSubmit = computed(() => (this.facade.selected()?.skill === 'speaking' ? this.recording() !== null : this.issue() === null));
  protected readonly round = (n: number | undefined) => Math.round(n ?? 0); // `Math.round` (ES): cifras enteras en las métricas
  // [Edición docente]: notas y motivo por resultado (id → valores) hasta pulsar «Validar»
  private readonly edits = new Map<string, { scores: Record<string, number>; note: string }>();
  protected readonly count = wordCount;
  protected readonly bar = eadPercent;

  constructor() {
    void this.session.load(); // Idempotente: asegura el rol para la sección docente
    this.facade.load({});
    void this.facade.loadQueue().catch(() => null); // Estudiante: NestJS responde 403 → la sección docente ni se muestra
  }

  protected setLanguage(v: string): void {
    this.language.set(v);
    void this.facade.filterTasks({ language: v, level: this.level() });
  }

  protected setLevel(v: string): void {
    this.level.set(v);
    void this.facade.filterTasks({ language: this.language(), level: v });
  }

  protected open(task: AssessmentTask): void {
    this.facade.selected.set(task);
    this.text.set('');
    this.recording.set(null);
  }

  // [setSkill · Fase 3]: cambia de pestaña y recarga las tareas de esa destreza
  protected setSkill(k: TaskSkill): void {
    this.facade.skill.set(k);
    this.close();
    void this.facade.filterTasks({ language: this.language(), level: this.level() });
  }

  protected close(): void {
    this.facade.selected.set(null);
  }

  protected async submit(): Promise<void> {
    const rec = this.recording();
    const answer = this.facade.selected()?.skill === 'speaking' ? rec?.blob : this.text();
    if (answer && (await this.facade.submit(answer))) this.close();
  }

  // [patch]: un campo del formulario «Nueva tarea» | `keyof` (TS): solo claves del borrador
  protected patch(key: keyof ReturnType<typeof this.draft>, value: string | number): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected async createTask(): Promise<void> {
    const { questionsText: _q, ...d } = this.draft(); // `...rest` (ES2018): el texto de preguntas no viaja; van ya convertidas
    const closed = d.skill === 'reading' || d.skill === 'listening';
    if (await this.facade.createTask({ ...d, passage: closed ? d.passage : '', questions: closed ? this.questions() : [] })) this.draft.update((x) => ({ ...x, title: '', prompt: '', passage: '', questionsText: '' }));
  }

  protected setScore(id: string, key: string, value: string): void {
    const e = this.edits.get(id) ?? { scores: {}, note: '' };
    if (value !== '') e.scores[key] = Number(value);
    this.edits.set(id, e);
  }

  protected setNote(id: string, note: string): void {
    this.edits.set(id, { ...(this.edits.get(id) ?? { scores: {} }), note });
  }

  // [validate]: envía solo lo tocado; NestJS exige nota en todos los criterios y motivo si algo cambió
  protected async validate(s: SkillScore): Promise<void> {
    const e = this.edits.get(s.id) ?? { scores: {}, note: '' };
    if (await this.facade.validate(s.id, e.scores, e.note)) this.edits.delete(s.id);
  }
}
