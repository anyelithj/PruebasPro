import { ChevronDown } from "lucide-react";
import type { Dictionary } from "@aula/shared-i18n";
import { faqPageJsonLd } from "@/lib/seo";
import { SEOHead } from "@/components/shared/SEOHead";
// [FaqSection · Sprint 7.13 · RF-84 · rediseño 2026-11-19]: preguntas frecuentes con el diseño docs/aula_de_idiomas…landing_page — eyebrow, título, entradilla y acordeón en tarjetas con chevron
// [Datos]: FAQ públicas de NestJS Help (BD); el diccionario solo es respaldo | [Patrón]: Presentational Component | [Principio]: SSOT | [Paradigma]: Declarativo
// [A11y/Native first]: <details>/<summary> → acordeón accesible por teclado sin JavaScript

export function FaqSection({ l, faqs }: { l: Dictionary["landing"]; faqs: ReadonlyArray<{ q: string; a: string }> }) {
  return (
    <section className="section faq-section" id="faq" aria-labelledby="faq-title">
      <SEOHead jsonLd={faqPageJsonLd(faqs)} />
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">{l.faqEyebrow}</span>
          <h2 id="faq-title">{l.faqTitle}</h2>
          <p>{l.faqLead}</p>
        </div>
        <div className="faq-list">
          {faqs.map((f) => (
            <details key={f.q} className="faq-item group">
              <summary>
                <span>{f.q}</span>
                {/* `group-open:` (Tailwind): el chevron gira al abrir; sin animación si el usuario la reduce */}
                <span className="faq-chev" aria-hidden>
                  <ChevronDown size={20} className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </span>
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
          {/* /ayuda/faq es PÚBLICA (ANGULAR_PUBLIC_PREFIXES): el visitante la abre sin cuenta */}
          <p className="pt-2 text-center">
            <a href="/ayuda/faq" className="font-semibold text-[var(--primary)] hover:underline">
              {l.faqMore}
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
