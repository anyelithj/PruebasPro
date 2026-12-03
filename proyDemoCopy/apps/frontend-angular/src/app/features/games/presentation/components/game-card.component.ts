import { TintCardComponent } from '@shared/ui/molecules/tint-card/tint-card.component'; // [2026-11-18]: tarjeta de catálogo común (cabecera teñida · cuerpo · pie)
import type { IconName } from '@shared/ui/atoms/icon/icon.component';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
// [GameCardComponent · Presentacional · Sprint 8.8]: tarjeta del catálogo — emoji, nombre, habilidad que entrena, descripción y «Jugar» | [Patrón]: Presentational Component | [Principio]: SRP + DRY | [Paradigma]: Declarativo
// [UX]: toda la tarjeta es el enlace (área táctil grande) y se eleva al pasar/enfocar · [A11y]: un solo enlace por tarjeta con nombre del juego; la habilidad en texto

@Component({
  selector: 'aula-game-card',
  imports: [TintCardComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' }, // [2026-11-26]: llena la celda de la rejilla (auto-rows-fr) → todas las tarjetas con la misma altura
  template: `
    <!-- [2026-11-18 · Tarjeta común]: <aula-tint-card> = mismo diseño que la tarjeta de Exámenes «Final de curso» (cabecera teñida del nivel, chips, título, «EN Inglés»; cuerpo con insignias y datos con icono; pie con botón primario) -->
    <aula-tint-card [title]="name()" [icon]="icon()" [chips]="[skill()]" [level]="level()" [language]="language()" [link]="link()" [query]="query()" [action]="playLabel()">
      @if (mic()) {
        <p class="flex flex-wrap items-center gap-1.5"><span class="badge bg-tone-brand-soft text-tone-brand"><aula-icon name="mic" /> {{ micLabel() }}</span></p>
      }
      <p class="line-clamp-3 text-sm text-muted-foreground">{{ description() }}</p>
      <ng-content />
    </aula-tint-card>
  `,
})
export class GameCardComponent {
  readonly link = input.required<string>();
  readonly query = input<Record<string, string | number>>({});
  readonly icon = input.required<IconName>(); // [2026-10-23]: icono SVG (antes emoji)
  readonly name = input.required<string>();
  readonly skill = input('');
  readonly description = input('');
  readonly mic = input(false);
  readonly playLabel = input('Jugar');
  readonly level = input<string | null>(null); // [2026-11-18]: nivel elegido en el hub → color de la cabecera
  readonly language = input(''); // [2026-11-18]: idioma elegido → «EN Inglés»
  readonly micLabel = input('Micrófono');
}
