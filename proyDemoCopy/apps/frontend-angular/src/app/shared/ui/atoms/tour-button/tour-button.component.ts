import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { appTourSteps } from '@shared/utils/guided-tour'; // [2026-11-25]: recorrido por el menú completo
// [TourButtonComponent · Átomo · 2026-11-25 · pedido del usuario «driver.js para guiar a los usuarios»]: botón «Recorrido guiado» que resalta paso a paso
//   las partes de la pantalla marcadas con `data-tour="…"` (driver.js) · los pasos cuyo elemento no está en pantalla se omiten (rol, datos vacíos)
// `import('driver.js')` (ES2020 dynamic import): la librería se descarga SOLO al pulsar → no pesa en la carga de la página (lazy chunk de Angular)
// [Patrón]: Adapter (driver.js detrás de un componente) + Lazy Loading | [Principio]: SRP + DRY (manual, artículo y guía usan el mismo botón) | [Paradigma]: Declarativo + eventos
// [A11y]: <button> con texto visible · driver.js mueve el foco al globo y se cierra con Esc · textos desde i18n (es/en)

export interface TourStep {
  readonly target: string; // Valor de `data-tour` del elemento a resaltar
  readonly title: string;
  readonly text: string;
}

@Component({
  selector: 'aula-tour-button',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" class="btn btn-outline btn-sm" (click)="start()"><aula-icon name="sparkles" /> {{ i18n.t().help.tour.start }}</button>`,
})
export class TourButtonComponent {
  protected readonly i18n = inject(I18nService); // `inject()` (Angular): DI sin constructor
  readonly steps = input.required<readonly TourStep[]>(); // `input.required` (Angular 17+): signal de entrada obligatoria
  readonly app = input(false); // [2026-11-25]: true → antes de los pasos de la pantalla recorre TODO el menú de la aplicación (appTourSteps)

  // [start]: crea el recorrido con los pasos visibles y lo inicia | `async` + `await import()` → carga diferida
  protected async start(): Promise<void> {
    const { driver } = await import('driver.js');
    const tx = this.i18n.t().help.tour;
    const menu = this.app() ? appTourSteps((label) => tx.menuText.replace('{label}', label)).map((m) => ({ element: m.element, popover: { title: m.title, description: m.text } })) : [];
    const steps = [...menu, ...this.steps()
      .map((s) => ({ el: document.querySelector<HTMLElement>(`[data-tour="${s.target}"]`), s })) // `querySelector` (DOM): el elemento marcado
      .filter((x): x is { el: HTMLElement; s: TourStep } => x.el !== null) // Type guard (TS): solo los que existen
      .map(({ el, s }) => ({ element: el, popover: { title: s.title, description: s.text } }))];
    if (!steps.length) return;
    driver({ showProgress: true, progressText: tx.progress, nextBtnText: tx.next, prevBtnText: tx.prev, doneBtnText: tx.done, steps }).drive();
  }
}
