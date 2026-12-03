import { ArrowUpDown, BookOpen, CircleCheck, CircleHelp, CircleX, GraduationCap, Lightbulb, MessageCircle, MessageSquareQuote, Minus, Plus, Puzzle, SlidersHorizontal, SquareTerminal, TriangleAlert, Volume1, type LucideIcon } from "lucide-react"; // [2026-10-23]: iconos SVG uniformes (antes emojis)
import { Fragment, type ReactNode } from "react"; // `Fragment` (React): pieza + conector sin nodo extra
import { MouthMedia } from "@/components/curriculum/MouthMedia"; // [2026-11-14]: imagen o video de la boca en «Cómo se pronuncia»
import {
  EXERCISE_TYPE_LABEL,
  withArticle,
  type ContentByKind,
  type VisualFields,
  type CurriculumItemKind,
  type ExampleValue,
  GRAMMAR_MODE_LABEL,
  type GrammarForm,
  type GrammarFormType,
  type GrammarFormulaPart,
  type GrammarMode,
  type GrammarRuleContent,
  grammarModeOf,
  type IpaValue,
  tableExamples,
  exampleTables,
  type GrammarExample,
  VISIBLE_TABLES,
  expandAnswers,
} from "@/types/curriculum";
import { MoreTablesDialog } from "@/components/curriculum/MoreTablesDialog"; // [2026-11-25]: tablas a partir de la 7.ª en un modal
import { Answers, MoreExamplesButton } from "@/components/curriculum/MoreExamplesButton"; // [2026-11-24]: «+» → modal con más ejemplos de la modalidad (respuestas corta y larga)
import { ARTICLE_IPA_COLOR, splitArticleIpa } from "@aula/shared-schemas"; // [2026-11-10]: IPA del artículo aparte y en otro color
import { ExercisePractice } from "@/components/curriculum/ExercisePractice"; // [2026-11-18]: ejercicio para resolver (estudiante)
import { ColoredSentence, ColorLegend, FormulaCell, RuleInContext } from "@/components/curriculum/RuleFormula"; // [2026-11-25]: fórmula por colores (Cartilla) y la regla en contexto
import { sentenceParts } from "@/lib/sentence-parts"; // [2026-11-28]: ¿el idioma tiene heurística de colores? (lectura con colores)
import { ruleItems } from "@/lib/rule-items"; // [2026-11-25]: usos por ítems
import { CopyButton } from "@/components/curriculum/CopyButton"; // [2026-11-23 · diseño 12]: «Acciones» del corpus (copiar la oración)
import { SpeakButton } from "@/components/curriculum/SpeakButton"; // [Audio]: pronunciación con la voz del navegador (única pieza cliente)
import { IpaTextHost } from "@/components/language/IpaTextHost"; // [Sprint 8.4]: IPA automático UK/US cuando la ficha no trae transcripción
import { WordLookupHost } from "@/components/language/WordLookupHost"; // [Sprint 10.4]: diccionario al pulsar una palabra de los ejemplos
// [ResourcePreview]: muestra el CONTENIDO de un recurso como lo verá el estudiante (ficha de palabra, regla, ejercicio…) | [Patrón]: Strategy (un renderizador por tipo) + Registry | [Principio]: OCP (nuevo tipo = nueva entrada) + SRP | [Paradigma]: Funcional + Declarativo
// [Tecnología]: componente sin estado ni hooks → funciona como Server Component (listado/detalle) y dentro de Client Components (vista previa en vivo del formulario)

// [Say]: botón de audio solo si se conoce el idioma (en el formulario y en /resources) | [Principio]: DRY
function Say({ text, lang, slow, variant }: { text?: string; lang?: string; slow?: boolean; variant?: string }) {
  if (!lang || !text) return null;
  return <SpeakButton text={text} lang={lang} slow={slow} variant={variant} label={`${slow ? "Escuchar despacio" : "Escuchar"} «${text}»`} />;
}

// [Ejemplos]: lista de frases con traducción | reutilizada por vocabulario y reglas | [Principio]: DRY
// `ruleWords` (2026-11-14): en pronunciación resalta solo las palabras del sonido (antes salían las marcas «aprender» del usuario, p. ej. «I», «some»)
// `cards` (2026-11-23): pronunciación → cada frase en su tarjeta (audio · frase con la palabra clave resaltada · IPA · traducción) en vez de la lista apretada
function Examples({ items, lang, ruleWords, cards = false }: { items?: ExampleValue[]; lang?: string; ruleWords?: string[]; cards?: boolean }) {
  if (!items?.length) return null; // `?.` (ES2020): tolera contenido antiguo sin ejemplos
  return (
    <ul className={cards ? "mt-1 space-y-2" : "mt-2 space-y-1 border-l-2 border-tone-brand-line pl-3 type-meta"}>
      {items.map((ex, i) => (
        <li key={i} className={cards ? "space-y-1 rounded-xl border border-border bg-card p-3 text-sm" : undefined}>
          <Say text={ex.text} lang={lang} /> <WordLookupHost text={ex.text} language={lang} className="font-medium" ruleWords={ruleWords} />
          {ex.romanization && <span className="text-muted-foreground"> · {ex.romanization}</span>}
          {/* [IPA de la frase · 2026-10-23]: pronunciación escrita bajo cada ejemplo; si el ejemplo no trae traducción, también la traducción automática */}
          {ex.ipa ? (
            <span lang={`${lang ?? "en"}-fonipa`} className="block font-mono text-muted-foreground">/{ex.ipa}/</span>
          ) : (
            lang && lang !== "es" && (
              <span className="block">
                <IpaTextHost text={ex.text} language={lang} ipaOnly withTranslation={!ex.translationEs} />
              </span>
            )
          )}
          {ex.translationEs && <span className="block text-muted-foreground">{ex.translationEs}</span>}
        </li>
      ))}
    </ul>
  );
}

// [GrammarSection · 2026-10-23]: sección con icono, nombre y tono (espejo de <aula-grammar-section> de Angular) | `tone`: borde + fondo + texto de la paleta de marca
function GrammarSection({ icon: Icon, title, tone, children }: { icon: LucideIcon; title: string; tone: string; children: ReactNode }) {
  return (
    <section className={`overflow-hidden rounded-xl border bg-card ${tone.split(" ")[0]}`}>
      <h4 className={`flex items-center gap-1.5 border-b px-3 py-1.5 title-overline ${tone}`}>
        <Icon aria-hidden className="size-3.5" /> {title}
      </h4>
      <div className="px-3 py-2">{children}</div>
    </section>
  );
}

// [Ipa]: transcripción + variante regional (la variante siempre visible: no hay pronunciación "universal")
// [Legibilidad]: tamaño base, peso semibold y fondo suave → la pronunciación escrita destaca en la ficha | `lang="und-fonipa"` (BCP 47): el lector de pantalla la trata como transcripción fonética
// [2026-11-10]: «der Hund» → /deːɐ̯/ (color del artículo) + /ˈhʊnt/ en barras separadas (IA, importado o manual: se decide al mostrar)
function Ipa({ ipa, text, lang }: { ipa?: IpaValue; text?: string; lang?: string }) {
  if (!ipa?.value) return null;
  const parts = splitArticleIpa(ipa.value, text, lang ?? "");
  return (
    <span className="mt-1 inline-flex flex-wrap items-center gap-1.5">
      <span lang="und-fonipa" className="rounded-md bg-tone-brand-soft px-2 py-0.5 font-mono text-base font-semibold tracking-wide text-tone-brand">
        {parts ? (
          <>
            <span style={{ color: ARTICLE_IPA_COLOR }} title="Artículo">/{parts[0]}/</span> /{parts[1]}/
          </>
        ) : (
          ipa.value
        )}
      </span>
      <span className="badge bg-muted px-1.5 py-0 text-[10px] text-muted-foreground">{ipa.variant}</span>
    </span>
  );
}

// [EnIpa · 2026-10-23]: una sola regla de IPA para vocabulario y pronunciación | [Principio]: DRY | [Patrón]: Strategy por idioma
function EnIpa({ text, lang, ipa, shown }: { text: string; lang?: string; ipa?: IpaValue; shown?: string }) {
  if (lang === "en" || !ipa?.value)
    return (
      <span className="mt-1 block text-sm">
        <IpaTextHost text={text} language={lang ?? "en"} ipaOnly withSwitch fallback={<Ipa ipa={ipa} text={shown} lang={lang} />} />
      </span>
    );
  return <Ipa ipa={ipa} text={shown ?? text} lang={lang} />;
}

// [WordIpa · 2026-10-24]: IPA de una palabra de la ficha de fonema — la escrita por el docente/IA o, si falta, la calculada (espeak-ng vía IpaTextHost) | [Principio]: DRY (reutiliza EnIpa)
function WordIpa({ text, lang, ipa, variant }: { text: string; lang?: string; ipa?: string; variant?: string }) {
  const value = ipa?.trim() ? `/${ipa.trim().replace(/^\/|\/$/g, "")}/` : ""; // Barras normalizadas: «hɒt» y «/hɒt/» se ven igual
  return <EnIpa text={text} lang={lang} ipa={value ? { value, variant: variant ?? lang ?? "" } : undefined} />;
}

// [GrammarRuleSheet · 2026-11-19 · ampliada 2026-11-20]: ficha COMPLETA de una regla gramatical con el diseño docs/12_actividades_ficha_de_gramática
// Bloques: competencia MCER + descriptor + título + explicación · foco pedagógico (interferencia L1) · fórmula canónica (bloque oscuro con prótasis ➔ apódosis)
// · estructuras afirmativa / negativa / interrogativa · corpus fonológico (modalidad, oración, IPA, traducción, audio) · reactivos LMS
// [Datos]: solo el contenido guardado del recurso y su nivel → un bloque sin datos no se pinta (nada quemado); las reglas antiguas (título, fórmula, ejemplos) se ven igual que antes
// [Patrón]: Presentational (sin estado → vale en RSC y en cliente) + Lookup Table (FORM_META, MODE_ICON) | [Principio]: SRP + DRY (Say, IpaTextHost, WordLookupHost)
// [A11y]: encabezados por bloque, tabla con <th scope>, `lang` en las oraciones, error/correcto con icono + texto (no solo color) · [Tema]: solo tokens (bg-foreground/text-background para el bloque «terminal»)
const FORM_META: ReadonlyArray<{ key: GrammarFormType; title: string; tag: string; sign: string; tone: string; realityLabel: string }> = [
  { key: "affirmative", title: "Estructura afirmativa", tag: "Standard", sign: "+", tone: "bg-tone-info-soft text-tone-info", realityLabel: "Realidad actual" },
  { key: "negative", title: "Estructura negativa", tag: "Contracción", sign: "–", tone: "bg-tone-danger-soft text-tone-danger", realityLabel: "Realidad actual" },
  { key: "interrogative", title: "Estructura interrogativa", tag: "Inversión Q", sign: "?", tone: "bg-tone-brand-soft text-tone-brand", realityLabel: "Intención pragmática" },
];
// [2026-11-25]: + iconos/tonos de las 4 respuestas (✓ positiva · ✗ negativa) → el tipo de oración se lee por texto + icono, no solo por color
const MODE_ICON: Readonly<Record<GrammarMode, LucideIcon>> = { affirmative: Plus, negative: Minus, interrogative: CircleHelp, short_yes: CircleCheck, short_no: CircleX, long_yes: CircleCheck, long_no: CircleX, modal: SlidersHorizontal, inversion: ArrowUpDown };
const MODE_TONE: Readonly<Record<GrammarMode, string>> = {
  affirmative: "bg-tone-info-soft text-tone-info",
  negative: "bg-tone-danger-soft text-tone-danger",
  interrogative: "bg-tone-brand-soft text-tone-brand",
  short_yes: "bg-tone-success-soft text-tone-success",
  short_no: "bg-tone-warning-soft text-tone-warning",
  long_yes: "bg-tone-success-soft text-tone-success",
  long_no: "bg-tone-warning-soft text-tone-warning",
  modal: "bg-tone-warning-soft text-tone-warning",
  inversion: "bg-muted text-foreground",
};
const slashes = (ipa: string) => `/${ipa.trim().replace(/^\/|\/$/g, "")}/`; // «hɒt» y «/hɒt/» se ven igual | Función pura

// [formulaTone · 2026-11-24 · Cartilla de tiempos verbales]: color de cada pieza de la fórmula como en la Cartilla — sujeto azul · auxiliar naranja · «not» rojo ·
// verbo verde · complemento gris · «?» morado (el texto de la pieza se ve siempre: el color solo agrupa) | `auxiliar` va antes que `verbo` («verbo auxiliar») | Función pura
export const formulaTone = (piece: string): string =>
  /^\s*(not|n't)\s*$/i.test(piece) ? "text-tone-danger"
    : /auxiliar|auxiliary|\b(do|does|did|will|have|has|be|am|is|are)\b/i.test(piece) ? "text-tone-warning"
    : /sujeto|subject|pronombre|pronoun/i.test(piece) ? "text-tone-info"
    : /verbo|verb/i.test(piece) ? "text-tone-success"
    : /complemento|complement|objeto|object/i.test(piece) ? "text-muted-foreground"
    : /^\s*[?？]\s*$/.test(piece) ? "text-tone-brand"
    : "text-primary";

// [ColoredFormula]: «Sujeto + verbo auxiliar + not + …» → cada pieza con su color y «+» neutros | [Principio]: DRY (tarjetas de estructura)
function ColoredFormula({ pattern }: { pattern: string }) {
  const pieces = pattern.split(/\s\+\s/);
  return (
    <p className="rounded-lg bg-muted px-3 py-2 font-mono text-sm font-semibold">
      {pieces.map((piece, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden className="text-muted-foreground"> + </span>}
          <span className={formulaTone(piece)}>{piece}</span>
        </Fragment>
      ))}
    </p>
  );
}

// [structureParts · 2026-11-23]: «a/an + sustantivo singular» → piezas de la fórmula (una caja por término, «+» entre ellas) | `split` con espacios alrededor del «+» | Función pura
export const structureParts = (structure?: string): GrammarFormulaPart[] =>
  (structure ?? "").split(/\s\+\s/).map((t) => t.trim()).filter(Boolean).map((pattern) => ({ pattern }));

// [keyTerms · 2026-11-26]: palabras FIJAS de la regla = las de sus fórmulas que también aparecen en sus ejemplos («Subject + shall + verb» y «You shall come…» → «shall»)
//   → descarta los marcadores del molde («Sujeto», «verbo») sin listas a mano | Función pura (exportada → testeable) | [Paradigma]: Funcional
export function keyTerms(c: GrammarRuleContent): string[] {
  // [Fix 2026-11-27 · «que las palabras que explica la regla salgan resaltadas»]: + las palabras entre paréntesis o comillas del título y la explicación
  //   («Los verbos auxiliares (do, does, did)», «'do'») y el corpus incluye la LECTURA (antes solo los ejemplos: sin tablas no se resaltaba nada)
  const named = `${c.title} ${c.explanationEs ?? ""}`.match(/\(([^)]+)\)|['‘’"“”«]([^'‘’"“”»]{1,20})['‘’"“”»]/gu)?.join(" ") ?? ""; // `match` con /g (JS): todos los grupos
  const patterns = [c.structure, named, ...(["affirmative", "negative", "interrogative"] as const).map((k) => c.forms?.[k]?.pattern)].filter(Boolean).join(" ");
  const examples = ` ${[...(c.examples ?? []).map((e) => e.text), c.reading?.text ?? ""].join(" ").toLowerCase()} `;
  const tokens = patterns.toLowerCase().match(/[\p{L}']+/gu) ?? []; // `\p{L}` (Unicode RegExp): letras de cualquier idioma
  return [...new Set(tokens)].filter((t) => t.length > 1 && new RegExp(`(?<![\\p{L}'])${t}(?![\\p{L}'])`, "u").test(examples)); // `t` solo trae letras y «'» → seguro en la RegExp
}

// [highlightSegments · 2026-11-26]: texto → trozos marcados (hit) o no; usa «**…**» si la IA los puso y si no, los términos | Función pura
export function highlightSegments(text: string, terms: ReadonlyArray<string>): Array<{ text: string; hit: boolean }> {
  if (text.includes("**")) return text.split("**").map((t, i) => ({ text: t, hit: i % 2 === 1 })).filter((s) => s.text); // Impares = dentro de ** **
  if (!terms.length) return [{ text, hit: false }];
  const esc = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length); // Escapa metacaracteres · más largos primero
  const re = new RegExp(`(?<![\\p{L}'])(${esc.join("|")})(?![\\p{L}'])`, "giu"); // Palabra completa, sin importar mayúsculas
  return text.split(re).map((t, i) => ({ text: t, hit: i % 2 === 1 })).filter((s) => s.text);
}

// [RuleReading · 2026-11-25 · pedido del usuario «un texto aplicando la regla gramatical»]: lectura en el idioma con audio y traducción plegable (<details> nativo)
// `whitespace-pre-line`: respeta los saltos del texto | [Patrón]: Presentational (RSC) | [Principio]: SRP
function RuleReading({ reading, lang, terms = [] }: { reading: { title?: string; text: string; translationEs?: string }; lang?: string; terms?: ReadonlyArray<string> }) {
  // Oraciones del texto sin las marcas «**» | `split` con lookbehind (ES2018): corta tras . ! ?
  const sentences = reading.text.replace(/\*\*/g, "").split(/(?<=[.!?])\s+/).filter(Boolean);
  const colored = sentences.some((t) => sentenceParts(t, lang)); // ¿Hay heurística de colores para este idioma?
  return (
    <section aria-labelledby="rule-reading-h" className="space-y-3 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id="rule-reading-h" className="flex items-center gap-2 font-bold"><BookOpen aria-hidden className="size-5 text-primary" /> Lectura: la regla en un texto{reading.title ? ` · ${reading.title}` : ""}</h4>
        <Say text={reading.text.replace(/\*\*/g, "").slice(0, 600)} lang={lang} />
      </div>
      {/* [2026-11-28 · pedido del usuario «las oraciones de la lectura con TODOS los colores y en el orden de la oración»]: cada oración con los colores de la fórmula
          (ColoredSentence, la MISMA de «La regla en contexto») + leyenda · idiomas sin colores → resaltado de los términos de la regla (como antes) */}
      {colored && <ColorLegend />}
      <p lang={lang} className="whitespace-pre-line text-lg leading-relaxed">
        {colored
          ? sentences.map((t, i) => <Fragment key={i}>{i > 0 && " "}<ColoredSentence text={t} lang={lang} fallback={t} /></Fragment>)
          : highlightSegments(reading.text, terms).map((seg, i) => (seg.hit ? <mark key={i} className="rounded bg-tone-brand-soft px-0.5 font-semibold text-tone-brand">{seg.text}</mark> : <Fragment key={i}>{seg.text}</Fragment>))}
      </p>
      {reading.translationEs && (
        <details className="rounded-lg bg-muted/40 p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Ver traducción</summary>
          <p lang="es" className="mt-2 whitespace-pre-line text-muted-foreground">{reading.translationEs.replace(/\*\*/g, "")}</p>
        </details>
      )}
    </section>
  );
}

function GrammarRuleSheet({ c, lang, level }: { c: GrammarRuleContent; lang?: string; level?: string }) {
  // [Estructura GENERAL · 2026-11-23 · diseño 12]: TODA regla muestra fórmula por piezas + estructuras afirmativa · negativa · interrogativa
  // Las reglas antiguas (sin `formula.parts` ni `forms`) se completan con SUS datos: piezas = la fórmula `structure` partida por «+»;
  // cada estructura = la guardada o el primer ejemplo de esa modalidad (grammarModeOf) → nada inventado, solo se reorganiza lo que hay en BD
  const forms = FORM_META.flatMap((meta) => {
    const stored = c.forms?.[meta.key];
    if (stored?.pattern?.trim()) return [{ meta, form: stored }];
    const ex = c.examples?.find((e) => grammarModeOf(e) === meta.key); // `find` (ES2015): primer ejemplo de esa modalidad
    const pattern = meta.key === "affirmative" ? c.structure : undefined; // La fórmula guardada describe la forma afirmativa
    return ex || pattern ? [{ meta, form: { pattern, example: ex?.text, descriptionEs: ex?.translationEs ? `→ ${ex.translationEs}` : undefined } as GrammarForm }] : [];
  });
  const exp = ruleItems(c.explanationEs ?? "");
  const whatIs = c.whatIsEs || ""; // [2026-11-27 · «Explicación (en español) no se ve»]: «¿Qué es?» solo con su campo; la explicación va COMPLETA en su tarjeta
  const inter = c.interference;
  const hasInter = Boolean(inter?.incorrect?.trim() || inter?.correct?.trim());
  return (
    <article className="space-y-5">
      {/* ── Competencia + descriptor + foco pedagógico ── */}
      <div className={`grid gap-4 ${hasInter ? "lg:grid-cols-[2fr_1fr]" : ""}`}>
        <header className="space-y-3 rounded-xl border border-border bg-card p-5">
          <p className="flex flex-wrap items-center justify-between gap-2">
            <span className="badge bg-tone-brand-soft text-tone-brand">
              <GraduationCap aria-hidden className="size-3.5" /> Competencia operativa CEFR / MCER{level ? ` ${level}` : ""}
            </span>
            {c.descriptor && <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">{c.descriptor}</span>}
          </p>
          <h3 className="text-xl font-extrabold leading-tight">{c.title}</h3>
          {/* [2026-11-26 · pedido del usuario «cambie de lugar el USO con el ¿Qué es?»]: la cabecera abre con «¿Qué es?»; «Uso» pasa a las tarjetas de abajo */}
          {whatIs && (
            <div className="space-y-1">
              <p className="title-overline flex items-center gap-1.5 text-tone-brand"><CircleHelp aria-hidden className="size-4" /> ¿Qué es?</p>
              {/* [2026-11-25 · «los usos listados por ítems»]: texto de la BD partido en ítems (ruleItems, función pura compartida con Pronunciación) */}
              <ul className="space-y-1.5">
                {ruleItems(whatIs).map((r) => (
                  <li key={r} className="flex gap-2 leading-relaxed text-muted-foreground"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-tone-brand" />{r}</li>
                ))}
              </ul>
            </div>
          )}
        </header>
        {hasInter && inter && (
          <aside aria-label="Foco pedagógico crítico" className="space-y-3 rounded-xl border border-tone-warning-line bg-tone-warning-soft p-4">
            <h4 className="flex items-start gap-2">
              <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-tone-warning" />
              <span>
                <span className="title-overline block text-tone-warning">Foco pedagógico crítico</span>
                <span className="font-bold">Interferencia L1 (Español)</span>
              </span>
            </h4>
            {inter.explanationEs && <p className="text-sm text-foreground/80">{inter.explanationEs}</p>}
            {inter.incorrect && (
              <p lang={lang} className="flex gap-2 rounded-lg border border-tone-danger-line bg-card p-2.5 text-sm">
                <CircleX aria-hidden className="mt-0.5 size-4 shrink-0 text-tone-danger" />
                <span>
                  <s className="font-semibold text-tone-danger">“{inter.incorrect}”</s>
                  <span lang="es" className="block text-xs text-muted-foreground">Error</span>
                </span>
              </p>
            )}
            {inter.correct && (
              <p lang={lang} className="flex gap-2 rounded-lg border border-tone-info-line bg-card p-2.5 text-sm">
                <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-tone-info" />
                <span>
                  <span className="font-semibold">“{inter.correct}”</span>
                  <span lang="es" className="block text-xs text-muted-foreground">Correcto</span>
                </span>
              </p>
            )}
            {inter.mnemonic && (
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                Fórmula nemotécnica recomendada: <span className="rounded-md bg-card px-2 py-1 font-mono font-semibold text-foreground">{inter.mnemonic}</span>
              </p>
            )}
          </aside>
        )}
      </div>

      {/* ── ¿Qué es? · Cómo se usa · Cuándo se aplica · 2026-11-25 · pedido del usuario (modelo Lingolia) ──: tres tarjetas con los textos de la BD (solo las que tienen datos) */}
      {(() => {
        // [2026-11-25 · «no agregó ¿Qué es? · Cómo · Cuándo»]: reglas guardadas sin los campos nuevos → se ordenan SUS datos de la BD:
        //   ¿Qué es? = 1.er ítem de la explicación · ¿Cómo se usa? = fórmula + para qué sirve cada estructura · ¿Cuándo se aplica? = el resto de la explicación
        const how = [c.structure && `Fórmula: ${c.structure}.`, ...(["affirmative", "negative", "interrogative"] as const).map((k) => c.forms?.[k]?.descriptionEs)].filter(Boolean).join(" ");
        const about = [
          { k: "use", title: "Explicación", Icon: Lightbulb, text: exp.join(" ") }, // [2026-11-27]: el campo obligatorio «Explicación (en español)» siempre visible y entero
          { k: "how", title: "¿Cómo se usa?", Icon: Lightbulb, text: c.howToUseEs || how },
          { k: "when", title: "¿Cuándo se aplica?", Icon: CircleCheck, text: c.whenToUseEs },
        ].filter((b) => b.text?.trim());
        return about.length ? (
          <div className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
            {about.map(({ k, title, Icon, text }) => (
              <section key={k} aria-label={title} className="space-y-2 rounded-xl border border-border bg-card p-4">
                <h4 className="flex items-center gap-2 font-bold"><Icon aria-hidden className="size-5 text-primary" /> {title}</h4>
                <ul className="space-y-1.5 text-sm">
                  {ruleItems(text ?? "").map((r) => (
                    <li key={r} className="flex gap-2 leading-relaxed text-muted-foreground"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-tone-brand" />{r}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : null;
      })()}

      {/* ── Lectura · 2026-11-25 · pedido del usuario «un texto aplicando la regla gramatical» ──: texto de la BD en el idioma (con audio)
          y su traducción plegable (<details>, nativo) | `whitespace-pre-line`: respeta los saltos del texto */}
      {/* [2026-11-25]: sin «reading» guardado → el texto se arma con las oraciones afirmativas de la propia regla (BD), una tras otra */}
      {(() => {
        const reading = c.reading?.text?.trim() ? c.reading : (() => {
          const aff = (c.examples ?? []).filter((e) => grammarModeOf(e) === "affirmative");
          return aff.length >= 2 ? { title: undefined, text: aff.map((e) => e.text.trim()).join(" "), translationEs: aff.map((e) => e.translationEs?.trim()).filter(Boolean).join(" ") } : null;
        })();
        return reading ? <RuleReading reading={reading} lang={lang} terms={keyTerms(c)} /> : null;
      })()}

      {/* ── Fórmula canónica maestra · 2026-11-27 · pedido del usuario «en gramática SIEMPRE con esa estructura» (diseño 12_actividades_ficha_de_gramática) ──
          Bloques = `formula.parts` de la BD (prótasis/apódosis…); reglas antiguas sin ellos → un bloque con SU fórmula `structure` (nada inventado)
          `md:grid-cols-[1fr_auto_1fr]` (Tailwind): bloque · «+ causa ➔ efecto» · bloque | [Patrón]: Presentational + Fallback | [Principio]: DRY (ColoredFormula) */}
      {(() => {
        const parts = c.formula?.parts?.filter((p) => p.pattern?.trim()) ?? [];
        const blocks = parts.length ? parts : c.structure?.trim() ? [{ label: "Estructura", tense: undefined, pattern: c.structure, noteEs: c.forms?.affirmative?.descriptionEs }] : [];
        if (!blocks.length) return null;
        return (
          <section aria-labelledby="canon-formula-h" className="space-y-4 rounded-xl border border-tone-brand-line bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 id="canon-formula-h" className="flex items-center gap-2 font-bold"><SquareTerminal aria-hidden className="size-5 text-tone-brand" /> Fórmula canónica maestra</h4>
              {c.formula?.pattern && <span className="badge bg-tone-brand-soft font-mono text-tone-brand normal-case">Pattern: {c.formula.pattern}</span>}
            </div>
            {/* [2026-11-28 · pedido del usuario «más ancho a las cajas, como la de PRÓTASIS»]: los bloques van uno debajo de otro a todo el ancho y solo
                se ponen lado a lado en pantallas anchas (xl) · `items-stretch`: misma altura */}
            {/* [2026-11-30 · pedido del usuario «SUJETO Y AUXILIAR y OBJETO ACUSATIVO con el mismo ancho que RESULTADO»]: con 3 bloques la rejilla de 3 columnas
                dejaba los dos primeros estrechos y el 3.º en otra fila → lado a lado SOLO con 2 bloques; con 3 o más, uno debajo de otro a todo el ancho */}
            <div className={`grid gap-3 ${blocks.length === 2 ? "xl:grid-cols-[1fr_auto_1fr] xl:items-stretch" : ""}`}>
              {blocks.map((p, i) => (
                <Fragment key={i}>
                  <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-4">
                    <p className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      {p.label}
                      {p.tense && <span className="badge bg-card text-muted-foreground normal-case">{p.tense}</span>}
                    </p>
                    <ColoredFormula pattern={p.pattern!} />
                    {p.noteEs && <p className="text-sm text-muted-foreground">{p.noteEs}</p>}
                  </div>
                  {/* Conector entre bloques: «+» y «causa ➔ efecto» (decorativo → aria-hidden) */}
                  {i < blocks.length - 1 && (
                    <span aria-hidden className={`flex items-center justify-center gap-2 self-center text-[10px] font-bold uppercase text-tone-brand ${blocks.length === 2 ? "xl:flex-col xl:gap-1" : ""}`}>
                      <span className="grid size-8 place-items-center rounded-full bg-tone-brand-soft font-mono text-base">+</span>
                      Causa ➔ efecto
                    </span>
                  )}
                </Fragment>
              ))}
            </div>
          </section>
        );
      })()}
      {/* ── Estructuras afirmativa · negativa · interrogativa ── */}
      {forms.length > 0 && (
        <div className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
          {forms.map(({ meta, form }) => (
            <section key={meta.key} aria-label={meta.title} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
              <h4 className="flex items-center gap-2 font-bold">
                <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full font-mono ${meta.tone}`}>{meta.sign}</span>
                <span className="flex-1">{meta.title}</span>
                <span className="badge bg-muted text-muted-foreground">{meta.tag}</span>
              </h4>
              {/* [2026-11-24 · Cartilla]: fórmula con colores por pieza (sujeto · auxiliar · not · verbo · complemento) */}
              {form.pattern && <ColoredFormula pattern={form.pattern} />}
              {form.descriptionEs && <p className="text-sm text-muted-foreground">{form.descriptionEs}</p>}
              {form.example && (
                <blockquote lang={lang} className="rounded-lg border border-border px-3 py-2 italic">
                  “{form.example}”
                </blockquote>
              )}
              {/* [2026-11-24 · Cartilla «Respuesta: fórmula»]: en la interrogativa, la respuesta corta/larga del primer ejemplo que la tenga (BD) */}
              {meta.key === "interrogative" && <Answers ex={c.examples?.find((e) => grammarModeOf(e) === "interrogative" && (e.shortAnswer || e.longAnswer)) ?? {}} lang={lang} />}
              {form.reality && (
                <p className="mt-auto text-xs text-muted-foreground">
                  {meta.realityLabel}: <span className="font-semibold text-tone-danger">{form.reality}</span>
                </p>
              )}
            </section>
          ))}
        </div>
      )}

      {/* ── La regla en contexto · 2026-11-25 · pedido del usuario ──: texto grande con las oraciones de la BD (afirmativas primero) y subrayado donde se aplica la regla */}
      {c.examples?.length ? <RuleInContext sentences={(c.examples.some((e) => grammarModeOf(e) === "affirmative") ? c.examples.filter((e) => grammarModeOf(e) === "affirmative") : c.examples).slice(0, 6).map((e) => e.text)} lang={lang} /> : null}

      {/* ── Corpus fonológico ── [2026-11-25 · «N elementos = N tablas»]: una tabla por grupo `set` (afirmativa · negativa · pregunta de la MISMA situación)
          · reglas antiguas sin `set` → la tabla única de siempre (6 repartidos) · nueva columna «Fórmula» con los colores de la Cartilla */}
      {c.examples?.length ? (() => {
        const rowsAll = expandAnswers(c.examples); // [2026-11-25]: respuestas corta/larga antiguas → filas propias
        const tables = exampleTables(rowsAll) ?? [tableExamples(rowsAll, 7)];
        // [2026-11-25 · pedido del usuario]: hasta VISIBLE_TABLES (6) en la página; las demás en un modal (MoreTablesDialog) con la MISMA tabla
        const renderTable = (rows: GrammarExample[], t: number) => (
          // `overflow-x-auto`: cada tabla se desplaza en móvil sin romper la página
          <div key={t} className="overflow-x-auto border-b border-border last:border-0">
            <table className="w-full text-sm">
              {tables.length > 1 && <caption className="bg-muted/30 px-4 py-2 text-left text-xs font-bold uppercase tracking-wide text-tone-brand">Tabla {t + 1}</caption>}
              <thead className="bg-muted/50 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2">Modalidad</th>
                  <th scope="col" className="px-3 py-2">Oración original</th>
                  <th scope="col" className="px-3 py-2">Transcripción fonética (IPA)</th>
                  <th scope="col" className="px-3 py-2">Traducción pedagógica</th>
                  <th scope="col" className="px-3 py-2">Fórmula</th>
                  <th scope="col" className="px-3 py-2">Audio &amp; TTS</th>
                  <th scope="col" className="px-3 py-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((ex, i) => {
                  const mode = grammarModeOf(ex); // [2026-11-23]: guardada o deducida (pura, testeada)
                  const ModeIcon = MODE_ICON[mode];
                  return (
                    <tr key={i} className="border-b border-border align-top last:border-0">
                      <td className="px-3 py-2.5">
                        <span className={`badge whitespace-nowrap ${MODE_TONE[mode]}`}>
                          <ModeIcon aria-hidden className="size-3.5" /> {GRAMMAR_MODE_LABEL[mode]}
                        </span>
                      </td>
                      <td className="min-w-48 px-3 py-2.5 font-medium">
                        {/* [2026-11-27]: oración con los colores de la fórmula (inglés); otros idiomas → búsqueda de palabras de siempre */}
                        <ColoredSentence text={ex.text} lang={lang} fallback={<WordLookupHost text={ex.text} language={lang} />} />
                        {ex.note && <span className="mt-1.5 block w-fit rounded-md bg-tone-brand-soft px-2 py-0.5 text-[11px] font-normal text-tone-brand">{ex.note}</span>}
                        <Answers ex={ex} lang={lang} />
                      </td>
                      <td className="min-w-40 px-3 py-2.5 font-mono text-xs text-primary">
                        {/* IPA guardada al instante; si falta, la calcula el servidor (espeak-ng) */}
                        {ex.ipa ? <span lang={`${lang ?? "en"}-fonipa`}>{slashes(ex.ipa)}</span> : lang && lang !== "es" ? <IpaTextHost text={ex.text} language={lang} ipaOnly /> : "—"}
                      </td>
                      <td lang="es" className="min-w-40 px-3 py-2.5 text-muted-foreground">{ex.translationEs || "—"}</td>
                      <td className="min-w-56 px-3 py-2.5"><FormulaCell text={ex.text} lang={lang} /></td>
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-1">
                          <Say text={ex.text} lang={lang} />
                          <Say text={ex.text} lang={lang} slow />
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span className="inline-flex items-center gap-1">
                          <CopyButton text={ex.text} label={`Copiar «${ex.text}»`} />
                          <MoreExamplesButton modeLabel={GRAMMAR_MODE_LABEL[mode]} examples={c.examples.filter((e) => grammarModeOf(e) === mode)} lang={lang} />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
        return (
        <section aria-label="Corpus fonológico y ejemplos" className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
            <MessageSquareQuote aria-hidden className="size-5 text-primary" />
            <div className="min-w-0 flex-1">
              <h4 className="font-bold">Corpus fonológico y ejemplos{level ? ` ${level}` : ""}</h4>
              <p className="type-meta text-muted-foreground">
                {tables.length > 1 ? `${tables.length} tablas · cada una con la misma situación en afirmativa, negativa, interrogativa y respuestas corta y larga (positiva y negativa)` : `${Math.min(6, c.examples.length)} de ${c.examples.length} enunciados muestra`} · acentuación primaria (ˈ) y secundaria (ˌ), traducción, fórmula y audio · «+» abre más ejemplos de la modalidad
              </p>
            </div>
            <span className="badge bg-tone-brand-soft text-tone-brand">Notación IPA: visible</span>
          </div>
          {tables.slice(0, VISIBLE_TABLES).map(renderTable)}
          {tables.length > VISIBLE_TABLES && (
            <div className="flex justify-center border-t border-border p-3">
              <MoreTablesDialog count={tables.length - VISIBLE_TABLES}>{tables.slice(VISIBLE_TABLES).map((rows, i) => renderTable(rows, i + VISIBLE_TABLES))}</MoreTablesDialog>
            </div>
          )}
        </section>
        );
      })() : null}


      {/* ── Reactivos LMS ── */}
      {c.items?.length ? (
        <section aria-label="Reactivos derivados de la regla" className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Puzzle aria-hidden className="size-5 text-primary" />
            <h4 className="flex-1 font-bold">Generador automático de reactivos LMS</h4>
            <span className="badge bg-tone-brand-soft text-tone-brand">{c.items.length} {c.items.length === 1 ? "ítem preconfigurado" : "ítems preconfigurados"}</span>
          </div>
          <p className="type-meta text-muted-foreground">Reactivos a partir de esta regla para evaluaciones formativas y cuestionarios interactivos.</p>
          <ol className="space-y-3">
            {c.items.map((it, i) => (
              <li key={i} className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
                <p className="flex flex-wrap justify-between gap-2 text-[11px] font-bold uppercase tracking-wide text-primary">
                  <span>Ítem #{i + 1}{it.type ? ` · ${it.type}` : ""}</span>
                  {it.difficulty && <span className="font-normal normal-case text-muted-foreground">Dificultad: {it.difficulty}</span>}
                </p>
                <p lang={lang}>{it.prompt}</p>
                <p className="flex flex-wrap gap-2 text-xs">
                  {(it.distractors ?? []).map((d, j) => (
                    <span key={j} className="rounded-md border border-border bg-card px-2 py-0.5">Distractor {String.fromCharCode(65 + j)}: {d}</span>
                  ))}
                  {it.answer && <span className="rounded-md bg-tone-info-soft px-2 py-0.5 font-semibold text-tone-info">Clave: {it.answer}</span>}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </article>
  );
}

// `{ [K in Kind]: (c: ContentByKind[K]) => ReactNode }` (TS mapped type): cada renderizador recibe SU forma tipada | [Tipado seguro]
// `lang` (opcional): idioma del recurso → activa los botones de audio
const RENDERERS: { [K in CurriculumItemKind]: (c: ContentByKind[K], lang?: string, compact?: boolean, hideAnswers?: boolean, level?: string) => ReactNode } = {
  vocabulary: (c, lang) => (
    <>
      {/* [Apoyo visual]: imagen adjunta o emoji (decorativos: la palabra ya está escrita debajo → alt vacío / aria-hidden) */}
      {c.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL pequeña embebida en el contenido (next/image no optimiza data URLs)
        <img src={c.image} alt="" loading="lazy" decoding="async" className="mb-2 aspect-square w-full max-w-40 rounded-xl object-cover" />
      ) : (
        c.emoji && (
          <span aria-hidden className="mb-1 block text-5xl leading-none">
            {c.emoji}
          </span>
        )
      )}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {/* [Artículo · 2026-11-02]: «das Obst», «l'eau» junto al sustantivo (el audio sigue diciendo la palabra como antes) */}
        <span className="text-lg font-extrabold">{withArticle(lang ?? "", c.lemma, c.article)}</span>
        <Say text={c.lemma} lang={lang} variant={c.ipa?.variant} />
        <Say text={c.lemma} lang={lang} variant={c.ipa?.variant} slow />
        {c.gender && <span className="text-xs italic text-muted-foreground">{c.gender}</span>}
        {c.partOfSpeech && <span className="badge bg-muted text-muted-foreground">{c.partOfSpeech}</span>}
      </div>
      {/* [IPA · 2026-10-23]: en INGLÉS siempre UK/US con interruptor (antes, al traer IPA de la IA/importación o tras cambiar imagen/emoji, quedaba una sola variante sin interruptor) · otros idiomas: el del docente manda; si falta, <aula-ipa-text> lo calcula (espeak-ng) */}
      <EnIpa text={c.lemma} lang={lang} ipa={c.ipa} shown={withArticle(lang ?? "", c.lemma, c.article)} />
      {c.romanization && <p className="type-meta text-muted-foreground">{c.romanization}</p>}
      {/* [2026-11-05 · Regla de vocabulario]: plural y clasificador en la tarjeta → el sustantivo se estudia como unidad gramatical completa */}
      {(c.plural || c.classifier) && (
        <p className="type-meta text-muted-foreground">
          {c.plural && <>Plural: <span className="font-semibold text-foreground">{c.plural}</span></>}
          {c.classifier && <>Clasificador: <span lang="zh" className="font-semibold text-foreground">{c.classifier}</span></>}
        </p>
      )}
      <p className="mt-1">→ {c.translationEs}</p>
      <Examples items={c.examples} lang={lang} />
    </>
  ),
  // [Regla gramatical · 2026-10-23]: mismo diseño que las fichas de /gramatica (Angular) — portada con el degradado morado y secciones con icono y tono (uso, fórmula, ejemplos)
  // [A11y]: el color nunca va solo (icono + nombre de la sección) · WCAG 1.4.1
  // [2026-11-19]: vista completa (detalle de Gestión, Recursos del estudiante, vista previa) → GrammarRuleSheet · `compact` («Fichas del tema») → la versión breve de siempre
  grammar_rule: (c, lang, compact, _hideAnswers, level) => !compact ? <GrammarRuleSheet c={c} lang={lang} level={level} /> : (
    <article className="space-y-2.5">
      <header className="rounded-xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 px-3 py-2.5 text-white shadow-md shadow-primary/20">
        <p className="font-extrabold leading-tight">{c.title}</p>
      </header>
      {c.structure && (
        <GrammarSection icon={Puzzle} title="Fórmula" tone="border-tone-info-line bg-tone-info-soft text-tone-info">
          <p className="inline-block rounded-lg bg-muted px-2 py-1 font-mono type-meta font-semibold">{c.structure}</p>
        </GrammarSection>
      )}
      <GrammarSection icon={Lightbulb} title="Uso" tone="border-tone-brand-line bg-tone-brand-soft text-tone-brand">
        <p className="line-clamp-6 leading-relaxed">{c.explanationEs}</p>
      </GrammarSection>
      {c.examples?.length ? (
        <GrammarSection icon={MessageCircle} title="Ejemplos" tone="border-tone-warning-line bg-tone-warning-soft text-tone-warning">
          <Examples items={c.examples} lang={lang} />
        </GrammarSection>
      ) : null}
    </article>
  ),
  example: (c, lang) => (
    <>
      <p className="flex items-start gap-2 font-medium">
        <span>
          “<WordLookupHost text={c.text} language={lang} />”
        </span>{" "}
        <Say text={c.text} lang={lang} />
      </p>
      {c.romanization && <p className="type-meta text-muted-foreground">{c.romanization}</p>}
      {/* [IPA de la frase · 2026-10-23]: antes las frases no mostraban su pronunciación */}
      {lang && lang !== "es" && <IpaTextHost text={c.text} language={lang} ipaOnly withTranslation={!c.translationEs} />}
      {c.translationEs && <p className="mt-1 text-muted-foreground">{c.translationEs}</p>}
    </>
  ),
  translation: (c, lang) => (
    <dl className="grid gap-1 text-sm">
      <dt className="text-[11px] uppercase text-muted-foreground">Original</dt>
      <dd>
        {c.source} <Say text={c.source} lang={lang} />
      </dd>
      <dt className="text-[11px] uppercase text-muted-foreground">Español</dt>
      <dd>{c.targetEs}</dd>
      {c.notes && <dd className="type-meta text-muted-foreground">{c.notes}</dd>}
    </dl>
  ),
  // [Pronunciación · 2026-10-24]: ficha de FONEMA (p. ej. /ɒ/) → símbolo + botón para oírlo en la palabra clave, CUÁNDO se usa, CÓMO se pronuncia,
  // palabras con el sonido (cada una con audio, IPA y traducción) y frases donde se oye | sin fonema → la ficha de palabra/frase de siempre
  // [A11y]: cada bloque lleva icono + título (el color nunca va solo, WCAG 1.4.1) · `lang="…-fonipa"`: el lector de pantalla trata el símbolo como transcripción
  // [compact · 2026-11-16]: «Fichas del tema» de Gestión → sin el título grande (ya va en la cabecera de la tarjeta) y las explicaciones plegadas
  pronunciation: (c, lang, compact) => (
    <article className="space-y-2.5">
      {c.phoneme && !compact && (
        <header className="flex items-center gap-3 rounded-xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 px-3 py-2.5 text-white shadow-md shadow-primary/20">
          <span lang="und-fonipa" className="font-mono text-3xl font-extrabold leading-none">/{c.phoneme}/</span>
          <span className="text-xs leading-snug text-white/90">Sonido de «{c.text}»: escúchalo con los botones de audio</span>
        </header>
      )}
      <p className={`flex items-center gap-2 ${compact ? "" : "type-lead font-extrabold"}`}>
        {!compact && c.text} <Say text={c.text} lang={lang} variant={c.ipa?.variant} /> <Say text={c.text} lang={lang} variant={c.ipa?.variant} slow />
      </p>
      <EnIpa text={c.text} lang={lang} ipa={c.ipa} />
      {c.romanization && <p className="type-meta text-muted-foreground">{c.romanization}</p>}
      {compact && (c.ruleEs || c.articulationEs || c.mouthMedia) ? (
        // `<details>` (HTML nativo): plegable accesible con teclado, sin JS
        <details className="rounded-lg border border-border px-3 py-1.5 text-sm">
          <summary className="cursor-pointer font-semibold text-muted-foreground">Cuándo se usa y cómo se pronuncia</summary>
          {c.ruleEs && <p className="mt-1.5 leading-relaxed">{c.ruleEs}</p>}
          {c.articulationEs && <p className="mt-1.5 leading-relaxed">{c.articulationEs}</p>}
          {c.mouthMedia && <MouthMedia mediaKey={c.mouthMedia} label={`Posición de la boca para «${c.text}»`} className="mt-2" />}
        </details>
      ) : null}
      {!compact && c.ruleEs && (
        <GrammarSection icon={Lightbulb} title="Cuándo se usa" tone="border-tone-brand-line bg-tone-brand-soft text-tone-brand">
          <p className="leading-relaxed">{c.ruleEs}</p>
        </GrammarSection>
      )}
      {!compact && (c.articulationEs || c.mouthMedia) && (
        <GrammarSection icon={Volume1} title="Cómo se pronuncia" tone="border-tone-info-line bg-tone-info-soft text-tone-info">
          {c.articulationEs && <p className="leading-relaxed">{c.articulationEs}</p>}
          {/* [2026-11-14]: imagen o video de la boca subido por el docente */}
          {c.mouthMedia && <MouthMedia mediaKey={c.mouthMedia} label={`Posición de la boca para «${c.text}»`} className="mt-2" />}
        </GrammarSection>
      )}
      {c.words?.length ? (
        <GrammarSection icon={Puzzle} title="Palabras con este sonido" tone="border-tone-warning-line bg-tone-warning-soft text-tone-warning">
          {/* `<ul>` semántico: cada palabra con audio normal/lento, IPA (la del docente o calculada) y traducción */}
          <ul className="space-y-1.5">
            {c.words.map((w, i) => (
              <li key={`${w.text}-${i}`} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-semibold">{w.text}</span>
                <Say text={w.text} lang={lang} variant={c.ipa?.variant} />
                <Say text={w.text} lang={lang} variant={c.ipa?.variant} slow />
                <WordIpa text={w.text} lang={lang} ipa={w.ipa} variant={c.ipa?.variant} />
                {w.translationEs && <span className="text-muted-foreground">· {w.translationEs}</span>}
              </li>
            ))}
          </ul>
        </GrammarSection>
      ) : null}
      {c.examples?.length ? (
        <GrammarSection icon={MessageCircle} title="Frases donde se oye" tone="border-border bg-muted text-foreground">
          <Examples cards items={c.examples} lang={lang} ruleWords={[...(c.words ?? []).map((w) => w.text), ...(c.phoneme ? [c.text] : [])]} />
        </GrammarSection>
      ) : null}
    </article>
  ),
  common_error: (c) => (
    <>
      {/* [Comparación ✗/✓]: el significado va también en el texto, no solo en el color (WCAG 1.4.1) */}
      <p className="text-tone-danger line-through decoration-2">✗ {c.incorrect}</p>
      <p className="font-semibold text-tone-brand">✓ {c.correct}</p>
      <p className="mt-1 line-clamp-3 type-meta text-muted-foreground">{c.explanationEs}</p>
    </>
  ),
  // [2026-11-18 · Se resuelve, no se muestra resuelto]: con `hideAnswers` (vistas del estudiante) el ejercicio es un formulario de práctica
  // (radios, casillas o campo de texto + «Comprobar») → ExercisePractice (Client Component) | Gestión (sin la prop) sigue viendo la clave marcada
  exercise: (c, lang, _compact, hideAnswers) => (
    <>
      <span className="badge bg-tone-info-soft text-tone-info">{EXERCISE_TYPE_LABEL[c.type] ?? c.type}</span>
      <p className="mt-1 font-medium">{c.prompt}</p>
      {hideAnswers ? (
        <ExercisePractice content={c} language={lang} />
      ) : c.type === "multiple_choice" && c.options?.length ? (
        <ul className="mt-1 space-y-0.5 type-meta">
          {/* [Clave estable · 2026-10-27]: dos opciones con el mismo texto («I like to play football.») repetían `key` → aviso de React y filas recicladas mal | posición + texto = única */}
          {c.options.map((o, i) => (
            <li key={`${i}-${o}`} className={c.answerKey.includes(o) ? "font-semibold text-tone-brand" : "text-muted-foreground"}>
              {c.answerKey.includes(o) ? "✓" : "○"} {o}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 type-meta text-tone-brand">✓ {c.answerKey.map((a) => (a === "true" ? "Verdadero" : a === "false" ? "Falso" : a)).join(" · ")}</p>
      )}
    </>
  ),
  rubric: (c) => (
    <>
      <p className="font-bold">{c.title}</p>
      <ul className="mt-1 space-y-0.5 type-meta">
        {c.criteria.map((cr) => (
          <li key={cr.name} className="flex justify-between gap-2">
            <span>{cr.name}</span>
            <span className="eeg-mono text-muted-foreground">{cr.maxPoints} pts</span>
          </li>
        ))}
      </ul>
    </>
  ),
};

// `export function`: punto de entrada | `as never` (TS): el mapa garantiza la forma correcta; el contenido ya lo validó el backend
// `language` (opcional): idioma del recurso → botones 🔊 / 🐢 de pronunciación
// `hideAnswers` (2026-11-18): vistas del estudiante → ejercicios para resolver (ExercisePractice), sin la clave a la vista
export function ResourcePreview({ kind, content, language, compact, hideAnswers, level }: { kind: CurriculumItemKind; content: Record<string, unknown>; language?: string; compact?: boolean; hideAnswers?: boolean; level?: string }) {
  const render = RENDERERS[kind] as (c: never, lang?: string, compact?: boolean, hideAnswers?: boolean, level?: string) => ReactNode;
  const { image, emoji } = content as VisualFields;
  return (
    <div className="min-w-0 break-words">
      {/* [Apoyo visual · 2026-10-30]: vocabulario lo pinta dentro de su ficha; el resto, aquí arriba | decorativo: el contenido ya está escrito (alt vacío / aria-hidden) */}
      {kind !== "vocabulary" && (image ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL pequeña embebida en el contenido (next/image no optimiza data URLs)
        <img src={image} alt="" loading="lazy" decoding="async" className="mb-2 aspect-square w-full max-w-40 rounded-xl object-cover" />
      ) : emoji ? (
        <span aria-hidden className="mb-1 block text-5xl leading-none">{emoji}</span>
      ) : null)}
      {render(content as never, language, compact, hideAnswers, level)}
    </div>
  );
}
