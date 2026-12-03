import { BackLinkComponent } from '@shared/ui/atoms/back-link/back-link.component';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TourButtonComponent, type TourStep } from '@shared/ui/atoms/tour-button/tour-button.component'; // [2026-11-25]: recorrido guiado (driver.js)
import { RouterLink } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { HelpFacade } from '../../application/help.facade';
import { anchor } from '../../domain/models/help';
import { MarkdownPipe } from '../pipes/markdown.pipe';
// [ManualArticlePage · Presentación]: /ayuda/manual/:slug — artículo del manual en Markdown saneado (marked + DOMPurify) con índice de secciones | [Patrón]: Container + Máquina de estados | [Principio]: SRP + DIP + Seguridad por defecto | [Paradigma]: Declarativo + Reactivo
// [SEO/A11y]: el título del artículo es el único <h1> (el `# ` del Markdown se omite) · índice en <nav> con nombre · anclas = las que cita el Agente Guía
// [Tipografía]: utilidades Tailwind sobre el HTML generado (sin plugin extra): encabezados, listas numeradas, enlaces e imágenes adaptables

@Component({
  selector: 'aula-manual-article-page',
  imports: [
    BackLinkComponent, RouterLink, CardPageTemplate, SpinnerComponent, MarkdownPipe, TourButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().help;
    @switch (facade.article.status()) {
      @case ('loading') {
        <aula-spinner [label]="i18n.t().common.loading" />
      }
      @case ('error') {
        <aula-card-page [heading]="t.manualTitle">
          <div role="alert" class="space-y-2 text-sm text-tone-danger">
            <p>{{ facade.article.error() }}</p>
            <a aulaBackLink routerLink="/ayuda/manual">{{ t.backToManual }}</a>
          </div>
        </aula-card-page>
      }
      @case ('success') {
        @let a = facade.article.data()!;
        <aula-card-page [heading]="a.title" [subtitle]="t.roles[a.role]">
          <a aulaBackLink pageBack routerLink="/ayuda/manual">{{ t.backToManual }}</a>
          <aula-tour-button pageActions [steps]="tour()" />
          <!-- [Acordeón · 2026-11-25 · pedido del usuario «los tabs están muy feos, tienen un scroll muy feo»]: cada «## sección» del Markdown (BD) es un <details>
               (HTML nativo: teclado y lector sin JS, sin barra de desplazamiento) · el #ancla de la URL (enlaces del Agente Guía) abre su sección; si no, la primera -->
          @if (parts().intro) {
            <article class="mb-4 space-y-3 text-sm leading-relaxed [&_a]:text-primary [&_a]:underline" [innerHTML]="parts().intro | aulaMarkdown"></article>
          }
          @if (parts().tabs.length) {
            <div class="divide-y divide-border overflow-hidden rounded-2xl border border-border" data-tour="tabs" [attr.aria-label]="t.toc" role="list">
              @for (p of parts().tabs; track p.title; let i = $index) {
                <details class="group" role="listitem" [open]="active() === i">
                  <summary class="flex cursor-pointer list-none items-center gap-3 px-4 py-3 font-semibold hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
                    <span class="grid size-7 shrink-0 place-items-center rounded-full bg-tone-brand-soft font-mono text-xs font-bold text-tone-brand">{{ i + 1 }}</span>
                    <span class="min-w-0 flex-1">{{ p.title }}</span>
                    <span aria-hidden="true" class="text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none">▾</span>
                  </summary>
                  <article
                    [attr.data-tour]="i === active() ? 'content' : null"
                    class="space-y-3 px-4 pb-4 text-sm leading-relaxed [&_a]:text-primary [&_a]:underline [&_h2]:hidden [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-lg [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                    [innerHTML]="p.md | aulaMarkdown"
                  ></article>
                </details>
              }
            </div>
          }
        </aula-card-page>
      }
    }
  `,
})
export default class ManualArticlePage {
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(HelpFacade);
  readonly slug = input<string>(); // /ayuda/manual/:slug (withComponentInputBinding) · opcional: el router lo da siempre, las pruebas lo fijan después
  protected readonly anchor = anchor;
  // [body]: sin el `# Título` inicial (ya es el <h1> de la plantilla) → un solo h1 por página
  protected readonly body = computed(() => (this.facade.article.data()?.body ?? '').replace(/^#\s+.+\r?\n?/, ''));
  // [parts · 2026-11-25]: introducción + una pestaña por cada «## Título» del Markdown (BD) | `split` con grupo de captura conserva los títulos | [Paradigma]: Funcional
  protected readonly parts = computed(() => {
    const [intro, ...rest] = this.body().split(/^##\s+(.+?)\s*$/m);
    const tabs: { title: string; md: string }[] = [];
    for (let i = 0; i < rest.length; i += 2) tabs.push({ title: rest[i], md: `## ${rest[i]}\n${rest[i + 1] ?? ''}` }); // El panel repite su «## Título» → mismo <h2> con ancla que antes
    return { intro: intro.trim(), tabs };
  });
  // [active]: pestaña visible · \`linkedSignal\` (Angular): se recalcula si cambian el artículo o el #ancla de la URL (enlace del Agente Guía) y luego la cambia el usuario
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  protected readonly active = linkedSignal(() => Math.max(0, this.parts().tabs.findIndex((p) => anchor(p.title) === this.fragment())));
  // [tour]: pasos del recorrido guiado del artículo
  protected readonly tour = computed<TourStep[]>(() => {
    const x = this.i18n.t().help.tour;
    return [
      { target: 'tabs', title: x.tabs, text: x.tabsText },
      { target: 'content', title: x.content, text: x.contentText },
    ];
  });

  constructor() {
    // `effect`: cambiar de artículo (o de idioma) recarga
    effect(() => {
      const slug = this.slug();
      this.i18n.locale();
      if (slug) void this.facade.loadArticle(slug);
    });
  }
}
