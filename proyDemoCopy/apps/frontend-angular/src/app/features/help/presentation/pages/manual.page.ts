import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '@core/auth/session.service';
import { I18nService } from '@core/i18n/i18n.service';
import { BadgeComponent } from '@shared/ui/atoms/badge/badge.component';
import { ButtonComponent } from '@shared/ui/atoms/button/button.component';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { HelpFacade } from '../../application/help.facade';
import { anchor } from '../../domain/models/help';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { GuideChatComponent } from '../components/guide-chat.component';
import { TourButtonComponent, type TourStep } from '@shared/ui/atoms/tour-button/tour-button.component'; // [2026-11-25]: recorrido guiado (driver.js)
// [ManualPage · Presentación]: /ayuda/manual — tabla de contenido del manual de MI rol (el backend filtra por el JWT) + reindexar (ADMIN) + Agente Guía en línea | [Patrón]: Container + Máquina de estados | [Principio]: SRP + DIP + DRY (mismo chat que el widget) | [Paradigma]: Declarativo + Reactivo
// [A11y]: lista de artículos con sus secciones enlazadas (navegación por anclas) · resultado del reindexado en role="status" · [Responsive]: chat debajo en móvil, al lado desde lg

@Component({
  selector: 'aula-manual-page',
  imports: [RouterLink, CardPageTemplate, BadgeComponent, ButtonComponent, SpinnerComponent, GuideChatComponent, TourButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().help;
    <!-- [2026-11-25 · «saque el Agente Guía del contenedor» + acordeón + driver.js]: \`bare\` → sin la tarjeta envolvente; manuales y Agente Guía en DOS superficies
         separadas · cada manual es un acordeón (<details>) con sus secciones · «Recorrido guiado» resalta lista, FAQ y guía (data-tour) -->
    <aula-card-page [heading]="t.manualTitle" [subtitle]="t.manualSubtitle" [bare]="true">
      <!-- [2026-11-25]: «Recorrido guiado» recorre primero TODO el menú de la aplicación y luego esta pantalla -->
      <aula-tour-button pageActions [app]="true" [steps]="tour()" />
      <a pageActions aulaButton variant="outline" size="sm" routerLink="/ayuda/faq" data-tour="faq">{{ t.faqTitle }}</a>
      @if (isAdmin()) {
        <button pageActions aulaButton size="sm" type="button" [loading]="facade.reindexing()" (click)="facade.reindex()">{{ t.reindex }}</button>
      }
      @if (facade.reindexResult(); as r) {
        <p role="status" class="mb-3">
          {{ i18n.fmt(t.reindexDone, { articles: r.articles, updated: r.updated, faqs: r.faqsSeeded }) }}
          @if (r.sections === null || !r.faqIndexed) {
            <span class="block text-tone-warning">{{ t.reindexNoIndex }}</span>
          }
        </p>
      }
      @if (facade.actionError(); as err) {
        <p role="alert" class="mb-3 text-tone-danger">{{ err }}</p>
      }
      <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-label="{{ t.manualTitle }}" class="surface p-4 sm:p-5" data-tour="list">
          @switch (facade.manual.status()) {
            @case ('loading') {
              <aula-spinner [label]="i18n.t().common.loading" />
            }
            @case ('error') {
              <div role="alert" class="space-y-2 text-sm text-tone-danger">
                <p>{{ facade.manual.error() }}</p>
                <button aulaButton variant="outline" size="sm" type="button" (click)="facade.loadManual()">{{ i18n.t().common.retry }}</button>
              </div>
            }
            @case ('empty') {
              <p class="text-muted-foreground">{{ t.manualEmpty }}</p>
            }
            @default {
              <!-- [Acordeón · 2026-11-25 · pedido del usuario «que sean acordeones (Administrador · Manual del administrador…)»]: un <details> por manual
                   (nativo: teclado y lector sin JS) · cabecera = icono · rol · título · nº de secciones · cuerpo = secciones numeradas (rejilla) + «Abrir manual» -->
              <ul class="space-y-3">
                @for (a of facade.manual.data(); track a.slug; let first = $first) {
                  <li>
                    <details class="group overflow-hidden rounded-2xl border border-border bg-card" [open]="first">
                      <summary class="flex cursor-pointer list-none items-center gap-3 p-4 hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
                        <span aria-hidden="true" class="grid size-10 shrink-0 place-items-center rounded-xl bg-tone-brand-soft text-tone-brand"><aula-icon name="book-open" [size]="20" /></span>
                        <span class="min-w-0 flex-1">
                          <span class="title-overline block text-muted-foreground">{{ t.roles[a.role] }}</span>
                          <span class="block font-bold">{{ a.title }}</span>
                        </span>
                        <aula-badge>{{ i18n.fmt(t.sectionsCount, { n: a.sections.length }) }}</aula-badge>
                        <aula-icon name="chevron-down" class="text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                      </summary>
                      <div class="space-y-3 border-t border-border p-4">
                        @if (a.sections.length) {
                          <ol class="grid gap-1.5 sm:grid-cols-2">
                            @for (s of a.sections; track s; let i = $index) {
                              <li><a class="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:border-primary hover:bg-tone-brand-soft hover:text-tone-brand" [routerLink]="['/ayuda/manual', a.slug]" [fragment]="anchor(s)">
                                <span class="grid size-6 shrink-0 place-items-center rounded-full bg-muted font-mono text-[11px] font-bold text-muted-foreground">{{ i + 1 }}</span>{{ s }}</a></li>
                            }
                          </ol>
                        }
                        <a aulaButton size="sm" [routerLink]="['/ayuda/manual', a.slug]">{{ t.openManual }}</a>
                      </div>
                    </details>
                  </li>
                }
              </ul>
            }
          }
        </section>
        <aside aria-labelledby="manual-guide-title" class="surface p-4 lg:sticky lg:top-20" data-tour="guide">
          <h2 id="manual-guide-title" class="title-section mb-2">{{ t.guideTitle }}</h2>
          <aula-guide-chat />
        </aside>
      </div>
    </aula-card-page>
  `,
})
export default class ManualPage {
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(HelpFacade);
  private readonly session = inject(SessionService);
  protected readonly isAdmin = computed(() => this.session.hasRole('ADMIN'));
  protected readonly anchor = anchor;
  // [tour]: pasos del recorrido (textos i18n; data-tour en la plantilla) | `computed`: cambia con el idioma
  protected readonly tour = computed<TourStep[]>(() => {
    const x = this.i18n.t().help.tour;
    return [
      { target: 'list', title: x.list, text: x.listText },
      { target: 'faq', title: x.faq, text: x.faqText },
      { target: 'guide', title: x.guide, text: x.guideText },
    ];
  });

  constructor() {
    void this.facade.loadManual();
  }
}
