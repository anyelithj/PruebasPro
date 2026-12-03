import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CdkDrag, CdkDragHandle, CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import type { Language } from '@aula/shared-schemas';
import { DEFAULT_ORDER } from '../../domain/language-order';
import { FlagComponent } from '@shared/ui/atoms/flag/flag.component'; // [2026-11-30]: bandera en vez del nombre del idioma
// [LanguagePickerComponent · Presentacional · Sprint 10.7 · RF-129/RF-131]: elegir qué idiomas ver (casillas) y su orden (CDK DragDrop horizontal o botones ↑ ↓ como alternativa por teclado) | [Patrón]: Presentational Component | [Principio]: SRP + accesibilidad (WCAG 2.5.7: arrastrar nunca es la única forma) | [Paradigma]: Declarativo
// [A11y]: el orden resultante se anuncia por `aria-live` · los botones dicen qué mueven («Subir Inglés»)

@Component({
  selector: 'aula-language-picker',
  imports: [CdkDropList, CdkDrag, CdkDragHandle, FlagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- [Fix 2026-11-25 · «no está alineado con el navbar»]: \`<fieldset>\` (HTML) tiene por defecto \`min-inline-size: min-content\` → la fila sin salto lo ESTIRABA
         más allá del margen de la página · \`min-w-0\` (Tailwind) lo limita al ancho del contenido y la fila se desplaza dentro | chips más compactos (texto xs, botones 6) -->
    <fieldset class="min-w-0 space-y-3">
      <legend class="text-sm font-bold">{{ legend() }}</legend>
      <p class="type-meta text-muted-foreground">{{ hint() }}</p>
      <!-- [2026-11-25 · pedido del usuario «que ocupe el 100 % de su contenedor, sin espacios en blanco, en morado»]: casillas y píldoras con \`flex-1\`
           (se reparten todo el ancho) y el orden en \`bg-primary\` (morado de marca, un solo tono) | si no caben, la fila sigue desplazándose en horizontal -->
      <!-- [2026-11-24 · pedido del usuario]: casillas y orden en UN contenedor, cada grupo en UNA sola fila (se desplaza en horizontal si no cabe: \`overflow-x-auto\` + \`flex-nowrap\`) -->
      <!-- [2026-11-28 · pedido del usuario «combinar las casillas y la lista ordenada en UNA sola que haga lo mismo»]: UNA fila de píldoras →
           elegidas primero, numeradas y en morado (\`--btn-solid\`) con ⋮⋮ (arrastrar) y ↑ ↓ (teclado); las no elegidas después, en blanco · la casilla marca o quita
           [Patrón]: Presentational Component | [Principio]: SRP + WCAG 2.5.7 (arrastrar nunca es la única forma) | \`cdkDragDisabled\` (Angular CDK): solo se ordenan las elegidas -->
      <ol
        cdkDropList
        cdkDropListOrientation="horizontal"
        (cdkDropListDropped)="drop($event)"
        class="flex flex-nowrap gap-2 overflow-x-auto rounded-2xl border border-border bg-card p-3"
        [attr.aria-label]="legend()"
      >
        @for (l of items(); track l; let i = $index) {
          @let on = order().includes(l);
          <li
            cdkDrag
            [cdkDragDisabled]="!on"
            class="flex min-h-9 flex-1 shrink-0 items-center justify-between gap-1 whitespace-nowrap rounded-full border py-0.5 pl-2 pr-0.5 text-xs font-semibold"
            [class]="on ? 'border-(--btn-solid) bg-(--btn-solid) text-white' : 'border-border bg-card text-foreground'"
          >
            <label class="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                class="size-4 accent-white"
                [checked]="on"
                [disabled]="on && order().length === 1"
                (change)="toggled.emit(l)"
              />
              @if (on) {
                <span class="tabular-nums opacity-70">{{ i + 1 }}.</span>
              }
              <!-- [2026-11-30 · pedido del usuario]: bandera en lugar del nombre; el nombre queda como texto alternativo y tooltip -->
              <aula-flag [lang]="l" [name]="names()[l] ?? l" />
            </label>
            @if (on) {
              <span class="flex items-center">
                <span cdkDragHandle class="cursor-grab px-1" aria-hidden="true">⋮⋮</span>
                <button
                  type="button"
                  class="grid size-6 place-items-center rounded-full hover:bg-white/20 disabled:opacity-40"
                  [disabled]="i === 0"
                  [attr.aria-label]="upLabel().replace('{l}', names()[l] ?? l)"
                  (click)="moved.emit({ lang: l, delta: -1 })"
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="grid size-6 place-items-center rounded-full hover:bg-white/20 disabled:opacity-40"
                  [disabled]="i === order().length - 1"
                  [attr.aria-label]="downLabel().replace('{l}', names()[l] ?? l)"
                  (click)="moved.emit({ lang: l, delta: 1 })"
                >
                  ↓
                </button>
              </span>
            }
          </li>
        }
      </ol>
      <p class="sr-only" aria-live="polite">{{ spoken() }}</p>
      <button type="button" class="btn btn-ghost btn-sm" (click)="restored.emit()">↺ {{ restoreLabel() }}</button>
    </fieldset>
  `,
})
export class LanguagePickerComponent {
  protected readonly all = DEFAULT_ORDER;
  readonly order = input.required<Language[]>();
  readonly names = input<Record<string, string>>({});
  readonly legend = input('Idiomas');
  readonly hint = input('');
  readonly upLabel = input('Subir {l}');
  readonly downLabel = input('Bajar {l}');
  readonly restoreLabel = input('Orden por defecto');
  readonly toggled = output<Language>();
  readonly moved = output<{ lang: Language; delta: -1 | 1 }>();
  readonly dropped = output<{ from: number; to: number }>();
  readonly restored = output<void>();

  // [items · 2026-11-28]: elegidas en su orden y, detrás, las demás → los índices de las elegidas coinciden con `order()` | Función pura derivada
  protected items(): Language[] {
    return [...this.order(), ...this.all.filter((l) => !this.order().includes(l))];
  }

  protected drop(e: CdkDragDrop<Language[]>): void {
    const to = Math.min(e.currentIndex, this.order().length - 1); // Soltar sobre una no elegida → queda la última de las elegidas
    if (e.previousIndex !== to) this.dropped.emit({ from: e.previousIndex, to });
  }

  protected spoken(): string {
    return this.order()
      .map((l) => this.names()[l] ?? l)
      .join(', ');
  }
}
