import { ActivitySectionsComponent } from '@shared/ui/molecules/pill-nav/pill-nav.component'; // [2026-10-23]: pills de secciones de Actividades
import { cardPager, PaginationComponent } from '@shared/ui/molecules/pagination/pagination.component'; // [2026-11-25]: paginador común
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CEFR_LEVELS } from '@aula/shared-schemas';
import { FilterPanelComponent } from '@shared/ui/molecules/filter-panel/filter-panel.component'; // [2026-11-11]: panel común
import { I18nService } from '@core/i18n/i18n.service';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { SONG_GENRES } from '../../domain/models/music';
import { MusicFacade } from '../../application/music.facade';
import type { Song } from '../../domain/models/music';
import { SongCardComponent } from '../components/song-card.component';
// [MusicHubPage · Presentación · Sprint 9.8 · RF-115]: /musica — colecciones y canciones publicadas por idioma (siete) y nivel; el docente crea colecciones y ve sus canciones; el ADMIN revisa las pendientes | [Patrón]: Container (smart) + Facade | [Principio]: SRP + mínimo privilegio (la UI oculta; NestJS vuelve a comprobar el rol) | [Paradigma]: Declarativo + Reactivo
// [Responsive]: grilla 1 → 2 → 3 columnas · filtros en una fila desde sm

@Component({
  selector: 'aula-music-hub-page',
  imports: [PaginationComponent, IconComponent, ActivitySectionsComponent, FilterPanelComponent,
    CardPageTemplate,
    SongCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let tx = i18n.t().music;
    <!-- [2026-10-23 · 4.º pase]: mismo encabezado que Recursos → título «Actividades», la sección en el subtítulo y en la pill activa; sin caja (bare) -->
    <aula-card-page [heading]="i18n.t().common.activitySections.title" [subtitle]="tx.title + ' · ' + tx.subtitle" [bare]="true">
      <aula-activity-sections pageNav />
      <!-- [2026-11-11]: MISMO panel de filtros que Gestión → Actividades (Buscar · Nivel · Filtrar · Limpiar + idiomas) · idioma y nivel recargan al instante -->
      <aula-filter-panel [(search)]="search" [(level)]="level" [(language)]="language" (cleared)="genre.set('')">
        <!-- [Género · 2026-11-26 · pedido del usuario «filtrar canciones por el género de música»]: mismo patrón que el filtro de género de Lectura -->
        <label class="filter-field">
          {{ tx.genreFilter }}
          <select class="control" [value]="genre()" (change)="genre.set($any($event.target).value)">
            <option value="">{{ i18n.t().common.filters.all }}</option>
            @for (g of genres; track g) {
              <option [value]="g" [selected]="g === genre()">{{ tx.genres[g] }}</option>
            }
          </select>
        </label>
      </aula-filter-panel>

      <!-- [2026-11-25 · pedido del usuario]: se ELIMINÓ el bloque «Colecciones» de esta vista (estudiante); las colecciones siguen en Gestión → Actividades -->

      <section class="mb-8" aria-labelledby="music-songs">
        <h2 id="music-songs" class="title-section mb-3">
          <aula-icon name="music" /> {{ i18n.t().music.title }}
        </h2>
        @if (music.songs.status() === 'success') {
          <!-- [2026-11-06]: tarjetas de ancho mínimo 300 px (igual que Cursos) en vez de 3 columnas fijas -->
          <ul class="grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            @for (s of cards.rows(); track s.id) {
              <li>
                <aula-song-card
                  [title]="s.title"
                  [artist]="s.artist"
                  [language]="s.language"
                  [level]="s.level"
                  [licenseLabel]="license(s)"
                  [link]="['/musica/cancion', s.id]"
                  [songId]="s.id"
                  [karaokeLabel]="i18n.t().music.player.modeKaraoke"
                  [actionLabel]="tx.listen"
                />
              </li>
            }
          </ul>
          <!-- [2026-11-25 · pedido del usuario]: MISMA paginación de las tablas de Gestión («Mostrar [12 ▾] de N … · Anterior · Siguiente») -->
          <aula-pagination [page]="cards.page()" (pageChange)="cards.page.set($event)" [size]="cards.size()" (sizeChange)="cards.size.set($event)" [total]="cards.total()" [sizes]="cards.sizes" noun="canciones registradas" [always]="true" />
        } @else if (music.songs.status() === 'empty') {
          <p
            class="rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground"
          >
            {{ tx.noSongs }}
          </p>
        } @else if (music.songs.status() === 'error') {
          <!-- [2026-11-25]: sin el bloque «Colecciones», el error de carga se avisa aquí (role="alert") -->
          <p role="alert" class="text-tone-danger">{{ music.songs.error() }}</p>
        }
      </section>

      <!-- [2026-10-26]: Actividades = solo escuchar y practicar · subir, editar, revisar y publicar → Gestión → Actividades (tabla) -->
    </aula-card-page>
  `,
})
export default class MusicHubPage {
  protected readonly i18n = inject(I18nService);
  protected readonly music = inject(MusicFacade);
  protected readonly levels = CEFR_LEVELS;
  protected readonly language = signal<string>(''); // '' = todos
  protected readonly level = signal('');
  protected readonly search = signal(''); // [2026-11-11]: por título, artista o tema (en el navegador)
  private readonly match = (text: string) => !this.search().trim() || text.toLowerCase().includes(this.search().trim().toLowerCase());
  protected readonly genre = signal(''); // [2026-11-26]: '' = todos los géneros
  protected readonly genres = SONG_GENRES;
  protected readonly songsShown = computed(() => (this.music.songs.data() ?? []).filter((x) => this.match(`${x.title} ${x.artist ?? ''}`) && (!this.genre() || x.genre === this.genre())));

  // [2026-11-25]: paginación de las tarjetas (12 por página por defecto) | `cardPager` (molécula pagination)
  protected readonly cards = cardPager(() => this.songsShown());
  constructor() {
    // [Filtros]: idioma o nivel nuevos → se recargan las canciones publicadas (2026-11-25: sin colecciones en esta vista)
    effect(() => {
      const f = { language: this.language() || undefined, level: this.level() || undefined };
      void this.music.loadSongs(f);
    });
  }

  protected license(s: Song): string {
    return this.i18n.fmt(this.i18n.t().media.license.shown, {
      type: this.i18n.t().media.license.types[s.license.type],
      holder: s.license.holder,
    });
  }

}
