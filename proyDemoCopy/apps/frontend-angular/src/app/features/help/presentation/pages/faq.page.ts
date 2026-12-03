import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { SessionService } from '@core/auth/session.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ButtonComponent } from '@shared/ui/atoms/button/button.component';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { FilterPanelComponent } from '@shared/ui/molecules/filter-panel/filter-panel.component';
import { PaginationComponent, pageSlice } from '@shared/ui/molecules/pagination/pagination.component';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { HelpFacade } from '../../application/help.facade';
import { HELP_ROLES, type HelpRole } from '../../domain/models/help';
import { FaqListComponent } from '../components/faq-list.component';
// [FaqPage · Presentación]: /ayuda/faq y /ayuda/faq/:id — FAQ PÚBLICAS con búsqueda instantánea y filtros (solo lectura · [2026-11-22]: crear/editar/archivar viven en Gestión → Soporte y Guía) | [Patrón]: Container + Máquina de estados | [Principio]: SRP + DIP (fachada) + mínimo privilegio (acciones solo para ADMIN; NestJS vuelve a exigir el rol) | [Paradigma]: Declarativo + Reactivo
// [A11y]: filtros con <label>, conteo de resultados en role="status" (se anuncia al teclear) · [SEO]: un <h1>, contenido de texto indexable · [Responsive]: filtros en columna en móvil

@Component({
  selector: 'aula-faq-page',
  imports: [CardPageTemplate, ButtonComponent, SpinnerComponent, FaqListComponent, FilterPanelComponent, PaginationComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().help;
    <aula-card-page [heading]="t.faqTitle" [subtitle]="t.faqSubtitle">
      <!-- [2026-11-22]: «Nueva pregunta» sale de aquí → se crea en Gestión → Soporte y Guía (/admin/soporte) -->
      @if (session.isAuthenticated()) {
        <a pageActions aulaButton variant="outline" size="sm" href="/ayuda/manual">{{ t.manualTitle }}</a>
      }
      <!-- [Filtros · 2026-11-22]: MISMO panel que el resto del portal (aula-filter-panel) con «Filtrar» y «Limpiar»; los cambios se aplican al pulsar «Filtrar» -->
      <aula-filter-panel [(search)]="draftQuery" [showLevel]="false" [showLanguage]="false" [searchPlaceholder]="t.search" (apply)="apply()" (cleared)="clear()">
        <label class="filter-field">
          {{ t.category }}
          <select class="control" [value]="draftCategory()" (change)="draftCategory.set($any($event.target).value)">
            <option value="">{{ t.all }}</option>
            @for (c of facade.categories(); track c) {
              <option [value]="c" [selected]="c === draftCategory()">{{ c }}</option>
            }
          </select>
        </label>
        <label class="filter-field">
          {{ t.role }}
          <select class="control" [value]="draftRole()" (change)="draftRole.set($any($event.target).value)">
            <option value="">{{ t.all }}</option>
            @for (r of roles; track r) {
              <option [value]="r" [selected]="r === draftRole()">{{ t.roles[r] }}</option>
            }
          </select>
        </label>
      </aula-filter-panel>
      @if (facade.actionError(); as err) {
        <p role="alert" class="mb-3 text-tone-danger">{{ err }}</p>
      }
      @switch (facade.faqs.status()) {
        @case ('loading') {
          <aula-spinner [label]="i18n.t().common.loading" />
        }
        @case ('error') {
          <div role="alert" class="space-y-2 text-sm text-tone-danger">
            <p>{{ facade.faqs.error() }}</p>
            <button aulaButton variant="outline" size="sm" type="button" (click)="facade.loadFaqs()">{{ i18n.t().common.retry }}</button>
          </div>
        }
        @default {
          <p role="status" class="mb-2 type-meta text-muted-foreground">{{ i18n.fmt(t.results, { n: facade.visible().length }) }}</p>
          <aula-faq-list [faqs]="pageRows()" [t]="t" [openId]="id()" [reviewedLabel]="reviewed" />
          <aula-pagination [(page)]="page" [total]="facade.visible().length" [size]="pageSize" />
        }
      }
    </aula-card-page>
  `,
})
export default class FaqPage {
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(HelpFacade);
  protected readonly session = inject(SessionService); // `isAuthenticated()` decide el enlace al manual
  readonly id = input<string>(); // /ayuda/faq/:id (withComponentInputBinding) → esa pregunta se abre
  protected readonly roles = HELP_ROLES.filter((r) => r !== 'ALL');
  // [Borrador de filtros · 2026-11-22]: lo que se escribe no filtra hasta pulsar «Filtrar» (mismo comportamiento que Gestión) | `signal` (Angular)
  protected readonly draftQuery = signal('');
  protected readonly draftCategory = signal('');
  protected readonly draftRole = signal('');
  // [Paginación]: 10 preguntas por página (mismo tamaño que las tablas de Gestión)
  protected readonly pageSize = 10;
  protected readonly page = signal(1);
  protected readonly pageRows = computed(() => pageSlice(this.facade.visible(), this.page(), this.pageSize));
  // `Intl` (ECMA-402) en el idioma activo · arrow → se pasa como input sin perder `this`
  protected readonly reviewed = (iso: string) => this.i18n.fmt(this.i18n.t().help.reviewed, { date: new Date(iso).toLocaleDateString(this.i18n.intl()) });

  constructor() {
    void this.facade.loadFaqs();
  }

  // [apply]: «Filtrar» copia el borrador a la fachada y vuelve a la página 1 | `find` (ES2015): rol validado contra el SSOT
  protected apply(): void {
    this.facade.query.set(this.draftQuery());
    this.facade.category.set(this.draftCategory());
    this.facade.role.set(HELP_ROLES.find((r) => r === this.draftRole()) ?? ('' as HelpRole | ''));
    this.page.set(1);
  }

  // [clear]: «Limpiar» (el panel ya vació la búsqueda) → selects vacíos y lista completa
  protected clear(): void {
    this.draftCategory.set('');
    this.draftRole.set('');
    this.apply();
  }
}
