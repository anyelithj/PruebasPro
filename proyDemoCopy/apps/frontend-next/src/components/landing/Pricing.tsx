import Link from "next/link";
import { Check, CircleCheck, CreditCard, X } from "lucide-react";
import type { Dictionary } from "@aula/shared-i18n";
// [Pricing · Sprint 7.13 · rediseño 2026-11-19 · 2026-11-20]: tres planes del diseño docs/aula_de_idiomas…landing_page — Comunidad · Académico PRO (destacado) · Cátedra
// Cada tarjeta: etiqueta, nombre, precio grande con periodo, nota opcional, texto, lista ✓ (incluido) / ✕ (no incluido), botón y franja de pago seguro
// [Datos]: todo del diccionario (`landing.plans`) → ES/EN sin tocar el componente | [Patrón]: Presentational Component + Data-driven rendering | [Principio]: SRP + OCP (plan nuevo = entrada en el JSON) | [Paradigma]: Declarativo
// [A11y]: lo no incluido lleva texto oculto «No incluido» (el ✕ y el tachado no van solos) · botones `btn btn-primary` de siempre

export function Pricing({ l }: { l: Dictionary["landing"] }) {
  return (
    <section className="section" id="planes" aria-labelledby="planes-title">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">{l.pricingEyebrow}</span>
          <h2 id="planes-title">{l.pricingTitle}</h2>
          <p>{l.pricingLead}</p>
        </div>
        <ul className="plan-grid">
          {l.plans.map((p) => {
            const featured = p.id === "pro"; // El central del diseño («Recomendado Cátedra»)
            const Tick = featured ? CircleCheck : Check;
            return (
              <li key={p.id} data-plan={p.id} className={`plan-card${featured ? " plan-featured" : ""}`}>
                {featured && <span className="plan-ribbon">{l.pricingRecommended}</span>}
                <span className="plan-tag">{p.tag}</span>
                <h3 className="plan-name">{p.name}</h3>
                <p className="plan-price">
                  <b>{p.price}</b>
                  <span>{p.per}</span>
                </p>
                {p.note && <p className="plan-sub">{p.note}</p>}
                <p className="plan-text">{p.text}</p>
                <ul className="plan-items">
                  {p.items.map((it) => (
                    <li key={it}>
                      <Tick aria-hidden size={18} />
                      {it}
                    </li>
                  ))}
                  {/* `as string[]` (TS): el JSON tipa `[]` como never[] en los planes sin exclusiones */}
                  {(p.excluded as string[]).map((it) => (
                    <li key={it} className="plan-off">
                      <X aria-hidden size={18} />
                      <span className="sr-only">{l.pricingExcluded}</span>
                      {it}
                    </li>
                  ))}
                </ul>
                <Link href={p.href} className="btn btn-primary btn-block">
                  {p.cta}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="plan-note">
          <CreditCard aria-hidden size={18} /> {l.paymentNote}
        </p>
      </div>
    </section>
  );
}
