import { ChangeDetectionStrategy, Component, input } from '@angular/core';
// [FlagComponent · Átomo · 2026-11-30 · pedido del usuario «en Políglota cambie los nombres por la bandera»]: bandera del idioma en SVG en línea
//   (Windows no dibuja los emojis de bandera 🇩🇪: saldrían las letras «DE») | el nombre del idioma va en `aria-label` + `title` (tooltip nativo)
//   [Patrón]: Atomic Design (átomo presentacional) | [Principio]: SRP + accesibilidad (WCAG 1.1.1: alternativa textual; el significado no va solo en el color)
//   [Paradigma]: Declarativo | `@switch` (control flow de Angular 17+) elige el dibujo por código ISO 639-1
// ponytail: dibujos simplificados (sin escudos); si se añade un idioma sin bandera se muestra su código en un círculo

@Component({
  selector: 'aula-flag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0', role: 'img', '[attr.aria-label]': 'name()', '[attr.title]': 'name()' },
  template: `
    <svg viewBox="0 0 30 20" class="h-4 w-6 overflow-hidden rounded-sm ring-1 ring-black/10" aria-hidden="true">
      @switch (lang()) {
        @case ('en') {
          <rect width="30" height="20" fill="#012169" />
          <path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4" />
          <path d="M0 0l30 20M30 0L0 20" stroke="#C8102E" stroke-width="1.5" />
          <path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6" />
          <path d="M15 0v20M0 10h30" stroke="#C8102E" stroke-width="3.5" />
        }
        @case ('de') {
          <rect width="30" height="7" fill="#000" /><rect y="6.67" width="30" height="7" fill="#DD0000" /><rect y="13.33" width="30" height="6.67" fill="#FFCE00" />
        }
        @case ('fr') {
          <rect width="10" height="20" fill="#002654" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#CE1126" />
        }
        @case ('pt') {
          <rect width="30" height="20" fill="#009C3B" /><path d="M15 2.5L27 10 15 17.5 3 10z" fill="#FFDF00" /><circle cx="15" cy="10" r="4" fill="#002776" />
        }
        @case ('ru') {
          <rect width="30" height="7" fill="#fff" /><rect y="6.67" width="30" height="7" fill="#0039A6" /><rect y="13.33" width="30" height="6.67" fill="#D52B1E" />
        }
        @case ('zh') {
          <rect width="30" height="20" fill="#DE2910" />
          <path d="M5 2.5l1.18 3.6H10l-3.1 2.2 1.2 3.6L5 9.7l-3.1 2.2 1.2-3.6L0 6.1h3.8z" fill="#FFDE00" />
        }
        @case ('es') {
          <rect width="30" height="20" fill="#AA151B" /><rect y="5" width="30" height="10" fill="#F1BF00" />
        }
        @default {
          <rect width="30" height="20" fill="currentColor" opacity=".15" />
          <text x="15" y="14" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">{{ lang().toUpperCase() }}</text>
        }
      }
    </svg>
  `,
})
export class FlagComponent {
  readonly lang = input.required<string>(); // Código ISO 639-1 (en, de, fr, pt, ru, zh, es)
  readonly name = input(''); // Nombre del idioma (tooltip y lector de pantalla)
}
