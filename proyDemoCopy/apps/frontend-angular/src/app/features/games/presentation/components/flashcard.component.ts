import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { PronunciationButtonComponent } from '@shared/ui/molecules/pronunciation-button/pronunciation-button.component';
import { IpaTextElement } from '@features/vocabulary/presentation/components/ipa-text.element';
import { VoiceRecorderComponent } from '@shared/ui/organisms/voice-recorder/voice-recorder.component'; // [2026-10-28]: IPA (+ traducción) calculada con la caché compartida de la ruta
// [FlashcardComponent · Presentacional · Sprint 8.8]: tarjeta que PIDE RECORDAR antes de mostrar la respuesta (recuperación activa) y luego califica el recuerdo 0–5 para SM-2 | [Patrón]: State Machine (oculta → mostrada → calificada) + Presentational Component | [Principio]: SRP (la repetición espaciada la calcula NestJS) | [Paradigma]: Declarativo + Reactivo
// [A11y]: la respuesta aparece en una región `aria-live`; los botones de calidad dicen el texto («Difícil»), no solo un número · [Movimiento]: giro 3D desactivado con «reducir movimiento»

export const QUALITY_VALUES = [0, 3, 4, 5] as const; // SM-2: 0 = olvido · 3 = con esfuerzo · 4 = bien · 5 = perfecto

// [answerMatches · 2026-11-27 · «¿cómo sé si lo que pienso es verdad?»]: compara lo escrito/dicho con la traducción — sin tildes, mayúsculas, emoji ni artículo inicial;
// la traducción puede traer varias opciones («casa, hogar / vivienda») y basta una | Función pura (testeable) | [Paradigma]: Funcional
const clean = (s: string): string =>
  s
    .normalize('NFD') // `normalize('NFD')` (JS): separa la tilde de la letra
    .replace(/\p{M}/gu, '') // `\p{M}` (regex Unicode): marcas diacríticas
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ') // fuera emoji y signos
    .replace(/^\s*(el|la|los|las|un|una|unos|unas)\s+/u, '') // artículo inicial opcional
    .replace(/\s+/g, ' ')
    .trim();
export function answerMatches(answer: string, expected: string): boolean {
  const a = clean(answer);
  return !!a && expected.split(/[,;/]/).some((opt) => clean(opt) === a);
}

@Component({
  selector: 'aula-flashcard',
  imports: [PronunciationButtonComponent, IpaTextElement, VoiceRecorderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' }, // Elemento anfitrión en bloque → respeta márgenes y space-y del contenedor
  template: `
    <div class="space-y-4">
      <div
        class="flex min-h-48 flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-gradient-soft p-6 text-center"
      >
        <p class="type-meta font-semibold uppercase tracking-wider text-muted-foreground">
          {{ question() }}
        </p>
        <div class="flex items-center gap-2">
          <p class="text-3xl font-extrabold" [attr.lang]="language()">{{ front() }}</p>
          <aula-pronunciation-button [text]="front()" [language]="language()" />
        </div>
        <!-- [IPA · 2026-10-28]: solo la transcripción (la traducción es la respuesta → aparece al mostrarla) -->
        <aula-ipa-text-element class="text-sm" [text]="front()" [language]="language()" ipaOnly="true" withTranslation="false" />
        <div aria-live="polite" class="min-h-12">
          @if (shown()) {
            @if (verdict() !== null) {
              <!-- Resultado en texto + icono (no solo color) -->
              <p class="font-semibold" [class]="verdict() ? 'text-tone-brand' : 'text-tone-danger'">
                {{ verdict() ? '✓ ' + correctLabel() : '✗ ' + wrongLabel() }}
              </p>
            }
            <p
              class="text-xl font-semibold text-primary motion-safe:animate-in motion-safe:fade-in"
              lang="es"
            >
              {{ back() || '—' }}
            </p>
            @if (example()) {
              <p class="mt-1 italic text-muted-foreground" [attr.lang]="language()">
                «{{ example() }}»
              </p>
            }
          } @else {
            <p class="text-muted-foreground">{{ recallHint() }}</p>
          }
        </div>
      </div>
      @if (!shown()) {
        <!-- [2026-11-27]: el alumno ESCRIBE o DICE su respuesta (dictado del navegador en español) y «Comprobar» la corrige; también puede solo mostrarla -->
        <form class="space-y-2" (submit)="$event.preventDefault(); check()">
          <label class="block text-sm font-semibold" for="flash-answer">{{ answerLabel() }}</label>
          <div class="flex flex-wrap items-center gap-2">
            <input
              id="flash-answer"
              type="text"
              lang="es"
              autocomplete="off"
              class="control h-10 min-w-0 flex-1"
              [value]="answer()"
              (input)="answer.set($any($event.target).value)"
            />
            <button type="submit" class="btn btn-primary" [disabled]="!answer().trim()">{{ checkLabel() }}</button>
            <button type="button" class="btn btn-outline" (click)="shown.set(true)">{{ revealLabel() }}</button>
          </div>
          <aula-voice-recorder [labels]="recLabels()" [maxSeconds]="10" language="es" (started)="answer.set('')" (transcript)="answer.set($event)" />
        </form>
      } @else {
        <fieldset class="space-y-2">
          <legend class="text-sm font-semibold">{{ howWellLabel() }}</legend>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
            @for (q of qualities; track q; let i = $index) {
              <button
                type="button"
                class="btn"
                [class]="i === 0 ? 'btn-danger' : i === 3 ? 'btn-primary' : 'btn-outline'"
                [disabled]="busy()"
                (click)="graded.emit(q)"
              >
                {{ qualityLabels()[i] }}
              </button>
            }
          </div>
        </fieldset>
      }
    </div>
  `,
})
export class FlashcardComponent {
  readonly front = input.required<string>(); // Palabra en el idioma que se estudia
  readonly back = input(''); // Traducción
  readonly example = input<string | null>(null);
  readonly language = input('en');
  readonly cardKey = input(''); // Cambia con cada tarjeta → vuelve a ocultar la respuesta
  readonly busy = input(false);
  readonly question = input('¿Qué significa?');
  readonly recallHint = input('Primero intenta recordarla en voz alta.');
  readonly revealLabel = input('Mostrar respuesta');
  readonly howWellLabel = input('¿Qué tan bien la recordaste?');
  readonly qualityLabels = input<readonly string[]>(['No la recordé', 'Difícil', 'Bien', 'Fácil']);
  readonly answerLabel = input('Tu respuesta (escríbela o dila)');
  readonly checkLabel = input('Comprobar');
  readonly correctLabel = input('¡Correcto!');
  readonly wrongLabel = input('No es correcto');
  readonly recLabels = input({ start: 'Grabar', stop: 'Parar', recording: 'Grabando…', ready: 'Grabación lista', denied: 'No pudimos usar el micrófono.' });
  readonly graded = output<number>();
  protected readonly answer = signal('');
  protected readonly verdict = signal<boolean | null>(null); // null = no comprobó (solo mostró la respuesta)

  // [check]: corrige y muestra la respuesta esperada; la calificación SM-2 la sigue eligiendo el alumno
  protected check(): void {
    this.verdict.set(answerMatches(this.answer(), this.back()));
    this.shown.set(true);
  }
  protected readonly qualities = QUALITY_VALUES;
  protected readonly shown = signal(false);

  constructor() {
    effect(() => {
      this.cardKey();
      untracked(() => {
        this.shown.set(false);
        this.answer.set('');
        this.verdict.set(null);
      });
    });
  }
}
