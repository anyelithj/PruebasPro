import { AudioLines, Award, BookOpen, SlidersHorizontal, type LucideIcon } from "lucide-react"; // Iconos SVG (mismo set del portal)
import type { Dictionary } from "@aula/shared-i18n";
// [HowItWorks · Sprint 7.13 · rediseño 2026-11-20]: «Cómo funciona tu aprendizaje» con el diseño docs/aula_de_idiomas…landing_page —
// 4 tarjetas: icono en caja tintada + número grande «01» decorativo + título + texto | encabezado centrado con el tamaño de siempre (.section-head)
// [Patrón]: Presentational Component + Data-driven rendering + Lookup Table (STEP_ICONS) | [Principio]: SRP + OCP (paso nuevo = entrada en el diccionario) | [Paradigma]: Declarativo
// [A11y]: <ol> → el lector anuncia el orden; el número grande y los iconos son decorativos (aria-hidden)

const STEP_ICONS: ReadonlyArray<LucideIcon> = [SlidersHorizontal, BookOpen, AudioLines, Award]; // Mismo orden que `landing.steps`

export function HowItWorks({ l }: { l: Dictionary["landing"] }) {
  return (
    <section className="section" id="como-funciona" aria-labelledby="como-title">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">{l.howEyebrow}</span>
          <h2 id="como-title">{l.howTitle}</h2>
          <p>{l.howLead}</p>
        </div>
        <ol className="step-grid">
          {l.steps.map((s, i) => {
            const Icon = STEP_ICONS[i] ?? BookOpen;
            return (
              <li key={s.title} className="step-card" data-step={i}>
                <div className="step-top">
                  <span className="step-icon" aria-hidden>
                    <Icon size={24} />
                  </span>
                  {/* `padStart` (ES2017): 1 → «01» */}
                  <span className="step-num" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
