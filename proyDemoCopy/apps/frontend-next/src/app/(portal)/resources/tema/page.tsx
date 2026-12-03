import { KindIcon } from "@/components/shared/KindIcon"; // [2026-10-23]: portada con icono SVG (antes emoji)
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { findPhoneme } from "@/config/ipa-chart"; // [2026-11-27]: tema = sonido del alfabeto → su ficha
import { phonemeHref } from "@/config/ipa-phoneme-details";
import { isLanguage } from "@/lib/languages";
import type { Language } from "@/types/quiz";
import { DownloadMenu } from "@/components/curriculum/DownloadMenu"; // [2026-10-23]: descargar las fichas del tema
import { BackLink } from "@/components/shared/BackLink"; // [2026-10-24]: enlace «Volver» único (recuerda filtros)
import { listCurriculum } from "@/lib/curriculum-api";
import { languageLabel } from "@/lib/languages";
import { fmt, getDictionary, plural } from "@aula/shared-i18n";
import { getLocale } from "@/lib/i18n-server";
import { ResourcePreview } from "@/components/curriculum/ResourcePreview";
import { PhraseCarousel } from "@/components/curriculum/PhraseCarousel"; // [2026-11-22]: frases (y vocabulario) en carrusel
import { PhraseList } from "@/components/curriculum/PhraseList";
import { PronunciationItemsTable } from "@/components/curriculum/PronunciationItemsTable"; // [2026-11-27]: pronunciación en la tabla «Cuándo se usa» (diseño de la ficha del fonema) // [2026-11-22]: lista de frases con audio, IPA y traducción
import { VOCAB_GRID, VocabularyCard } from "@/components/curriculum/VocabularyCard"; // [2026-11-28]: tarjeta de vocabulario compartida con Gestión
import { backLabel, KINDS, withArticle, type CurriculumItem, type CurriculumItemKind, type ExampleContent, type VocabularyContent } from "@/types/curriculum";
import { TopicTitle } from "@/components/language/TopicTitle"; // [2026-10-19]: tema en el idioma estudiado con IPA, audio y traducción
// [Página /resources/tema]: todas las fichas de un tema (idioma + nivel) — vocabulario con emoji/imagen y audio de pronunciación | [Patrón]: Container (RSC) + Presentational (ResourcePreview) | [Principio]: SRP + DRY | [Paradigma]: Declarativo
// [Rendimiento]: una sola consulta filtrada por tema (máx. 100); solo los botones 🔊 se hidratan en el cliente

export const metadata: Metadata = { title: "Tema de estudio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic"; // Depende de la sesión (cookies)

interface SearchParams {
  topic?: string;
  language?: string;
  level?: string;
  kind?: string;
}

export default async function TopicPage(props: { searchParams: Promise<SearchParams> }) {
  const [sp, locale] = await Promise.all([props.searchParams, getLocale()]);
  const t = getDictionary(locale).resources;
  // [2026-11-27 · pedido del usuario «debe tener el mismo diseño que /resources/fonema»]: un tema de Pronunciación que es un sonido del alfabeto («/ɑ̃/ · temps»)
  //   abre la ficha del fonema (PhonemeSheet, el diseño original) en vez de la lista genérica | `redirect` (Next.js): respuesta 307 desde el RSC
  // [2026-11-28]: también un tema «/ɐ̃w̃/ · pão» que no está en el alfabeto → la ficha se arma con sus registros (BD) en /resources/fonema
  const symbol = sp.kind === "pronunciation" && sp.topic && isLanguage(sp.language) ? (findPhoneme(sp.language as Language, sp.topic)?.symbol ?? /^\/([^/]+)\//.exec(sp.topic.trim())?.[1]) : undefined;
  if (symbol) redirect(phonemeHref(sp.language as Language, symbol));
  const kind = KINDS.includes(sp.kind as CurriculumItemKind) ? (sp.kind as CurriculumItemKind) : undefined; // Valida contra el SSOT

  let items: CurriculumItem[] = [];
  let loadError: string | null = null;
  if (sp.topic) {
    try {
      const res = await listCurriculum({ topic: sp.topic, language: sp.language, level: sp.level, kind, status: "approved", limit: 100 });
      items = res.data;
    } catch (err) {
      loadError = err instanceof Error ? err.message : String(err);
    }
  }
  // [Orden]: vocabulario primero (fichas), luego el resto por tipo | `toSorted` no se usa (compatibilidad) → copia + sort
  const ordered = [...items].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  const cards = ordered.filter((it) => it.kind === "vocabulary");
  // [Frases · 2026-11-22]: en carrusel (una a la vez con IPA, traducción y audio) | el resto de tipos sigue como texto seguido
  const phrases = ordered.filter((it) => it.kind === "example");
  const sounds = ordered.filter((it) => it.kind === "pronunciation"); // [2026-11-27]: tabla, no el diseño antiguo
  const rest = ordered.filter((it) => it.kind !== "vocabulary" && it.kind !== "example" && it.kind !== "pronunciation");
  // [phraseRows]: mismas filas para el carrusel y la lista | [Principio]: DRY
  const phraseRows = phrases.map((it) => {
    const c = it.content as unknown as ExampleContent; // `as unknown as` (TS): contenido JSON del tipo «example»
    return { id: it.id, text: c.text, translationEs: c.translationEs, romanization: c.romanization };
  });

  return (
    <div className="fade-in w-full space-y-5 py-4">
      {/* [Volver · 2026-10-24]: el MISMO BackLink que el resto (antes «← Todos los temas») · `memo` → regresa al tipo/idioma/nivel filtrados */}
      {/* [Texto por tipo · 2026-10-24]: «Volver a vocabulario», «Volver a pronunciación»… (BACK_LABEL, SSOT) · sin tipo → texto genérico traducido */}
      <BackLink href={`/resources?${new URLSearchParams(Object.entries({ language: sp.language, level: sp.level, kind }).filter((e): e is [string, string] => Boolean(e[1])))}`} memo="resources">
        {kind ? backLabel(kind) : t.back}
      </BackLink>

      <header className="flex items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-tone-brand-soft text-tone-brand">
          <KindIcon kind={kind} className="size-8" />
        </span>
        <div className="min-w-0">
          <h1 className="title-page">{sp.topic ?? t.title}</h1>
          {sp.topic && sp.language && <TopicTitle topic={sp.topic} language={sp.language} className="mt-1" />}
          <p className="mt-1 text-muted-foreground">
            {fmt(t.topicSubtitle, { language: sp.language ? languageLabel(sp.language) : "—", level: sp.level ?? "—", count: plural(locale, items.length, t.count) })}
          </p>
        </div>
        {/* [Descargar · 2026-10-23]: el estudiante descarga las fichas publicadas del tema (NestJS filtra a aprobadas) */}
        {items.length > 0 && (
          <div className="ml-auto">
            <DownloadMenu filters={{ topic: sp.topic, language: sp.language, level: sp.level, kind, status: "approved" }} />
          </div>
        )}
      </header>

      {loadError && (
        <p role="alert" className="rounded-lg border border-tone-danger-line bg-tone-danger-soft p-4 text-tone-danger">
          {fmt(t.loadError, { error: loadError })}
        </p>
      )}

      {!loadError && ordered.length === 0 ? (
        <p role="status" className="surface p-10 text-center text-muted-foreground">
          {t.empty}
        </p>
      ) : (
        <>
          {/* [Vocabulario en carrusel · 2026-11-22]: una palabra a la vez (como las frases) ENCIMA de las tarjetas, que se conservan */}
          {cards.length > 1 && (
            <PhraseCarousel
              label={`Vocabulario de ${sp.topic ?? "este tema"}`}
              language={cards[0]!.language}
              phrases={cards.map((it) => {
                const c = it.content as unknown as VocabularyContent; // `as unknown as` (TS): contenido JSON del tipo «vocabulary»
                return { id: it.id, text: withArticle(it.language, c.lemma, c.article) /* [Fix 2026-11-25 · «die die Katze»]: el lema ya puede traer el artículo → `withArticle` (types/curriculum) no lo repite */, translationEs: c.translationEs, romanization: c.romanization };
              })}
            />
          )}
          {/* [Fichas]: SOLO el vocabulario va en tarjetas (imagen/emoji, palabra, IPA, traducción, ejemplos y audio) */}
          {cards.length > 0 && (
            // [2026-11-28]: tarjeta común (VocabularyCard) → Gestión › Ver detalle usa la MISMA | [Principio]: DRY
            <ul {...VOCAB_GRID}>
              {cards.map((it) => <VocabularyCard key={it.id} item={it} hideAnswers />)}
            </ul>
          )}
          {phraseRows.length > 0 && (
            <>
              <PhraseCarousel label={`Frases de ${sp.topic ?? "este tema"}`} language={phrases[0]!.language} phrases={phraseRows} />
              {/* [Lista · 2026-11-22]: todas las frases con audio, IPA y traducción debajo del carrusel (estilo lección) */}
              <PhraseList label="Todas las frases" language={phrases[0]!.language} phrases={phraseRows} />
            </>
          )}
          {sounds.length > 0 && <PronunciationItemsTable items={sounds} />}
          {/* [2026-11-06 · Sin tarjetas]: reglas de gramática, frases y demás → texto seguido de lectura (uno debajo de otro, separados por una línea) */}
          {/* [2026-11-09]: ejercicios (cortos) en DOS columnas desde md → sin tanto espacio en blanco; el resto sigue en una */}
          {rest.length > 0 && rest.every((it) => it.kind === "exercise") ? (
            <ol className="grid gap-4 md:grid-cols-2">
              {rest.map((it, i) => (
                <li key={it.id} className="surface flex gap-3 p-4" lang={it.language}>
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-tone-brand-soft text-sm font-bold text-tone-brand">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <ResourcePreview kind={it.kind} content={it.content} language={it.language} level={it.level} hideAnswers />
                  </div>
                </li>
              ))}
            </ol>
          ) : rest.length > 0 && (
            <div className="surface divide-y divide-border px-5">
              {rest.map((it) => (
                <article key={it.id} className="py-5" lang={it.language}>
                  <ResourcePreview kind={it.kind} content={it.content} language={it.language} level={it.level} hideAnswers />
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
