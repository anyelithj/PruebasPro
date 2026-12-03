import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, model, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
// [PaginationComponent · Molécula · 2026-11-22]: paginador del diseño 16.1 — «Mostrando 1–10 de 42» · Anterior · números con elipsis · Siguiente
// MISMOS botones numéricos que el <Pagination> de Next.js (`btn btn-primary` activo / `btn btn-outline`) → color y forma idénticos en los dos frontends
// [Patrón]: Atomic Design (molécula) + Two-way binding (`model()` de Angular signals) | [Principio]: DRY + SRP (solo navega; la página recorta con `pageSlice`) | [Paradigma]: Declarativo + Funcional
// [A11y]: <nav aria-label>, aria-current="page", botones deshabilitados con `disabled` nativo

// [pageWindow]: números visibles (0 = elipsis) — misma regla que apps/frontend-next/src/components/shared/Pagination.tsx | Función pura (testeada)
export function pageWindow(page: number, pages: number): number[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1); // `Array.from({ length }, fn)` (ES2015)
  const mid = [page - 1, page, page + 1].filter((p) => p > 1 && p < pages);
  return [1, ...(mid[0] > 2 ? [0] : []), ...mid, ...(mid[mid.length - 1] < pages - 1 ? [0] : []), pages];
}

// [pageSlice]: filas de la página pedida | `slice` (ES5) no muta | Función pura
export const pageSlice = <T>(rows: readonly T[], page: number, size: number): T[] => rows.slice((page - 1) * size, page * size);

// [2026-11-25 · pedido del usuario «la misma paginación de las tablas de Gestión en las secciones con tarjetas»]: diseño de Next.js <Pagination> →
//   izquierda «Mostrar [12 ▾] de N {noun}» (`sizes` + `size` bidireccional) · derecha Anterior · números · Siguiente | `always`: visible aunque quepa en una página
@Component({
  selector: 'aula-pagination',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let tx = i18n.t().common.pagination;
    @if (pages() > 1 || (sizes().length && (always() || total() > sizes()[0]))) {
      <nav class="flex flex-col items-center justify-between gap-3 pt-4 sm:flex-row" [attr.aria-label]="tx.label">
        @if (sizes().length) {
          <label class="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
            {{ tx.show }}
            <select class="control h-9 w-auto py-0 pr-8" [value]="size()" (change)="size.set(+$any($event.target).value); page.set(1)" [attr.aria-label]="tx.perPage">
              @for (n of sizes(); track n) {
                <option [value]="n" [selected]="n === size()">{{ n }}</option>
              }
            </select>
            <span>{{ i18n.fmt(tx.of, { total: total(), noun: noun() }) }}</span>
          </label>
        } @else {
          <p class="text-sm font-medium text-muted-foreground">{{ i18n.fmt(tx.showing, { from: from(), to: to(), total: total() }) }}</p>
        }
        <!-- [2026-11-26 · pedido del usuario]: con \`always\` también se ve «Anterior · 1 · Siguiente» aunque haya una sola página (botones deshabilitados) -->
        @if (pages() > 1 || always()) {
        <div class="flex flex-wrap items-center justify-center gap-1.5">
          <button type="button" class="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50" [disabled]="page() <= 1" (click)="page.set(page() - 1)">
            <aula-icon name="chevron-left" /> {{ tx.prev }}
          </button>
          @for (p of window(); track $index) {
            @if (p === 0) {
              <span aria-hidden="true" class="px-1 text-xs text-muted-foreground">…</span>
            } @else {
              <button type="button" class="btn btn-sm min-w-9" [class.btn-primary]="p === page()" [class.btn-outline]="p !== page()" [attr.aria-current]="p === page() ? 'page' : null" [attr.aria-label]="i18n.fmt(tx.page, { n: p })" (click)="page.set(p)">{{ p }}</button>
            }
          }
          <button type="button" class="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50" [disabled]="page() >= pages()" (click)="page.set(page() + 1)">
            {{ tx.next }} <aula-icon name="chevron-right" />
          </button>
        </div>
        }
      </nav>
    }
  `,
})
export class PaginationComponent {
  protected readonly i18n = inject(I18nService);
  readonly page = model(1); // `model()` (Angular 17.2+): [(page)] bidireccional con la página
  readonly total = input.required<number>();
  readonly size = model(10); // [2026-11-25]: `model` → el selector «Mostrar [n ▾]» cambia el tamaño en la página que la usa
  readonly sizes = input<readonly number[]>([]); // [] = sin selector (lista corta, p. ej. FAQ)
  readonly noun = input(''); // «cursos registrados», «actividades registradas»…
  readonly always = input(false);
  // `computed` (signals): se recalculan solo cuando cambian total, tamaño o página
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));
  protected readonly window = computed(() => pageWindow(this.page(), this.pages()));
  protected readonly from = computed(() => (this.page() - 1) * this.size() + 1);
  protected readonly to = computed(() => Math.min(this.page() * this.size(), this.total()));
}

// [CARD_SIZES · 2026-11-25]: tarjetas por página en los catálogos (= Next.js page-size.ts) | 12 = 4 filas de 3
export const CARD_SIZES = [12, 24, 48] as const;

// [cardPager · 2026-11-25]: estado de paginación de un catálogo de tarjetas → página (vuelve a 1 al cambiar la lista: `linkedSignal`), tamaño y filas visibles
// [Patrón]: Composable / Factory de signals (equivalente a un custom hook) | [Principio]: DRY (Práctica, Juegos, Canciones, Diálogos, Lectura, Certificados) | [Paradigma]: Reactivo
export function cardPager<T>(source: () => readonly T[]) {
  const size = signal<number>(CARD_SIZES[0]);
  const page = linkedSignal({ source, computation: () => 1 }); // `linkedSignal` (Angular 19+): filtros nuevos → página 1
  const rows = computed(() => pageSlice(source(), page(), size()));
  const total = computed(() => source().length);
  return { page, size, rows, total, sizes: CARD_SIZES };
}
