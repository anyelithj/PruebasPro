import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TintCardComponent } from '@shared/ui/molecules/tint-card/tint-card.component'; // [2026-11-18]: tarjeta de catálogo común (cabecera teñida · cuerpo · pie)
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { RouterLink } from '@angular/router'; // [2026-11-23]: enlace «Karaoke» (navegación SPA)
// [SongCardComponent · Presentacional · Sprint 9.8 · RF-115/RF-128]: canción con idioma, nivel, estado (si no está publicada) y licencia visible | [Patrón]: Presentational Component | [Principio]: SRP + transparencia de derechos (la licencia siempre se ve) | [Paradigma]: Declarativo

@Component({
  selector: 'aula-song-card',
  imports: [TintCardComponent, IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' }, // [2026-11-26]: llena la celda de la rejilla (auto-rows-fr) → todas las tarjetas con la misma altura
  template: `
    <!-- [2026-11-18 · Tarjeta común]: <aula-tint-card> = mismo diseño que la tarjeta de Exámenes «Final de curso» (cabecera teñida del nivel, chips, título, «EN Inglés»; cuerpo con insignias y datos con icono; pie con botón primario) -->
    <aula-tint-card [title]="title()" icon="music" [level]="level()" [language]="language()" [link]="link()" [action]="actionLabel()">
      @if (artist() || statusLabel()) {
        <p class="flex flex-wrap items-center gap-1.5">
          @if (artist()) {
            <span class="badge bg-tone-brand-soft text-tone-brand"><aula-icon name="mic" /> {{ artist() }}</span>
          }
          @if (statusLabel()) {
            <span class="badge bg-tone-warning-soft text-tone-warning">{{ statusLabel() }}</span>
          }
        </p>
      }
      <p class="text-xs text-muted-foreground">© {{ licenseLabel() }}</p>
      <!-- [Karaoke · 2026-11-23]: opción directa al modo karaoke de la canción (?modo=karaoke) · el botón del pie («Escuchar») no cambia -->
      @if (songId()) {
        <a class="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline" [routerLink]="['/musica/cancion', songId()]" [queryParams]="{ modo: 'karaoke' }" [attr.aria-label]="karaokeLabel() + ': ' + title()">
          {{ karaokeLabel() }}
        </a>
      }
    </aula-tint-card>
  `,
})
export class SongCardComponent {
  readonly title = input.required<string>();
  readonly artist = input('');
  readonly language = input.required<string>(); // [2026-11-18]: código ISO → «EN Inglés» (antes el nombre ya traducido)
  readonly level = input.required<string>();
  readonly statusLabel = input(''); // Vacío = publicada (no se muestra)
  readonly licenseLabel = input.required<string>();
  readonly link = input.required<string | string[]>();
  readonly actionLabel = input('Escuchar');
  readonly songId = input(''); // [2026-11-23]: con id → enlace «Karaoke» en el cuerpo | vacío = sin enlace
  readonly karaokeLabel = input('Karaoke');
}
