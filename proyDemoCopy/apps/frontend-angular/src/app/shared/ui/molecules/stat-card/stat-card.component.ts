import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent, type IconName } from '@shared/ui/atoms/icon/icon.component';
// [StatCardComponent · Molécula · 2026-11-25 · pedido del usuario «que tenga el diseño de ESTUDIANTES · DOCENTES… con sus iconos y los colores de Gestión»]:
//   espejo EXACTO de <StatCard> de Next.js (components/portal/StatCard.tsx): etiqueta en mayúsculas, cifra grande, icono en cuadro tintado a la derecha
// `input()` / `input.required()` (Angular 17+): entradas como signals | [Patrón]: Atomic Design (molecule) + Lookup Table (tono → clases) | [Principio]: DRY (un solo KPI en los dos shells)
// [A11y]: el icono es decorativo (`aria-hidden`); la etiqueta describe el dato | `tabular-nums`: cifras de ancho fijo

export type StatTone = 'brand' | 'info' | 'success' | 'warning' | 'danger';
// `Record<K, V>` (TypeScript): mapa exhaustivo → mismos tokens `--tone-*` que Next.js (cada tema los recalcula, sin colores fijos)
const TONE: Record<StatTone, string> = {
  brand: 'bg-tone-brand-soft text-tone-brand',
  info: 'bg-tone-info-soft text-tone-info',
  success: 'bg-tone-success-soft text-tone-success',
  warning: 'bg-tone-warning-soft text-tone-warning',
  danger: 'bg-tone-danger-soft text-tone-danger',
};

@Component({
  selector: 'aula-stat-card',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="surface flex h-full flex-col justify-between gap-3 p-5 transition-shadow hover:shadow-md">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ label() }}</div>
          <div class="mt-0.5 text-[1.75rem] font-bold leading-tight tabular-nums tracking-tight">{{ value() }}</div>
        </div>
        <div class="grid size-10 shrink-0 place-items-center rounded-xl" [class]="tones[tone()]" aria-hidden="true">
          <aula-icon [name]="icon()" [size]="20" />
        </div>
      </div>
      <ng-content />
    </div>
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input.required<IconName>();
  readonly tone = input<StatTone>('brand');
  protected readonly tones = TONE;
}
