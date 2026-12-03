import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Dict } from '@core/i18n/i18n.service';
import { BadgeComponent } from '@shared/ui/atoms/badge/badge.component';
import type { Faq } from '../../domain/models/help';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { runGuidedTour, stepsFromAnswer } from '@shared/utils/guided-tour'; // [2026-11-25]: «Muéstrame cómo» (driver.js)
// [FaqListComponent · Presentacional]: acordeón accesible de preguntas frecuentes | [Patrón]: Presentational Component (input()/output()) | [Principio]: SRP + Native first (<details>/<summary>: teclado, foco y estado abierto sin JS) | [Paradigma]: Declarativo
// [A11y]: <summary> es botón nativo con estado expandido anunciado · categoría y rol en texto

@Component({
  selector: 'aula-faq-list',
  imports: [BadgeComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let tx = t();
    <ul class="divide-y divide-border rounded-xl border border-border">
      @for (f of faqs(); track f.id) {
        <li>
          <details class="group p-4" [id]="'faq-' + f.id" [open]="f.id === openId()">
            <summary class="flex cursor-pointer list-none items-start justify-between gap-3 rounded font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span>{{ f.question }}</span>
              <span aria-hidden="true" class="mt-0.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none">▾</span>
            </summary>
            <div class="mt-3 space-y-3 text-sm">
              <p class="whitespace-pre-line">{{ f.answer }}</p>
              <!-- [2026-11-25 · pedido del usuario]: la respuesta (BD) paso a paso sobre la plataforma con driver.js -->
              <button type="button" class="btn btn-primary btn-sm" (click)="showMe(f.answer)"><aula-icon name="compass" [size]="14" /> {{ tx.tour.showMe }}</button>
              <div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <aula-badge tone="brand">{{ f.category }}</aula-badge>
                <aula-badge>{{ tx.roles[f.role] }}</aula-badge>
                <span>{{ reviewedLabel()(f.reviewedAt) }}</span>
                @if (f.manualSlug) {
                  <a class="text-primary hover:underline" [href]="'/ayuda/manual/' + f.manualSlug">{{ tx.readManual }}</a>
                }
              </div>
              <!-- [2026-11-22]: sin iconos Editar/Archivar → la gestión de FAQ vive solo en Gestión → Soporte y Guía (SSOT de la UI de administración) -->
            </div>
          </details>
        </li>
      } @empty {
        <li class="p-6 text-center text-muted-foreground">{{ tx.empty }}</li>
      }
    </ul>
  `,
})
export class FaqListComponent {
  readonly faqs = input.required<Faq[]>();
  readonly t = input.required<Dict['help']>();
  readonly openId = input<string | undefined>(); // /ayuda/faq/:id abre esa pregunta
  readonly reviewedLabel = input.required<(iso: string) => string>(); // La página formatea la fecha en el idioma activo

  // [showMe]: respuesta → pasos con los enlaces reales del menú resaltados → recorrido driver.js
  protected showMe(answer: string): void {
    const x = this.t().tour;
    void runGuidedTour(stepsFromAnswer(answer, x), x);
  }
}
