import { CEFR_LEVELS } from "@/lib/constants";
import { levelTint } from "@/lib/level-tint"; // [SSOT]: color del nivel MCER (paleta de tarjetas, sin verde) → --lvl / --lvl-deep
import { plural, type Dictionary, type Locale } from "@aula/shared-i18n";
// [LevelsMcer · Sprint 7.13 · rediseño 2026-11-19]: seis tarjetas MCER con el diseño docs/aula_de_idiomas…landing_page — «Nivel A1», nombre, «Qué sabrás hacer», descripción y pie con el foco + cursos publicados
// [Datos]: textos del diccionario (i18n) y el conteo de cursos por nivel de la BD (`byLevel`; sin backend no se muestra)
// [Patrón]: Presentational Component + Lookup Table | [Principio]: SSOT (niveles de lib/constants) + SRP | [Paradigma]: Declarativo
// [A11y]: <ol> → el orden de los niveles tiene significado; el nivel va en texto (el color solo acompaña) · [Responsive]: `auto-fill` 1 → 6 columnas

export function LevelsMcer({ l, locale, byLevel }: { l: Dictionary["landing"]; locale: Locale; byLevel?: Record<string, number> }) {
  return (
    <section className="section" id="niveles" aria-labelledby="niveles-title">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">{l.levelsEyebrow}</span>
          <h2 id="niveles-title">{l.levelsTitle}</h2>
          <p>{l.levelsLead}</p>
        </div>
        <ol className="lvl-grid">
          {CEFR_LEVELS.map((lvl) => {
            // «Acceso: presentarte…» → nombre «Acceso» + descripción (un solo texto en el diccionario) | `indexOf` + `slice` (JS)
            const text = l.levels[lvl];
            const cut = text.indexOf(":");
            const name = cut > 0 ? text.slice(0, cut) : lvl;
            const desc = cut > 0 ? text.slice(cut + 1).trim() : text;
            const n = byLevel?.[lvl];
            return (
              <li key={lvl} className="lvl-card" style={levelTint(lvl)}>
                <span className="lvl-tag">
                  <span className="dot" aria-hidden /> {l.levelsLabel} {lvl}
                </span>
                <h3>{name}</h3>
                <p className="lvl-can">{l.levelsCan}</p>
                <p className="lvl-desc">{desc}</p>
                <p className="lvl-foot">
                  <span>{l.levelsFocus[lvl]}</span>
                  {n !== undefined && <b>{plural(locale, n, l.levelsCourses)}</b>}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
