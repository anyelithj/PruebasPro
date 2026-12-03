import Link from "next/link";
import { CEFR_LEVELS } from "@/lib/constants"; // [SSOT niveles MCER]: A1–C2
import { fmt, plural, type Dictionary, type Locale } from "@aula/shared-i18n";
import { courseListJsonLd } from "@/lib/seo";
import type { GroupCourses } from "@/lib/courses-api";
import { LANGUAGE_GROUPS, type LanguageGroup } from "@/types/courses"; // [SSOT]: mismos 7 idiomas y orden que el catálogo
import { SEOHead } from "@/components/shared/SEOHead";
import { LanguageFlag } from "@/components/shared/LanguageFlag";
import { TopbarSearch } from "@/components/portal/PortalToolbar"; // [2026-11-20]: buscador de cursos dentro de la sección (antes en el navbar) | Client Component dentro de RSC
// [2026-11-20]: tarjeta del diseño (pastilla de color por idioma, texto, sin carrusel de cursos, buscador en la sección, «Estudiantes activos» con barra) · encabezado centrado
// [LanguagesGrid · Sprint 7.13 · rediseño 2026-11-19]: tarjeta por idioma con el diseño de docs/aula_de_idiomas…landing_page — bandera + rango MCER, nombre, texto,
// pie con el conteo + botón (bandera y botón conservan su diseño y colores)
// [Patrón]: Presentational Component + Data-driven rendering | [Principio]: SRP + DRY | [Paradigma]: Declarativo
// [SEO]: ItemList de Course (JSON-LD) · [A11y]: <ul> semántico, <article> por idioma, enlaces con nombre por idioma

// [levelRange]: niveles presentes en los cursos de ese idioma → «A1 – B2» (orden MCER) · sin cursos → rango completo | Función pura
function levelRange(levels: ReadonlyArray<string>): string {
  const present = CEFR_LEVELS.filter((l) => levels.includes(l));
  const from = present[0] ?? CEFR_LEVELS[0];
  const to = present[present.length - 1] ?? CEFR_LEVELS[CEFR_LEVELS.length - 1];
  return from === to ? from : `${from} – ${to}`;
}

// [studentsOf]: alumnos inscritos en los cursos publicados de un idioma | `reduce` (ES5) | Función pura
// ponytail: suma los cursos que trae la landing (10 por idioma); con más, pedir el total agregado a NestJS
const studentsOf = (g?: GroupCourses) => (g?.courses ?? []).reduce((n, c) => n + (c.studentsCount ?? 0), 0);

export function LanguagesGrid({ l, locale, byGroup }: { l: Dictionary["landing"]; locale: Locale; byGroup: Partial<Record<LanguageGroup, GroupCourses>> }) {
  const students = Object.fromEntries(LANGUAGE_GROUPS.map((g) => [g, studentsOf(byGroup[g])])) as Record<LanguageGroup, number>;
  const top = Math.max(1, ...Object.values(students)); // La barra se mide contra el idioma con más alumnos (evita dividir por 0)
  const programs = LANGUAGE_GROUPS.filter((g) => (byGroup[g]?.total ?? 0) > 0).length; // Idiomas con cursos publicados
  return (
    <section className="section lang-section" id="cursos" aria-labelledby="cursos-title">
      <SEOHead jsonLd={courseListJsonLd(LANGUAGE_GROUPS.map((g) => ({ name: l.courses[g].name, description: l.courses[g].text })))} />
      <div className="container">
        {/* Encabezado centrado y del mismo tamaño que las demás secciones (.section-head) + total de programas con cursos publicados */}
        <div className="section-head">
          <span className="eyebrow">{l.coursesEyebrow}</span>
          <h2 id="cursos-title">{l.coursesTitle}</h2>
          <p>{l.coursesLead}</p>
          <span className="lang-total">{fmt(l.coursesTotal, { count: programs })}</span>
        </div>
        {/* [Buscador · 2026-11-20]: GET /courses?search= (mismo formulario del portal) encima de las tarjetas */}
        <TopbarSearch className="lang-search" />
        <ul className="lang-grid">
          {LANGUAGE_GROUPS.map((g) => {
            const course = l.courses[g];
            const data = byGroup[g]; // `undefined` si el backend no respondió → sin conteo
            const courses = data?.courses ?? [];
            return (
              <li key={g}>
                <article className="lang-card" data-lang={g} aria-labelledby={`lang-${g}`}>
                  <div className="lang-card-top">
                    {/* Bandera del idioma (SVG): se conserva igual que antes */}
                    <div className="icon" aria-hidden>
                      <LanguageFlag code={g} size={32} />
                    </div>
                    <span className="lang-pill" title={l.coursesLevels}>
                      <span className="dot" aria-hidden />
                      {levelRange(courses.map((c) => c.category))}
                    </span>
                  </div>
                  <h3 id={`lang-${g}`}>
                    {/* [Página por idioma · SSG]: contenido indexable propio para cada idioma */}
                    <Link href={`/idiomas/${g.toLowerCase()}`}>{course.name}</Link>
                  </h3>
                  <p className="lang-text">{course.text}</p>
                  <div className="lang-card-foot">
                    {data && (
                      <>
                        <p className="lang-stat">
                          <span>{l.coursesStudents}</span>
                          <b>{plural(locale, students[g], l.coursesStudentsCount)}</b>
                        </p>
                        {/* `role="progressbar"` (ARIA): proporción frente al idioma con más alumnos; la cifra va en texto arriba */}
                        <span className="lang-bar" role="progressbar" aria-label={`${l.coursesStudents} ${course.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((students[g] / top) * 100)}>
                          <span style={{ width: `${(students[g] / top) * 100}%` }} />
                        </span>
                        <span className="lang-count">{plural(locale, data.total, l.coursesCount)}</span>
                      </>
                    )}
                    {/* `?chip=` = filtro por idioma del catálogo; mismo botón y colores de antes */}
                    <Link href={`/courses?chip=${g}`} className="btn btn-primary btn-block course-btn" aria-label={`${l.coursesCta}: ${course.name}`}>
                      {l.coursesCta}
                    </Link>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
