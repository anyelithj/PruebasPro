import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TintCardComponent } from '@shared/ui/molecules/tint-card/tint-card.component'; // [2026-11-18]: tarjeta de catálogo común (cabecera teñida · cuerpo · pie)
// [CollectionCardComponent · Presentacional · Sprint 9.8 · RF-115]: tarjeta de colección — emoji, nombre, idioma, nivel (en texto y color del nivel MCER) y número de canciones | [Patrón]: Presentational Component | [Principio]: SRP + DRY (mismo estilo `surface` que las tarjetas de juegos) | [Paradigma]: Declarativo
// [UX]: toda la tarjeta es el enlace y se eleva al pasar/enfocar · [A11y]: el nivel nunca solo por color

@Component({
  selector: 'aula-collection-card',
  imports: [TintCardComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <!-- [2026-11-18 · Tarjeta común]: <aula-tint-card> = mismo diseño que la tarjeta de Exámenes «Final de curso» (cabecera teñida del nivel, chips, título, «EN Inglés»; cuerpo con insignias y datos con icono; pie con botón primario) -->
    <aula-tint-card [title]="title()" [emoji]="emoji()" [chips]="[theme()]" [level]="level()" [language]="language()" [link]="['/musica/coleccion', id()]" [action]="actionLabel()">
      @if (description()) {
        <p class="line-clamp-2 text-sm text-muted-foreground">{{ description() }}</p>
      }
      <p class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span><aula-icon name="music" /> {{ countLabel() }}</span></p>
    </aula-tint-card>
  `,
})
export class CollectionCardComponent {
  readonly id = input.required<string>();
  readonly title = input.required<string>();
  readonly emoji = input('🎵');
  readonly language = input.required<string>(); // [2026-11-18]: código ISO → «EN Inglés»
  readonly level = input<string | null>(null);
  readonly theme = input<string | null>(null);
  readonly description = input('');
  readonly countLabel = input('');
  readonly actionLabel = input('Abrir'); // [2026-11-18]: botón del pie
}
