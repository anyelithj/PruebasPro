import { RememberReturn } from "@/components/shared/RememberReturn"; // [2026-10-24]: lugar de regreso del «Volver»
import { CARD_SIZES, Pagination, paginateCards } from "@/components/shared/Pagination"; // [2026-11-25]: 12 tarjetas por página
import { BookOpen, Library } from "lucide-react"; // [2026-10-23]: icono SVG del estado vacío (antes emoji)
import { KindIcon } from "@/components/shared/KindIcon"; // [2026-10-23]: iconos SVG uniformes por tipo de recurso
import type { Metadata } from "next";
import Link from "next/link";
import { listCurriculum, listGrammarSheets, listTopicGroups, type GrammarSheet } from "@/lib/curriculum-api";
import { PhonemeCard } from "@/components/language/PhonemeCard"; // [2026-11-27]: tarjeta del sonido (mismo diseño que el alfabeto de inglés)
import { phonemeOfRecord } from "@/components/curriculum/PhonemeSheet"; // [2026-11-28]: símbolo del registro (campo «phoneme» o tema «/ʃ/ · Schule»)
import { phonemeHref } from "@/config/ipa-phoneme-details"; // [2026-11-28]: detalle del sonido = /resources/fonema
import type { CurriculumItem, PronunciationContent } from "@/types/curriculum";
import type { Language } from "@/types/quiz";
import { isLanguage } from "@/lib/languages";
import { fmt, getDictionary, plural } from "@aula/shared-i18n";
import { LanguageChips } from "@/components/shared/LanguageChips"; // [2026-10-27]: clasificación por idioma igual que el catálogo de Cursos
import { getLocale } from "@/lib/i18n-server";
import { KIND_META, KINDS, RESOURCE_KINDS, type CurriculumItemKind, type TopicGroup } from "@/types/curriculum";
import { PolyglotNavLink } from "@/components/language/PolyglotNavLink"; // [Sprint 10.14]: opción «Poliglota» junto a los siete idiomas
import { IpaChart } from "@/components/language/IpaChart"; // [2026-10-23]: alfabeto fonético por temas en Recursos › Pronunciación
import { CEFR_LEVELS } from "@/lib/constants"; // [SSOT niveles MCER]: misma lista en todo el frontend | [Principio]: DRY
import { FilterPanel } from "@/components/admin/FilterPanel"; // [2026-11-11]: MISMO panel que Gestión → Recursos
import { SKILL_LABEL, type CurriculumSkill } from "@/types/curriculum";
import { TintCard } from "@/components/shared/TintCard"; // [2026-11-22 · diseño 38]: tarjeta común de catálogo
// [Página /resources]: "Recursos" del menú — material PUBLICADO agrupado POR TEMA (una tarjeta por tema + idioma + nivel); al abrirla se ven todas sus fichas | [Patrón]: Container (RSC) + URL State + Read Model | [Principio]: SRP | [Paradigma]: Declarativo
// [Seguridad]: siempre se pide status=approved; además el backend ya limita a aprobados para estudiantes

export const metadata: Metadata = {
  title: "Recursos de estudio",
  description: "Vocabulario, reglas gramaticales, ejemplos, pronunciación y ejercicios por idioma y nivel MCER.",
  robots: { index: false, follow: false }, // Privada del portal
};

export const dynamic = "force-dynamic"; // Depende de la sesión e idioma (cookies)

interface SearchParams {
  kind?: string;
  language?: string;
  level?: string;
  skill?: string; // [2026-11-11]: «Habilidad», como Gestión → Recursos
  search?: string;
  page?: string; // [2026-11-25]: página del catálogo de tarjetas (12 por página)
  size?: string; // [2026-11-25]: tarjetas por página (CARD_SIZES)
}


// [clean]: quita claves vacías de un objeto de query | [Paradigma]: Funcional (pura)
const clean = (o: Record<string, string | undefined>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v)) as Record<string, string>;

// [href]: URL conservando filtros | [Principio]: DRY
const href = (sp: SearchParams, patch: Partial<SearchParams>) => ({ pathname: "/resources", query: clean({ ...sp, page: undefined, ...patch }) }); // [2026-11-25]: cambiar un filtro vuelve a la página 1

// [topicHref]: página del tema con su idioma y nivel (y el tipo si está filtrado)
const topicHref = (g: TopicGroup, kind?: string) => ({ pathname: "/resources/tema", query: clean({ topic: g.topic, language: g.language, level: g.level, kind }) });

export default async function ResourcesPage(props: { searchParams: Promise<SearchParams> }) {
  const [sp, locale] = await Promise.all([props.searchParams, getLocale()]);
  const dict = getDictionary(locale);
  const t = dict.resources;
  const activeLanguage = isLanguage(sp.language) ? sp.language : undefined; // [2026-10-27]: idioma validado contra el SSOT (un código raro = «Todos»)
  const activeKind = KINDS.includes(sp.kind as CurriculumItemKind) ? (sp.kind as CurriculumItemKind) : undefined; // Valida contra el SSOT

  let groups: TopicGroup[] = [];
  let loadError: string | null = null;
  // [Fichas de gramática · 2026-11-22]: con «Todos» o «Regla gramatical» (y sin filtrar otra habilidad) también se listan las fichas publicadas de /gramatica
  // [Por qué]: antes la pestaña salía vacía aunque la BD tenía fichas publicadas (viven en grammar_topics, no en curriculum_items)
  const withSheets = (!activeKind || activeKind === "grammar_rule") && (!sp.skill || sp.skill === "grammar");
  let sheets: GrammarSheet[] = [];
  try {
    // `Promise.all` (ES2015): las dos consultas en paralelo | `.catch(() => [])`: si el módulo Grammar falla, Recursos sigue funcionando (fail-soft)
    [groups, sheets] = await Promise.all([
      listTopicGroups({ language: activeLanguage, level: sp.level, skill: sp.skill, search: sp.search, kind: activeKind, status: "approved" }),
      withSheets ? listGrammarSheets({ language: activeLanguage, level: sp.level }).catch(() => []) : Promise.resolve([]),
    ]);
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }
  // [Pronunciación · 2026-11-28 · pedido del usuario «deben estar las MISMAS cards y registros que en la tabla de Gestión, tal cual»]: con el tipo Pronunciación
  //   cada REGISTRO publicado (BD) es UNA tarjeta con el diseño del alfabeto de inglés (antes: una tarjeta por tema) → editar en Gestión actualiza tabla y tarjeta
  const soundItems: CurriculumItem[] = activeKind === "pronunciation" && !loadError
    ? await listCurriculum({ kind: "pronunciation", status: "approved", language: activeLanguage, level: sp.level, search: sp.search, limit: 100 }).then((r) => r.data).catch(() => [])
    : [];
  const soundPg = paginateCards(soundItems, sp.page, sp.size); // Mismas 12 tarjetas por página que el resto del catálogo
  // [Búsqueda]: el endpoint de fichas no filtra por texto → `includes` sin mayúsculas sobre título y resumen | [Paradigma]: Funcional (filter puro)
  const q = sp.search?.trim().toLowerCase();
  if (q) sheets = sheets.filter((t) => `${t.title} ${t.summary}`.toLowerCase().includes(q));
  // [2026-11-27 · corrección pedida por el usuario]: los temas de Pronunciación de TODOS los idiomas salen como tarjetas de sus registros (BD), igual que en la tabla de Gestión;
  //   al abrir un tema que es un sonido del alfabeto, /resources/tema lleva a la ficha del fonema (diseño IPA) con esos mismos registros
  const total = groups.reduce((n, g) => n + g.count, 0) + sheets.length; // `reduce` (ES5): recursos totales
  // [Paginación · 2026-11-25 · pedido del usuario «3 o 4 filas de cards»]: temas y fichas en UNA lista (unión discriminada TS) → 12 tarjetas por página
  const pg = paginateCards<{ g: TopicGroup } | { s: GrammarSheet }>([...groups.map((g) => ({ g })), ...sheets.map((s) => ({ s }))], sp.page, sp.size);

  return (
    <div className="fade-in w-full space-y-5 py-4">
      <RememberReturn memo="resources" /> {/* [2026-10-24]: el «Volver a recursos» del tema regresa a estos filtros */}
      <header>
        <h1 className="title-page">{t.title}</h1>
        <p className="mt-1 text-muted-foreground">{fmt(t.subtitle, { count: plural(locale, total, t.count) })} · {plural(locale, groups.length, t.topics)}</p>
      </header>

      {/* [Chips de tipo]: enlaces con aria-current (navegables sin JS) */}
      <nav aria-label={t.kindsLabel} className="flex flex-wrap gap-1.5">
        <Link href={href(sp, { kind: undefined })} aria-current={!activeKind ? "page" : undefined} className="chip">
          <KindIcon /> {t.all}
        </Link>
        {RESOURCE_KINDS.filter((k) => k !== "rubric").map((k) => ( // [2026-10-23 · 4.º pase]: sin «Traducción» (menú «Traductor»)
          // Rúbricas: herramienta del docente → no se listan a estudiantes
          <Link key={k} href={href(sp, { kind: k })} aria-current={activeKind === k ? "page" : undefined} className="chip">
            <KindIcon kind={k} /> {KIND_META[k].label}
          </Link>
        ))}
      </nav>

      {/* [Filtros]: GET nativo con etiquetas visibles | [2026-10-27]: MISMO panel que el catálogo de Cursos → fila de filtros y, debajo, las pestañas de idioma */}
      <FilterPanel
        label={t.filter}
        clearHref={href({}, { kind: activeKind })}
        hidden={{ kind: activeKind, language: activeLanguage }}
        search={{ value: sp.search, placeholder: "Tema o palabra clave…" }}
        selects={[
          { name: "level", label: t.level, value: sp.level, all: t.allLevels, options: CEFR_LEVELS.map((l) => ({ value: l, label: l })) },
          { name: "skill", label: "Habilidad", value: sp.skill, all: "Todas", options: (Object.keys(SKILL_LABEL) as CurriculumSkill[]).map((s) => ({ value: s, label: SKILL_LABEL[s] })) },
        ]}
        submitLabel={t.filter}
        chips={<LanguageChips fill active={activeLanguage} hrefFor={(language) => href(sp, { language })} names={dict.languageNames} allLabel={dict.courses.all} label={t.language} extra={<PolyglotNavLink locale={locale} />} />} // «Poliglota» = un chip más junto a los idiomas
      />

      {/* [Pronunciación · 2026-10-23]: con el tipo «Pronunciación» (inglés o todos los idiomas) se listan los temas del alfabeto IPA y sus reglas antes de los temas del docente */}
      {activeKind === "pronunciation" && (!activeLanguage || activeLanguage === "en") && <IpaChart />} {/* Alfabeto de referencia: solo inglés (como antes) */}

      {loadError && (
        <p role="alert" className="rounded-lg border border-tone-danger-line bg-tone-danger-soft p-4 text-tone-danger">
          {fmt(t.loadError, { error: loadError })}
        </p>
      )}

      {activeKind === "pronunciation" ? (
        // [2026-11-28]: UNA tarjeta por registro publicado (los mismos de la tabla de Gestión) | MISMA rejilla que el alfabeto de inglés (IpaChart) → mismo ancho y alto
        soundItems.length === 0 && !loadError ? (
          <div role="status" className="surface p-10 text-center text-sm text-muted-foreground">
            <Library aria-hidden className="mx-auto mb-2 size-10 text-tone-brand" />
            {t.empty}
          </div>
        ) : (
          <ul aria-label={t.topicsLabel} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {soundPg.rows.map((it) => {
              const c = it.content as unknown as PronunciationContent;
              const symbol = phonemeOfRecord(it.topic, c);
              const spelled = (c.spellings ?? []).map((g) => g.grapheme).filter(Boolean); // Grafías guardadas (BD) → fila «Se escribe» como en inglés
              return (
                <PhonemeCard
                  key={it.id}
                  symbol={symbol}
                  href={phonemeHref(it.language as Language, symbol)}
                  label={`Sonido /${symbol}/ como en ${c.text}: ver detalle`}
                  tag={`${it.level} · ${it.topic.replace(/^\/[^/]+\/\s*·\s*/, "")}`}
                  language={it.language as Language}
                  example={c.text}
                  exampleIpa={c.ipa?.value}
                  spellings={spelled.length ? spelled.join(", ") : (c.words ?? []).map((w) => w.text).filter(Boolean).slice(0, 4).join(", ")}
                  spellingsLabel={spelled.length ? "Se escribe" : "Palabras"}
                  ruleEs={c.ruleEs}
                />
              );
            })}
          </ul>
        )
      ) : (groups.length === 0 && sheets.length === 0 && !loadError ? (
        <div role="status" className="surface p-10 text-center text-sm text-muted-foreground">
          <Library aria-hidden className="mx-auto mb-2 size-10 text-tone-brand" />
          {t.empty}
        </div>
      ) : (
        // [Tarjetas por tema]: <ul> semántico + grid auto-fill (1 → 4 columnas); cada tarjeta es un enlace a sus fichas
        <ul aria-label={t.topicsLabel} className="grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pg.rows.flatMap((r) => ("g" in r ? [r.g] : [])).map((g) => {
            return (
            <li key={`${g.topic}|${g.language}|${g.level}`}>
              {/* [Tarjeta teñida · 2026-11-18]: MISMA estructura que la de Exámenes → cabecera (icono · chips tipo y nivel · título · «EN Inglés»),
                  cuerpo (insignias de los tipos de ficha + dato con icono) y pie con el botón de acción | [A11y]: el enlace es el botón del pie (nombre con el tema) */}
              {/* [Diseño 38 · 2026-11-22]: <TintCard> común → portada con el icono del tipo y chips encima; nivel, idioma y título en el cuerpo; botón a todo el ancho */}
              <TintCard
                level={g.level}
                language={g.language}
                image={g.image} // [2026-11-23 · diseño 38]: imagen del tema (BD) → si no hay, emoji; si tampoco, icono del tipo
                icon={g.emoji || <KindIcon kind={g.kinds[0]} className="size-8" />} // [2026-11-23 · diseño 38]: emoji del tema (BD) en la portada; sin emoji → icono del tipo
                chips={[KIND_META[g.kinds[0]]?.label ?? "Recurso"]}
                heading="h2"
                title={g.topic}
                foot={
                  <Link href={topicHref(g, activeKind)} aria-label={fmt(t.openTopic, { topic: g.topic, count: plural(locale, g.count, t.count) })} className="btn btn-primary btn-sm">
                    Ver recursos
                  </Link>
                }
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  {g.kinds.map((k) => (
                    <span key={k} className="badge bg-tone-brand-soft text-tone-brand">
                      <KindIcon kind={k} className="size-3.5" /> {KIND_META[k]?.label ?? k}
                    </span>
                  ))}
                </div>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span><Library aria-hidden className="inline size-4 align-[-0.125em]" /> {plural(locale, g.count, t.count)}</span>
                </p>
              </TintCard>
            </li>
            );
          })}
          {/* [Fichas de gramática]: MISMA tarjeta teñida; el botón abre la ficha completa (/gramatica/:id, Angular) */}
          {pg.rows.flatMap((r) => ("s" in r ? [r.s] : [])).map((t) => (
            <li key={t.id}>
              <TintCard
                level={t.levels[0]}
                language={t.language}
                icon={<BookOpen className="size-8" />}
                chips={["Ficha de gramática", ...t.levels.slice(1)]}
                heading="h2"
                title={t.title}
                foot={
                  <Link href={`/gramatica/${encodeURIComponent(t.id)}`} aria-label={`Ver ficha: ${t.title}`} className="btn btn-primary btn-sm">
                    Ver ficha
                  </Link>
                }
              >
                {t.summary && <p className="line-clamp-3 text-sm text-muted-foreground">{t.summary}</p>}
              </TintCard>
            </li>
          ))}
        </ul>
      ))}
      <Pagination {...(activeKind === "pronunciation" ? { page: soundPg.page, pages: soundPg.pages, total: soundPg.total, size: soundPg.size } : { page: pg.page, pages: pg.pages, total: pg.total, size: pg.size })} pathname="/resources" query={clean({ ...sp, page: undefined })} noun="temas registrados" sizes={CARD_SIZES} always />
    </div>
  );
}
