import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { gridSide, type VocabItem } from '../../domain/models/games';
import { IpaTextElement } from '@features/vocabulary/presentation/components/ipa-text.element'; // [2026-10-28]: IPA (+ traducción) calculada con la caché compartida de la ruta
// [BingoBoardComponent · Presentacional · Sprint 8.8]: tablero de palabras — escuchar la palabra y localizarla | [Patrón]: Presentational Component | [Principio]: SRP (qué palabra suena y si acertó lo decide la página) | [Paradigma]: Declarativo
// [A11y]: casillas = <button> con la palabra; marcadas con ✓ en texto y `aria-pressed` · tablero cuadrado n×n (2026-11-27)

@Component({
  selector: 'aula-bingo-board',
  imports: [IpaTextElement],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' }, // Elemento anfitrión en bloque → respeta márgenes y space-y del contenedor
  template: `
    <!-- [2026-11-27 · cuadrado y casillas pequeñas]: n columnas = √casillas (\`grid-template-columns\` en línea) · \`w-fit mx-auto\` (Tailwind): el tablero no ocupa todo el ancho -->
    <div
      class="mx-auto grid w-fit max-w-full gap-2"
      [style.grid-template-columns]="'repeat(' + side() + ', minmax(0, 7.5rem))'"
      role="group"
      [attr.aria-label]="label()"
    >
      @for (it of items(); track $index) {
        @let done = marked().includes($index);
        <button
          type="button"
          class="flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-xl border-2 p-1.5 text-center text-xs font-bold leading-tight break-words transition-colors sm:text-sm"
          [class]="
            done
              ? 'border-transparent bg-tone-brand-soft text-tone-brand'
              : 'border-border bg-card hover:border-primary'
          "
          [attr.aria-pressed]="done"
          [disabled]="done || disabled()"
          [attr.lang]="language()"
          (click)="pick.emit($index)"
        >
          @if (done) {
            <span aria-hidden="true">✓ </span>
          }
          <!-- [2026-11-27]: imagen o emoji de la palabra (como en Parejas) · decorativos: la palabra va en texto -->
          @if (it.image) {
            <img [src]="it.image" alt="" class="size-8 object-contain sm:size-10" referrerpolicy="no-referrer" />
          } @else if (it.emoji) {
            <span aria-hidden="true" class="text-2xl leading-none sm:text-3xl">{{ it.emoji }}</span>
          }
          {{ it.term }}
          <!-- [2026-10-28]: IPA + traducción (la guardada o la calculada) · sin botón de sonido: el juego «canta» la palabra y un <button> no puede contener otro -->
          <span class="mt-0.5 block text-[0.65rem] font-normal sm:text-xs">
            <aula-ipa-text-element [text]="it.term" [language]="language()" ipaOnly="true" [withTranslation]="it.translation ? 'false' : 'true'" />
            @if (it.translation) {
              <span class="block text-muted-foreground" lang="es">{{ it.translation }}</span>
            }
          </span>
        </button>
      }
    </div>
  `,
})
export class BingoBoardComponent {
  readonly items = input.required<VocabItem[]>();
  readonly marked = input<number[]>([]);
  readonly disabled = input(false);
  readonly language = input('en');
  readonly label = input('Tablero');
  readonly pick = output<number>();
  protected readonly side = computed(() => gridSide(this.items().length)); // `computed` (signals): columnas del cuadrado
}
