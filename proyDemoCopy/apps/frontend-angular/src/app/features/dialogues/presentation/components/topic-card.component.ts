import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TintCardComponent } from '@shared/ui/molecules/tint-card/tint-card.component'; // [2026-11-18]: tarjeta de catálogo común (cabecera teñida · cuerpo · pie)
// [TopicCardComponent · Presentacional · Sprint 9.11 · RF-121]: tema de conversación (presentarse, hobbies, familia, comida, viajes, cultura…) con niveles recomendados y «Conversar» | [Patrón]: Presentational Component | [Principio]: SRP + DRY (estilo `surface` de las tarjetas del portal) | [Paradigma]: Declarativo
// [UX]: toda la tarjeta es el enlace (área táctil grande) · [A11y]: un solo enlace con el nombre del tema

@Component({
  selector: 'aula-topic-card',
  imports: [TintCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' }, // [2026-11-26]: llena la celda de la rejilla (auto-rows-fr) → todas las tarjetas con la misma altura
  template: `
    <!-- [2026-11-18 · Tarjeta común]: <aula-tint-card> = mismo diseño que la tarjeta de Exámenes «Final de curso» (cabecera teñida del nivel, chips, título, «EN Inglés»; cuerpo con insignias y datos con icono; pie con botón primario) -->
    <aula-tint-card [title]="title()" [emoji]="emoji()" [chips]="levels()" [level]="query()['level'] ?? levels()[0]" [language]="query()['lang'] ?? ''" [link]="['/dialogos/conversar', id()]" [query]="query()" [action]="action()">
      @if (objectives().length) {
        <ul class="list-inside list-disc text-sm text-muted-foreground">
          @for (o of objectives().slice(0, 2); track o) {
            <li>{{ o }}</li>
          }
        </ul>
      }
    </aula-tint-card>
  `,
})
export class TopicCardComponent {
  readonly id = input.required<string>();
  readonly title = input.required<string>();
  readonly emoji = input('💬');
  readonly levels = input<readonly string[]>([]);
  readonly objectives = input<readonly string[]>([]);
  readonly action = input('Conversar');
  readonly query = input<Record<string, string>>({}); // ?lang=&level= elegidos en el selector
}
