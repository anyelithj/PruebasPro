import { Lock, Server, ShieldCheck, Zap } from "lucide-react";
import type { Dictionary } from "@aula/shared-i18n";
// [LocalAiPrivacy · Sprint 7.13 · rediseño 2026-11-19]: bloque «Privacidad absoluta» del diseño docs/aula_de_idiomas…landing_page — candado + eyebrow, título, cita destacada y 3 puntos con icono
// [Datos]: textos del diccionario (aiEyebrow, aiTitle, aiLead como cita, aiPoints) | [Patrón]: Presentational Component | [Principio]: SRP + transparencia | [Paradigma]: Declarativo
// [A11y]: iconos decorativos (aria-hidden), <blockquote> para la cita, <ul> para los puntos

const POINT_ICONS = [Server, ShieldCheck, Zap]; // Mismo orden que `aiPoints` | [Patrón]: Lookup Table

export function LocalAiPrivacy({ l }: { l: Dictionary["landing"] }) {
  return (
    <section className="section privacy-section" id="ia-local" aria-labelledby="ia-title">
      <div className="container">
        <div className="privacy-box">
          <span aria-hidden className="privacy-glow" />
          <span className="eyebrow privacy-eyebrow">
            <Lock aria-hidden size={14} /> {l.aiEyebrow}
          </span>
          <h2 id="ia-title">{l.aiTitle}</h2>
          <blockquote className="privacy-quote">«{l.aiLead}»</blockquote>
          <ul className="privacy-points">
            {l.aiPoints.map((p, i) => {
              const Icon = POINT_ICONS[i] ?? ShieldCheck;
              return (
                <li key={p.title} data-i={i}>
                  <span className="privacy-icon" aria-hidden>
                    <Icon size={20} />
                  </span>
                  <div>
                    <h3>{p.title}</h3>
                    <p>{p.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
