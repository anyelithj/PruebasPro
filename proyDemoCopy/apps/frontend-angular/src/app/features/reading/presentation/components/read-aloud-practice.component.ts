import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { VoiceRecorderComponent, type Recording } from '@shared/ui/organisms/voice-recorder/voice-recorder.component';
import { dictationScore, diffWords } from '../../domain/models/dictation';
// [ReadAloudPracticeComponent · Presentación · 2026-11-24]: «Trata de leer» — el alumno lee en voz alta la frase actual y recibe feedback de pronunciación
// Graba con <aula-voice-recorder> (MediaRecorder + dictado en vivo de la Web Speech API) → lo que se ENTENDIÓ se compara palabra por palabra con la frase (diffWords, LCS)
// → puntuación 0–100 + palabras que se entendieron bien (verde) y las que hay que practicar (rojo, con la esperada)
// [Patrón]: Presentational + Reutilización (mismo comparador que el Dictado, misma grabadora que juegos y diálogos) | [Principio]: DRY + SRP | [Paradigma]: Reactivo (signals) + Funcional (diff puro)
// [A11y]: resultado en role="status" (aria-live), el significado va en texto («bien», «practica») además del color · ponytail: sin dictado del navegador (Firefox) no hay texto → se avisa

@Component({
  selector: 'aula-read-aloud-practice',
  imports: [VoiceRecorderComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().reading.tryRead;
    <section class="surface space-y-3 p-4" aria-labelledby="try-read-title">
      <header class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="try-read-title" class="title-card flex items-center gap-2"><aula-icon name="mic" /> {{ t.title }}</h2>
        <span class="type-meta text-muted-foreground">{{ t.hint }}</span>
      </header>
      <p class="rounded-lg bg-muted p-3 text-lg font-semibold" [attr.lang]="language()">{{ text() }}</p>
      <aula-voice-recorder [labels]="i18n.t().media.recorder" [maxSeconds]="30" [language]="language()" (recorded)="onRecorded($event)" />
      @if (heard() !== null) {
        <div role="status" class="space-y-2">
          @if (heard()) {
            <p class="flex flex-wrap items-center gap-2">
              <span class="badge" [class]="score() >= 85 ? 'bg-tone-success-soft text-tone-success' : score() >= 60 ? 'bg-tone-warning-soft text-tone-warning' : 'bg-tone-danger-soft text-tone-danger'">{{ score() }} / 100</span>
              <b>{{ score() >= 85 ? t.great : score() >= 60 ? t.good : t.practice }}</b>
            </p>
            <!-- Cada palabra de la frase: entendida (verde) o por practicar (rojo, con la esperada) -->
            <p class="flex flex-wrap gap-1.5" [attr.lang]="language()">
              @for (w of tokens(); track $index) {
                @if (w.kind === 'ok') {
                  <span class="rounded bg-tone-success-soft px-1.5 text-tone-success">{{ w.text }}</span>
                } @else if (w.kind !== 'extra') {
                  <span class="rounded bg-tone-danger-soft px-1.5 text-tone-danger" [title]="t.expected + ': ' + (w.expected ?? w.text)">{{ w.expected ?? w.text }}<span class="sr-only"> ({{ t.toPractice }})</span></span>
                }
              }
            </p>
            <p class="type-meta text-muted-foreground">{{ t.heard }}: «{{ heard() }}»</p>
          } @else {
            <p class="text-sm text-tone-warning">{{ t.noText }}</p>
          }
        </div>
      }
    </section>
  `,
})
export class ReadAloudPracticeComponent {
  protected readonly i18n = inject(I18nService);
  readonly text = input.required<string>(); // Frase que hay que leer (la actual del lector)
  readonly language = input.required<string>();
  protected readonly heard = signal<string | null>(null); // null = aún no grabó · '' = no se entendió nada
  protected readonly tokens = computed(() => diffWords(this.text(), this.heard() ?? ''));
  protected readonly score = computed(() => dictationScore(this.tokens()));

  constructor() {
    // `effect` (Angular): nueva frase → se borra el resultado anterior | `untracked`: escribir la señal no crea dependencia
    effect(() => {
      this.text();
      untracked(() => this.heard.set(null));
    });
  }

  protected onRecorded(r: Recording): void {
    this.heard.set(r.liveText?.trim() ?? '');
  }
}
