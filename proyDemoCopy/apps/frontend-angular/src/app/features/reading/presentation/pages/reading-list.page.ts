import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { cardPager, PaginationComponent } from '@shared/ui/molecules/pagination/pagination.component'; // [2026-11-25]: paginador común
import { RouterLink } from '@angular/router';
import { CEFR_LEVELS, READING_GENRES } from '@aula/shared-schemas';
import { I18nService } from '@core/i18n/i18n.service';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { LevelTintDirective } from '@shared/ui/atoms/level-tint/level-tint.directive';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { ActivitySectionsComponent } from '@shared/ui/molecules/pill-nav/pill-nav.component';
import { FilterPanelComponent } from '@shared/ui/molecules/filter-panel/filter-panel.component'; // [2026-11-11]: panel común
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { ReadingViewsComponent } from '../components/reading-views.component'; // [2026-11-16]: pills Lecturas · Dictado · Libros clásicos
import { ReadingFacade } from '../../application/reading.facade';
import { readingMinutes } from '../../domain/models/reading';
// [2026-11-17]: sin tarjetas de libros abajo (están en /lectura/libros, pill «Libros clásicos»)
// [ReadingListPage · Presentación · Lectura · 2026-10-25]: /lectura — lecturas publicadas filtrables por idioma, nivel y género, con las pills de secciones de Actividades
// [Patrón]: Container (smart) + Facade | [Principio]: SRP + DRY (mismas pills, tarjeta y filtros que Diálogos) | [Paradigma]: Declarativo + Reactivo (effect recarga al cambiar un filtro)
// [A11y]: <label> visible en cada filtro · lista semántica (<ul>/<article>/<h2>) · estados con role="alert"/«status» · [Responsive]: rejilla 1 → 2 → 3 columnas

@Component({
  selector: 'aula-reading-list-page',
  imports: [PaginationComponent, RouterLink, ReadingViewsComponent, CardPageTemplate, SpinnerComponent, IconComponent, LevelTintDirective, ActivitySectionsComponent, FilterPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let tx = i18n.t().reading;
    <aula-card-page [heading]="i18n.t().common.activitySections.title" [subtitle]="tx.title + ' · ' + tx.subtitle" [bare]="true">
      <aula-activity-sections pageNav />
      <!-- [2026-11-11]: MISMO panel de filtros que Gestión → Actividades (Buscar · Nivel · Género · Filtrar · Limpiar + idiomas) · sin «Todos» en idioma: la lectura siempre es de un idioma -->
      <aula-filter-panel [(search)]="search" [(level)]="level" [(language)]="language" [languageAll]="false" (cleared)="genre.set('')">
        <label class="filter-field">
          {{ tx.genre }}
          <select class="control" [value]="genre()" (change)="genre.set($any($event.target).value)">
            <option value="">{{ tx.anyGenre }}</option>
            @for (g of genres; track g) {
              <option [value]="g" [selected]="g === genre()">{{ tx.genres[g] }}</option>
            }
          </select>
        </label>
      </aula-filter-panel>
      <!-- [2026-11-16]: pills Lecturas · Dictado · Libros clásicos DEBAJO del panel de filtros, una al lado de la otra -->
      <aula-reading-views class="mb-4 block" />

      @switch (reading.list.status()) {
        @case ('loading') {
          <aula-spinner [label]="i18n.t().common.loading" />
        }
        @case ('error') {
          <p role="alert" class="text-tone-danger">{{ reading.list.error() }}</p>
        }
        @case ('empty') {
          <p role="status" class="rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground">{{ tx.empty }}</p>
        }
        @case ('success') {
          @if (!shown().length) {
            <p role="status" class="rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground">{{ tx.empty }}</p>
          }
          <ul class="grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            @for (r of cards.rows(); track r.id) {
              <li>
                <!-- [Tarjeta teñida · 2026-11-18]: MISMO diseño que Exámenes, Cursos y Recursos (tint-card) → cabecera con el color del nivel, icono y título -->
                <article class="tint-card" aulaLevelCard [aulaLevel]="r.level">
                  <!-- [Diseño 38 · 2026-11-22]: portada (icono grande + chips encima) · nivel, idioma y título en el cuerpo · botón a todo el ancho -->
                  <div class="tint-card-head">
                    <p class="tint-card-chips"><span class="tint-chip">{{ tx.genres[r.genre] }}</span><span class="tint-chip font-mono">{{ r.language.toUpperCase() }}</span></p>
                    <span class="tint-card-icon" aria-hidden="true"><aula-icon name="book-open" [size]="32" /></span>
                  </div>
                  <div class="tint-card-body">
                    <p class="flex flex-wrap items-center justify-between gap-2">
                      <span class="tint-card-level">{{ r.level }}</span>
                      <span class="type-meta text-muted-foreground">{{ i18n.languageName(r.language) }}</span>
                    </p>
                    <h2 class="title-card line-clamp-2">
                      <a class="hover:underline" [routerLink]="['/lectura', r.id]" [attr.lang]="r.language">{{ r.title }}</a>
                    </h2>
                    <p class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span><aula-icon name="file-text" /> {{ i18n.fmt(tx.sentences, { n: r.sentenceCount }) }}</span>
                      <span><aula-icon name="clock" /> {{ i18n.fmt(tx.minutes, { n: minutes(r.wordCount) }) }}</span>
                    </p>
                    @if (r.summary) {
                      <p lang="es" class="line-clamp-3 text-muted-foreground">{{ r.summary }}</p>
                    }
                  </div>
                  <!-- [2026-11-18 · Estructura común]: igual que la tarjeta de Exámenes → chips (tipo · nivel), título, «EN Inglés»; cuerpo con insignias y datos con icono; pie con botón primario a la derecha (sin verde) -->
                  <div class="tint-card-foot">
                    <a class="btn btn-primary btn-sm" [routerLink]="['/lectura', r.id]">{{ tx.read }}</a>
                  </div>
                </article>
              </li>
            }
          </ul>
          <!-- [2026-11-25 · pedido del usuario]: MISMA paginación de las tablas de Gestión («Mostrar [12 ▾] de N … · Anterior · Siguiente») -->
          <aula-pagination [page]="cards.page()" (pageChange)="cards.page.set($event)" [size]="cards.size()" (sizeChange)="cards.size.set($event)" [total]="cards.total()" [sizes]="cards.sizes" noun="lecturas registradas" [always]="true" />
        }
      }

    </aula-card-page>
  `,
})
export default class ReadingListPage {
  protected readonly i18n = inject(I18nService);
  protected readonly reading = inject(ReadingFacade);
  protected readonly levels = CEFR_LEVELS;
  protected readonly genres = READING_GENRES;
  protected readonly language = signal<string>('en');
  protected readonly level = signal('');
  protected readonly genre = signal('');
  protected readonly search = signal(''); // [2026-11-11]: por título o resumen (en el navegador)
  protected readonly shown = computed(() => {
    const q = this.search().trim().toLowerCase();
    return (this.reading.list.data() ?? []).filter((r) => !q || `${r.title} ${r.summary ?? ''}`.toLowerCase().includes(q));
  });
  protected readonly minutes = readingMinutes;

  // [2026-11-25]: paginación de las tarjetas (12 por página por defecto) | `cardPager` (molécula pagination)
  protected readonly cards = cardPager(() => this.shown());
  constructor() {
    // `effect` (Angular Signals): cualquier filtro que cambie recarga la lista
    effect(() => void this.reading.loadList({ language: this.language(), level: this.level() || undefined, genre: this.genre() || undefined }));
  }
}
