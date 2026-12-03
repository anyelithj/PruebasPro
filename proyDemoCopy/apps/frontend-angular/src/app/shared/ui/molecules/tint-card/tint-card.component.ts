import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import { IconComponent, type IconName } from '@shared/ui/atoms/icon/icon.component';
import { LevelTintDirective } from '@shared/ui/atoms/level-tint/level-tint.directive';
// [TintCardComponent · Molécula · 2026-11-18]: tarjeta de catálogo ÚNICA de Actividades = la de Exámenes «Final de curso» (Next.js /quiz)
//   [2026-11-22 · Diseño 38]: PORTADA teñida del nivel (icono/emoji/imagen grande + chips encima) · CUERPO (nivel, idioma, título y lo proyectado) · PIE con botón primario a todo el ancho
// `input()` (Angular 17+): entradas como signals · `<ng-content>` (Angular): el cuerpo y acciones extra los pone quien la usa (Composición)
// [Patrón]: Presentational Component + Composition (content projection) | [Principio]: DRY + SRP (juegos, diálogos, canciones y colecciones comparten la misma pieza) | [Paradigma]: Declarativo
// [A11y]: <article> con <h3>; el botón del pie lleva «Acción: título» como nombre accesible; el icono es decorativo (aria-hidden); el nivel va en texto (chip), no solo en el color

@Component({
  selector: 'aula-tint-card',
  imports: [RouterLink, IconComponent, LevelTintDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  template: `
    <article class="tint-card" aulaLevelCard [aulaLevel]="level()">
      <!-- [Diseño 38 · 2026-11-22]: PORTADA teñida del nivel con el icono, emoji o imagen grande y los chips encima (tipo · idioma) -->
      <div class="tint-card-head">
        @if (image()) {
          <img class="tint-card-img" [src]="image()" alt="" loading="lazy" />
        }
        <p class="tint-card-chips">
          <span class="flex flex-wrap gap-1">
            @for (c of chips(); track $index) {
              @if (c) {
                <span class="tint-chip">{{ c }}</span>
              }
            }
          </span>
          @if (language()) {
            <span class="tint-chip font-mono">{{ language().toUpperCase() }}</span>
          }
        </p>
        @if (!image()) {
          <span class="tint-card-icon" aria-hidden="true">
            @if (icon(); as name) {
              <aula-icon [name]="name" [size]="32" />
            } @else {
              {{ emoji() }}
            }
          </span>
        }
      </div>
      <!-- [Cuerpo]: nivel + idioma, título y lo proyectado (descripción, insignias y datos) -->
      <div class="tint-card-body">
        <p class="flex flex-wrap items-center justify-between gap-2">
          @if (level()) {
            <span class="tint-card-level">{{ level() }}</span>
          }
          @if (language()) {
            <span class="type-meta text-muted-foreground">{{ i18n.languageName(language()) }}</span>
          }
        </p>
        <h3 class="title-card line-clamp-2">{{ title() }}</h3>
        <ng-content />
      </div>
      <!-- [Pie]: acciones extra y el botón primario a todo el ancho -->
      <div class="tint-card-foot">
        <ng-content select="[cardFoot]" />
        @if (link()) {
          <a class="btn btn-primary btn-sm" [routerLink]="link()" [queryParams]="query()" [attr.aria-label]="action() + ': ' + title()">{{ action() }}</a>
        }
      </div>
    </article>
  `,
})
export class TintCardComponent {
  protected readonly i18n = inject(I18nService); // `inject()` (Angular): DI sin constructor
  readonly title = input.required<string>();
  readonly level = input<string | null | undefined>(null); // A1–C2 → color de la cabecera
  readonly icon = input<IconName | null>(null); // Icono SVG del tipo…
  readonly emoji = input(''); // …o emoji si no hay icono
  readonly image = input<string | null | undefined>(null); // [2026-11-22 · Diseño 38]: portada con imagen (p. ej. carátula) en lugar del icono
  readonly chips = input<readonly (string | null | undefined)[]>([]); // Tipo, habilidad, género… (los vacíos se omiten)
  readonly language = input(''); // Código ISO (en, de…) → «DE Alemán»
  readonly link = input<string | readonly unknown[] | null>(null); // Destino del botón del pie
  readonly query = input<Record<string, string | number> | null>(null);
  readonly action = input(''); // Texto del botón («Jugar», «Conversar», «Escuchar»…)
}
