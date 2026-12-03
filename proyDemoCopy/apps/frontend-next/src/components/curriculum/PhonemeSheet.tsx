import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeftRight, Ban, BookOpen, CheckCircle2, ImageIcon, Lightbulb, ListOrdered, Mic, OctagonX, PenLine, ScanFace, SlidersHorizontal, Volume2 } from "lucide-react"; // Iconos SVG (decorativos: el título de cada bloque ya lo nombra)
import { SENTENCE_IPA } from "@/config/ipa-sentence-ipa";
import { SpeakButton } from "@/components/curriculum/SpeakButton"; // [Audio]: voz natural del sistema → espeak-ng → navegador
import { PhonemeAudioPanel } from "@/components/curriculum/PhonemeAudioPanel"; // [2026-11-22]: audio de referencia con interruptor UK/US y dos palabras
import { PronunciationLab, type LabExercise } from "@/components/curriculum/PronunciationLab"; // [2026-11-22]: laboratorio de grabación (micrófono + reconocimiento del navegador)
import { ruleItems } from "@/lib/rule-items"; // [2026-11-25]: regla por ítems
import { IpaMarks } from "@/components/curriculum/IpaMarks"; // [2026-11-24]: resalta el fonema dentro de la IPA
import { MouthMedia } from "@/components/curriculum/MouthMedia"; // [2026-11-22]: imagen/video de la boca que adjunta el docente (Gestión → ficha de pronunciación → campo «Boca»)
import { IPA_CHARTS, toUsIpa, type Phoneme, type PhonemeTopic } from "@/config/ipa-chart";
import type { PronunciationContent, PronunciationException } from "@/types/curriculum";
import { phonemeDetail, phonemeHref, type PhonemeDetail } from "@/config/ipa-phoneme-details";
import { articulation, type Articulation, type ArticulationRow } from "@/lib/ipa-articulation"; // [2026-11-22]: boca, lengua, labios, cuerdas vocales y aire derivados del símbolo
import { languageLabel } from "@/lib/languages";
import type { Language } from "@/types/quiz";
// [PhonemeSheet · 2026-11-14]: ficha de un FONEMA — la usan /resources/fonema (estudiante) y Gestión → Recursos → tema de pronunciación (misma interfaz)
// [Diseño 2026-11-22 · plantillas 3.5.3 · 32.3 · 30.2 (4.2 y 4.4)]: más ordenada por bloques —
//   1) cabecera: símbolo grande + chips + título + cuándo se usa + panel de audio UK/US
//   2) «Mecánica articulatoria»: imagen de la boca (del docente) + parámetros detallados (boca, lengua, labios, cuerdas vocales, aire, duración) + explicación + pauta para hispanohablantes
//   3) «Corpus de palabras» numerado con audio · «Frases donde se oye» en tarjetas (audio · frase · IPA · traducción · veces que suena)
//   4) «Matriz de contrastes» · «Reglas de distribución» (grafías ✓ · variación UK/US ~ · confusiones ✗, derivadas de los datos) · «Laboratorio de grabación»
//   5) reglas de escritura, más sonidos y fichas del docente (todo sale de config/ipa-* y de la BD: nada inventado)
// [2026-11-24 · pedido del usuario]: matriz de contrastes y reglas de distribución pasan a la columna de apoyos (bajo «Más sonidos») → columnas parejas sin huecos;
//   el laboratorio es un carrusel de ejercicios y las fichas del docente se titulan «Cuándo se usa» (tabla numerada, ver PronunciationItemsTable)
// [Patrón]: Presentational (RSC) + Slot (`items`, `actions`) | [Principio]: DRY + SRP | [SEO + a11y]: un <h1>, <section> con <h2>, `lang` en palabras e IPA, <dl> para los parámetros

// [findInChart]: símbolo → su tema y fonema dentro del alfabeto del idioma | null si no existe | Función pura
export function findInChart(language: Language, symbol: string): { topic: PhonemeTopic; phoneme: Phoneme } | null {
  for (const topic of IPA_CHARTS[language]) {
    const phoneme = topic.phonemes.find((p) => p.symbol === symbol);
    if (phoneme) return { topic, phoneme };
  }
  return null;
}

// [bare]: «/pão/» o «[pão]» → «pão» | Función pura
const bare = (ipa?: string) => (ipa ?? "").trim().replace(/^[/[]+|[/\]]+$/g, "");

// [phonemeOfRecord · 2026-11-28]: símbolo del registro → su campo «phoneme» o el del tema «/ʃ/ · Schule» | Función pura
export const phonemeOfRecord = (topic: string, c: Pick<PronunciationContent, "phoneme" | "ipa">): string =>
  c.phoneme?.trim() || /\/([^/]+)\//.exec(topic)?.[1] || bare(c.ipa?.value);

// [findSheet · 2026-11-28 · pedido del usuario «la ficha debe tener SIEMPRE el diseño de /resources/fonema»]: sonido del alfabeto → su tema y fonema;
//   sonido que solo existe en los REGISTROS (BD) → tema y fonema armados con el primer registro (nada inventado) | null si no hay datos
export function findSheet(language: Language, symbol: string, contents: ReadonlyArray<PronunciationContent> = []): { topic: PhonemeTopic; phoneme: Phoneme } | null {
  const chart = findInChart(language, symbol);
  if (chart) return chart;
  const c = contents[0];
  if (!c) return null;
  const phoneme: Phoneme = { symbol, example: c.text, exampleIpa: bare(c.ipa?.value), spellings: (c.spellings ?? []).map((g) => g.grapheme).join(", "), ruleEs: c.ruleEs ?? "" };
  return { topic: { id: "registros", title: "Pronunciación", intro: "", phonemes: [phoneme] }, phoneme };
}

// [Partes de la boca de la BD → filas de «Mecánica articulatoria»] | `as const` (TS): claves en el orden del diseño
const PART_LABEL = [["mouth", "Boca"], ["tongue", "Lengua"], ["lips", "Labios"], ["voicing", "Cuerdas vocales"], ["airflow", "Salida del aire"], ["duration", "Duración"]] as const;

// [recordSheet · 2026-11-28]: bloques de la ficha guardados en los REGISTROS del sonido (BD) → misma forma que la config estática del inglés
//   (palabras sin repetir con su traducción, frases con IPA, pares, errores L1, grafías y excepciones) | [Patrón]: Adapter | [Paradigma]: Funcional (pura)
export function recordSheet(contents: ReadonlyArray<PronunciationContent>) {
  const firstText = (pick: (c: PronunciationContent) => string | undefined) => contents.map(pick).find((v) => v?.trim()) ?? "";
  const firstList = <T,>(pick: (c: PronunciationContent) => T[] | undefined): T[] => contents.map(pick).find((v) => v?.length) ?? [];
  const words = new Map<string, readonly [string, string, string]>(); // `Map` (ES2015): una fila por palabra; se queda con la que trae traducción o IPA
  for (const c of contents) {
    for (const w of [{ text: c.text, ipa: c.ipa?.value, translationEs: "" }, ...(c.words ?? [])]) {
      const prev = words.get(w.text);
      if (w.text && (!prev || (!prev[2] && w.translationEs) || (!prev[1] && w.ipa))) words.set(w.text, [w.text, bare(w.ipa) || prev?.[1] || "", w.translationEs || prev?.[2] || ""]);
    }
  }
  const sentences = new Map<string, { translationEs: string; ipa: string }>();
  for (const e of contents.flatMap((c) => c.examples ?? [])) {
    const prev = sentences.get(e.text);
    if (!prev || (!prev.ipa && e.ipa)) sentences.set(e.text, { translationEs: e.translationEs, ipa: bare(e.ipa) });
  }
  const parts = contents.map((c) => c.articulationParts).find((p) => p && Object.values(p).some(Boolean));
  const rows: ArticulationRow[] = parts ? PART_LABEL.flatMap(([k, part]) => (parts[k]?.trim() ? [{ part, text: parts[k]! }] : [])) : [];
  const pairs = firstList((c) => c.pairs).map((p) => [p.a, bare(p.aIpa), p.b, bare(p.bIpa)] as const);
  const detail: PhonemeDetail | null = contents.length
    ? { mouthEs: firstText((c) => c.mouthEs || c.articulationEs), words: [...words.values()], sentences: [...sentences].map(([t, v]) => [t, v.translationEs] as const), pairs, mistakesEs: firstList((c) => c.mistakesEs) }
    : null;
  return { detail, rows, sentenceIpa: new Map([...sentences].map(([t, v]) => [t, v.ipa])), spellings: firstList((c) => c.spellings), exceptions: firstList((c): PronunciationException[] | undefined => c.exceptions) };
}

// [Section]: bloque con icono + título (+ etiqueta a la derecha) | [Principio]: DRY
export function Section({ id, icon: Icon, title, aside, children }: { id: string; icon: typeof BookOpen; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="surface space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="title-section flex items-center gap-2">
          <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-tone-brand-soft text-tone-brand">
            <Icon className="size-4" />
          </span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export interface PhonemeSheetProps {
  language: Language;
  topic: PhonemeTopic;
  phoneme: Phoneme;
  items?: ReactNode; // Fichas de los docentes (lista ya armada: el estudiante las ve; Gestión añade estado y acciones)
  itemsTitle?: string;
  actions?: ReactNode; // [Gestión]: descargar, editar, publicar y eliminar el tema (bajo el título)
  hideHeader?: boolean; // [2026-11-16]: Gestión pone su propia cabecera (DetailHeader) → aquí solo el cuerpo
  meta?: ReactNode; // [2026-11-23 · Gestión]: «Pronunciación · Inglés · A1 · N elementos · M publicados» dentro de la MISMA cabecera que ve el estudiante
  mouthMedia?: string; // [2026-11-22]: clave/URL de la imagen o video de la boca (primera ficha del docente que la tenga)
  practice?: ReadonlyArray<LabExercise>; // [2026-11-24]: frases de las fichas del docente (BD) → más ejercicios en el laboratorio
  contents?: ReadonlyArray<PronunciationContent>; // [2026-11-28]: contenido de los registros del sonido (BD) → completa los bloques que la config no tiene
}

const KIND_LABEL = { vocal: "Vocal", diptongo: "Diptongo", consonante: "Consonante" } as const;
// [unicodeOf · 2026-11-23 · plantilla 32.3 «CÓDIGO UNICODE U+0294»]: punto(s) de código del símbolo IPA | `codePointAt` (ES2015) + `padStart`: U+XXXX | Función pura
export const unicodeOf = (symbol: string): string =>
  [...symbol].map((ch) => `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`).join(" ");

// [spellLetters · 2026-11-25 · pedido del usuario «resaltar la letra donde se aplica el fonema»]: «e, ea, a (tras w)» → ["ea","e","a"]
// (más largas primero → «bread» marca «ea», no «e») | sin patrones «e_e» ni descripciones largas («cualquier vocal átona») | Función pura (testeada)
export const spellLetters = (spellings: string): string[] =>
  spellings.split(/,\s*/).filter((sp) => !sp.includes("_"))
    .map((sp) => sp.replace(/\(.*?\)/g, "").replace(/[^\p{L}]/gu, "").toLowerCase())
    .filter((l) => l && l.length <= 4).sort((a, b) => b.length - a.length);

// [graphemeSpan]: [inicio, fin) de las letras que producen el sonido dentro de la palabra | `vowelFallback`: vocales sin grafía en la ficha
// («said» /e/ → «ai») toman el primer grupo de vocales | null si no hay pista | `RegExp.exec` (ES) | Función pura (testeada)
export function graphemeSpan(word: string, letters: ReadonlyArray<string>, vowelFallback = false): [number, number] | null {
  const lw = word.toLowerCase();
  for (const l of letters) {
    const i = lw.indexOf(l);
    if (i >= 0) return [i, i + l.length];
  }
  const m = vowelFallback ? /[aeiouy]+/.exec(lw) : null;
  return m ? [m.index, m.index + m[0].length] : null;
}

const MARK = "rounded-sm bg-tone-brand-soft px-0.5 font-bold text-tone-brand underline decoration-2 underline-offset-4"; // fondo + negrita + subrayado → no solo color (WCAG 1.4.1)

// [Grapheme · 2026-11-25]: palabra con SOLO sus letras del fonema en <mark> (bed → b<e>d · said → s<ai>d) | [Principio]: DRY (frases, corpus y más sonidos)
export function Grapheme({ word, letters, vowel = false }: { word: string; letters: ReadonlyArray<string>; vowel?: boolean }) {
  const span = graphemeSpan(word, letters, vowel);
  if (!span) return <>{word}</>;
  return <>{word.slice(0, span[0])}<mark className={MARK}>{word.slice(span[0], span[1])}</mark>{word.slice(span[1])}</>;
}

// [Highlight · 2026-11-23]: localiza en la frase las palabras clave del sonido
// [2026-11-25 · pedido del usuario]: ya no marca la palabra completa → solo la grafía del fonema dentro de ella (<Grapheme>)
// `split` con grupo de captura (JS): las palabras clave quedan en los índices impares | `\p{L}` + lookarounds: límite de palabra con tildes | Función pura (RSC)
export function Highlight({ text, words, letters, vowel = false }: { text: string; words: ReadonlyArray<string>; letters: ReadonlyArray<string>; vowel?: boolean }) {
  const keys = words.filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); // Escapa metacaracteres de RegExp
  if (!keys.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(?<!\\p{L})(${keys.join("|")})(?!\\p{L})`, "giu"));
  return (
    <>
      {parts.map((part, i) => (i % 2 ? <Grapheme key={i} word={part} letters={letters} vowel={vowel} /> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

// [PairWord]: una palabra del par mínimo con audio e IPA | `main` = la que lleva el sonido de la ficha (resaltada) | [Principio]: DRY
// [2026-11-24 · «el VS debe estar centrado»]: la primera palabra se alinea a la derecha (`end`) y la segunda a la izquierda → el «vs» queda en el eje del par
function PairWord({ word, ipa, language, variant, main = false, end = false }: { word: string; ipa: string; language: Language; variant: string; main?: boolean; end?: boolean }) {
  return (
    // [2026-11-24]: audio · (palabra sobre su IPA) → cabe en la columna de apoyos y las columnas de todos los pares siguen alineadas
    <span className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 ${end ? "justify-self-end text-right" : "justify-self-start"}`}>
      <SpeakButton text={word} lang={language} variant={variant} label={`Escuchar «${word}»`} />
      <span className="min-w-0 leading-tight">
        <b lang={language} className={`block ${main ? "text-tone-brand" : ""}`}>{word}</b>
        <span lang={`${language}-fonipa`} className="font-mono text-xs">/{ipa}/</span>
      </span>
    </span>
  );
}

export function PhonemeSheet({ language, topic, phoneme, items, itemsTitle = "Cuándo se usa", actions, hideHeader = false, mouthMedia, meta, practice = [], contents = [] }: PhonemeSheetProps) {
  // [2026-11-28 · «nada quemado: todo de la BD»]: la config estática del inglés manda donde existe; lo que falte sale de los registros del sonido (recordSheet)
  const db = recordSheet(contents);
  const detail = phonemeDetail(language, phoneme.symbol) ?? (db.detail && (db.detail.words.length || db.detail.mouthEs) ? db.detail : null);
  const variant = language === "en" ? "en-GB" : language;
  const siblings = topic.phonemes.filter((p) => p.symbol !== phoneme.symbol); // [Vecinos]: otros sonidos del mismo tema
  // [Articulación]: rasgos del AFI derivados del símbolo; sin entrada en la tabla (p. ej. /ɐ̃w̃/) → las filas guardadas en la BD
  const derived = articulation(phoneme.symbol);
  const art: Articulation | null = derived ?? (db.rows.length ? { kind: /^[aeiouɐɑɒæɛɜəɘɪɨʉʊʌɔœøyɵɤɯ]/.test(phoneme.symbol) ? "vocal" : "consonante", label: "", rows: db.rows } : null);
  const spellingsText = phoneme.spellings || db.spellings.map((g) => g.grapheme).join(", "); // Grafías de la config o de la BD
  const ipaLang = `${language}-fonipa`; // `lang` BCP-47 de transcripción fonética
  // [corpus]: palabras de la ficha (o la palabra clave si el fonema no tiene detalle) | `DetailWord` = [texto, IPA, traducción]
  const corpus: ReadonlyArray<readonly [string, string, string]> = detail?.words.length ? detail.words : [[phoneme.example, phoneme.exampleIpa, ""]];
  // [phrases]: frase + IPA precalculada + veces que suena el fonema (UK o US: espeak escribe /ɛ/ donde la tabla dice /e/) | `split(x).length - 1` cuenta apariciones
  const marks = [...new Set([phoneme.symbol, toUsIpa(phoneme.symbol)])];
  const letters = spellLetters(spellingsText); // [2026-11-25]: grafías del fonema → se resalta la letra, no la palabra
  const vowel = art?.kind !== "consonante"; // Vocales/diptongos sin grafía listada → primer grupo de vocales
  const phrases = (detail?.sentences ?? []).map(([text, translationEs]) => {
    const ipa = SENTENCE_IPA[text] ?? db.sentenceIpa.get(text) ?? ""; // [2026-11-28]: IPA precalculada (config) o la guardada en el registro
    return { text, translationEs, ipa, hits: ipa ? Math.max(...marks.map((m) => ipa.split(m).length - 1)) : 0 };
  });
  // [spellRules]: cada grafía («e, ea») con la primera palabra del corpus que la contiene
  // [2026-11-23]: + todas las palabras del corpus con esa grafía (máx. 4) para «Cuándo se usa y sus reglas»
  const spellRules = spellingsText.split(/,\s*/).filter(Boolean).map((sp) => {
    const letters = sp.replace(/\(.*?\)/g, "").replace(/[^\p{L}]/gu, "").toLowerCase(); // «a (tras w)» → «a»
    const own = db.spellings.find((g) => g.grapheme === sp && g.example); // [2026-11-28]: ejemplo guardado para esa grafía (BD)
    const found = letters ? corpus.filter(([t]) => t.toLowerCase().includes(letters)).slice(0, 4) : [];
    const words: ReadonlyArray<readonly [string, string, string]> = found.length || !own ? found : [[own.example!, bare(own.ipa), ""]];
    return [sp, words[0], words] as const;
  });
  // [exceptions · 2026-11-24 · pedido del usuario «cuándo no se cumple la regla»]: palabras del corpus de los OTROS sonidos del idioma que se escriben con
  // una grafía de este fonema pero NO lo llevan en su IPA (p. ej. «o» en «go» /ɡəʊ/ no suena /ɒ/) | datos de config/ipa-phoneme-details: nada inventado | `flatMap` (ES2019)
  const exceptions = spellRules.flatMap(([sp]) => {
    const letters = sp.replace(/\(.*?\)/g, "").replace(/[^\p{L}]/gu, "").toLowerCase();
    if (!letters) return [];
    const seen = new Set(corpus.map(([t]) => t));
    const words = IPA_CHARTS[language].flatMap((t) => t.phonemes).filter((p) => p.symbol !== phoneme.symbol)
      .flatMap((p) => (phonemeDetail(language, p.symbol)?.words ?? []).map(([t, ipa]) => ({ t, ipa, sound: p.symbol })))
      .filter(({ t, ipa }) => !seen.has(t) && t.toLowerCase().includes(letters) && !marks.some((m) => ipa.includes(m)) && (seen.add(t), true))
      .slice(0, 4);
    return words.length ? [{ sp, words }] : [];
  });
  // [2026-11-28]: excepciones guardadas en los registros (BD) → mismo bloque «Excepciones: cuándo no se aplica»
  if (!exceptions.length && db.exceptions.length) exceptions.push({ sp: "", words: db.exceptions.map((e) => ({ t: e.text, ipa: bare(e.ipa), sound: bare(e.sound) })) });
  // [labExercises · 2026-11-24 · «más ejercicios»]: frases de la ficha + frases de los docentes (BD) + pares mínimos leídos juntos («bed, bad») | sin duplicados (`Map` por texto)
  const labExercises: LabExercise[] = [
    ...new Map(
      [
        ...phrases.map((f): LabExercise => ({ text: f.text, ipa: f.ipa, kind: "Frase", translationEs: f.translationEs })),
        ...practice,
        ...(detail?.pairs ?? []).map(([a, aIpa, b, bIpa]): LabExercise => ({ text: `${a}, ${b}.`, ipa: `${aIpa} · ${bIpa}`, kind: "Par mínimo" })),
      ].map((e) => [e.text, e] as const),
    ).values(),
  ];

  return (
    <>
      {/* ── 1) Cabecera (plantilla 32.3): símbolo · chips · título · cuándo se usa · panel de audio ── */}
      {!hideHeader && (
        // [2026-11-24 · pedido del usuario]: chips ARRIBA a lo ancho y el símbolo /e/ a la altura del título «Sonido /e/» (antes quedaba más arriba, junto a los chips)
        <header className="surface grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_minmax(16rem,20rem)] lg:items-start">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="badge bg-muted font-mono text-muted-foreground">Código Unicode {unicodeOf(phoneme.symbol)}</span>
              <span className="badge bg-tone-brand-soft text-tone-brand">{languageLabel(language)}</span>
              <span className="badge bg-tone-info-soft text-tone-info">{topic.title}</span>
              {art?.label && <span className="badge bg-muted text-muted-foreground">{art.label}</span>}
            </div>
            {/* Símbolo + título en la misma fila (`items-center`) */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="grid min-h-24 min-w-24 place-items-center rounded-2xl bg-tone-brand-soft px-4 py-3 text-tone-brand">
                <span lang={ipaLang} className="font-mono text-5xl font-extrabold leading-none">/{phoneme.symbol}/</span>
                {art && <span className="mt-1 text-[10px] font-bold uppercase tracking-widest">{KIND_LABEL[art.kind]}</span>}
              </div>
              {/* [2026-11-23 · plantilla 32.3]: símbolo + nombre técnico (sin «como en hot»: la palabra clave ya suena en el panel de audio) */}
              <h1 className="title-page min-w-0">
                Sonido <span lang={ipaLang}>/{phoneme.symbol}/</span>
                {art?.label && <span className="block text-base font-semibold text-muted-foreground">{art.label}</span>}
              </h1>
            </div>
            <p className="leading-relaxed">{phoneme.ruleEs}</p>
            <p className="type-meta text-muted-foreground">{topic.intro}</p>
            {meta && <p className="type-meta text-muted-foreground">{meta}</p>}
            {actions && <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div>}
          </div>
          {/* [Panel de audio · 2026-11-22]: dos palabras distintas + interruptor UK/US (cambia audio e IPA: bed /bed/ UK ↔ /bɛd/ US) */}
          <PhonemeAudioPanel language={language} symbol={phoneme.symbol} words={[[phoneme.example, phoneme.exampleIpa], ...(detail?.words ?? []).map(([t, i]) => [t, i] as const)]} />
        </header>
      )}

      {/* ── 2) Mecánica articulatoria (plantillas 3.5.3 y 32.3) ── */}
      <Section id="mouth-h" icon={ScanFace} title="Mecánica articulatoria: cómo se pronuncia" aside={art?.label && <span className="badge bg-muted text-muted-foreground">{art.label}</span>}>
        {hideHeader && <p className="leading-relaxed">{phoneme.ruleEs}</p>}
        <div className="grid gap-5 md:grid-cols-[minmax(0,20rem)_1fr]">
          {/* [Imagen de la boca]: la adjunta el docente en Gestión (campo «Boca» de la ficha); sin imagen → aviso, nunca un dibujo inventado */}
          <figure className="space-y-2">
            {mouthMedia ? (
              <MouthMedia mediaKey={mouthMedia} label={`Posición de la boca para /${phoneme.symbol}/`} className="max-w-none" />
            ) : (
              <div className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-border bg-muted/40 p-4 text-center text-sm text-muted-foreground">
                <span>
                  <ImageIcon aria-hidden className="mx-auto mb-2 size-8" />
                  Aún no hay imagen de la articulación para este sonido. Tu docente puede adjuntarla en la ficha de pronunciación.
                </span>
              </div>
            )}
            <figcaption className="type-meta text-center text-muted-foreground">Posición de boca, lengua y labios para /{phoneme.symbol}/</figcaption>
          </figure>
          <div className="min-w-0 space-y-4">
            {detail?.mouthEs && (
              // [Definición canónica · plantilla 30.2 (4.4)]: misma explicación de la boca, con el formato «ortofonía comparada»
              <blockquote className="rounded-xl border-l-4 border-primary bg-tone-brand-soft/60 px-4 py-3 leading-relaxed">
                <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-tone-brand">
                  <BookOpen aria-hidden className="size-3.5" /> Definición canónica (ortofonía comparada)
                </span>
                {detail.mouthEs}
              </blockquote>
            )}
            {art && (
              // `<dl>` (HTML): pares parte → instrucción (lector de pantalla los anuncia como término/definición)
              <dl className="grid gap-3 sm:grid-cols-2">
                {art.rows.map((r) => (
                  <div key={r.part} className="rounded-xl border border-border p-3">
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{r.part}</dt>
                    <dd className="mt-1 text-sm leading-relaxed">{r.text}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
        {detail && detail.mistakesEs.length > 0 && (
          // [Alerta pedagógica · plantilla 30.2 (4.4)]: errores típicos del hispanohablante (filtro fonológico L1) con «Crítico» en texto (no solo color)
          <div role="note" className="flex gap-3 rounded-xl border border-tone-warning-line bg-tone-warning-soft p-4 text-sm">
            <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-tone-warning" />
            <div>
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                Alerta pedagógica para hispanohablantes (filtro fonológico L1)
                <span className="badge bg-tone-danger-soft text-tone-danger">Crítico</span>
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed">
                {detail.mistakesEs.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Section>

      {/* ── 3) Corpus y frases (plantillas 3.5.3 y 32.3) | 2/3 + columna de apoyos 1/3 ── */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          {/* [Cuándo se usa y sus reglas · 2026-11-23]: la regla de la ficha + cada grafía que produce el sonido con TODAS sus palabras del corpus (datos de config/ipa-*) */}
          <Section id="when-h" icon={Lightbulb} title="Cuándo se usa y sus reglas">
            {/* [2026-11-25 · «listada por ítems es más legible»]: la regla de la BD partida en ítems (ruleItems, función pura) → <ul> con viñeta de marca */}
            <ul className="space-y-1.5">
              {ruleItems(phoneme.ruleEs).map((r) => (
                <li key={r} className="flex gap-2 leading-relaxed"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-tone-brand" />{r}</li>
              ))}
            </ul>
            {spellRules.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2">Regla</th>
                      <th scope="col" className="px-3 py-2">Ejemplos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {spellRules.map(([sp, , words]) => (
                      <tr key={sp} className="align-top">
                        <td className="px-3 py-2.5">
                          Se escribe <b className="font-mono text-tone-brand">{sp}</b> y suena <span lang={ipaLang} className="font-mono font-semibold">/{phoneme.symbol}/</span>
                        </td>
                        <td className="px-3 py-2.5">
                          {words.length ? (
                            <ul className="flex flex-wrap gap-1.5">
                              {words.map(([t, ipa]) => (
                                <li key={t} className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-2 py-1">
                                  <SpeakButton text={t} lang={language} variant={variant} label={`Escuchar «${t}»`} />
                                  <b lang={language}>{t}</b> <span lang={ipaLang} className="font-mono text-xs text-muted-foreground">[{ipa}]</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          {/* [Corpus]: palabras numeradas 01, 02… con IPA entre corchetes, traducción y audio | <ol> (HTML): el orden importa */}
          <Section id="corpus-h" icon={ListOrdered} title="Corpus de palabras de ejemplo y registro acústico" aside={<span className="badge bg-muted text-muted-foreground">{corpus.length} registros</span>}>
            {/* [2026-11-23]: <table> con <th scope> → Nº · Palabra · IPA · Traducción · Audio siempre alineados | `overflow-x-auto`: desplaza en móvil */}
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="w-12 px-3 py-2">Nº</th>
                    <th scope="col" className="px-3 py-2">Palabra</th>
                    <th scope="col" className="px-3 py-2">IPA</th>
                    <th scope="col" className="px-3 py-2">Traducción</th>
                    <th scope="col" className="w-16 px-3 py-2 text-center">Audio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {corpus.map(([text, ipa, tr], i) => (
                    <tr key={text}>
                      <td className="px-3 py-2.5 font-mono text-xs font-bold text-muted-foreground">{String(i + 1).padStart(2, "0")}</td>
                      <td className="px-3 py-2.5"><b lang={language} className="text-base"><Grapheme word={text} letters={letters} vowel={vowel} /></b></td>
                      <td className="px-3 py-2.5"><span lang={ipaLang} className="font-mono text-tone-brand">[<IpaMarks ipa={ipa} marks={marks} />]</span></td>
                      <td lang="es" className="px-3 py-2.5 text-muted-foreground">{tr || "—"}</td>
                      <td className="px-3 py-2.5 text-center"><SpeakButton text={text} lang={language} variant={variant} label={`Escuchar «${text}»`} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* [Frases donde se oye]: tarjeta por frase → audio · frase · IPA · traducción · veces que suena el fonema (contado en su IPA) */}
          {phrases.length > 0 && (
            <Section id="phrases-h" icon={Volume2} title="Frases donde se oye" aside={<span className="badge bg-muted text-muted-foreground">{phrases.length} frases</span>}>
              <p className="type-meta text-muted-foreground">Escucha cada frase y fíjate en las veces que aparece el sonido /{phoneme.symbol}/ en el habla encadenada.</p>
              <ul className="space-y-3">
                {phrases.map((f) => (
                  <li key={f.text} className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-[auto_1fr]">
                    <SpeakButton text={f.text} lang={language} variant={variant} size="md" label={`Escuchar «${f.text}»`} />
                    <div className="min-w-0 space-y-1">
                      <p lang={language} className="font-semibold"><Highlight text={f.text} words={corpus.map(([t]) => t)} letters={letters} vowel={vowel} /></p>
                      {f.ipa && <p lang={ipaLang} className="font-mono text-sm text-tone-brand">/<IpaMarks ipa={f.ipa} marks={marks} />/</p>}
                      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <span lang="es">{f.translationEs}</span>
                        {f.hits > 0 && <span className="badge bg-tone-brand-soft text-tone-brand">{f.hits} × /{phoneme.symbol}/</span>}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* [Laboratorio de grabación · plantillas 30.2 (4.2) y 32.3]: la primera frase de la ficha como frase objetivo */}
          {labExercises.length > 0 && (
            <Section id="lab-h" icon={Mic} title="Laboratorio de grabación fonética">
              <PronunciationLab exercises={labExercises} language={language} variant={variant} focus={phoneme.symbol} marks={marks} />
            </Section>
          )}
        </div>

        {/* ── 5) Apoyos: cómo se escribe y más sonidos del tema ── */}
        <aside className="space-y-5" aria-label="Apoyos">
          {/* [Cómo se escribe · 2026-11-23]: antes solo «o, a (tras w)» sin contexto → qué significa + una palabra del corpus por grafía (datos de la ficha) */}
          <Section id="spell-h" icon={PenLine} title="Cómo se escribe">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Letras (grafías) con las que suele escribirse el sonido <span lang={ipaLang} className="font-mono font-semibold text-foreground">/{phoneme.symbol}/</span>.
            </p>
            {/* [2026-11-23]: tabla con encabezados Grafía · Ejemplo · IPA (antes lista «o como en hot [hɒt]») */}
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2">Grafía</th>
                    <th scope="col" className="px-3 py-2">Ejemplo</th>
                    <th scope="col" className="px-3 py-2">IPA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {spellRules.map(([sp, w]) => (
                    <tr key={sp}>
                      <td className="px-3 py-2"><b className="font-mono text-base text-tone-brand">{sp}</b></td>
                      <td className="px-3 py-2">{w ? <b lang={language}>{w[0]}</b> : <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-3 py-2">{w ? <span lang={ipaLang} className="font-mono text-muted-foreground">[{w[1]}]</span> : <span className="text-muted-foreground">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {siblings.length > 0 && (
            <nav aria-labelledby="siblings-h" className="surface space-y-3 p-4 sm:p-6">
              <h2 id="siblings-h" className="title-section">Más sonidos: {topic.title}</h2>
              <ul className="flex flex-wrap gap-1.5">
                {siblings.map((s) => (
                  <li key={s.symbol}>
                    <Link href={phonemeHref(language, s.symbol)} className="chip" aria-label={`Sonido /${s.symbol}/ como en ${s.example}`}>
                      {/* [2026-11-25 · «los fonemas se ven muy pequeños»]: símbolo y ejemplo en text-lg (antes heredaban el tamaño del chip) + grafía resaltada */}
                      <span lang={ipaLang} className="font-mono text-lg font-bold">/{s.symbol}/</span> <span lang={language} className="text-base"><Grapheme word={s.example} letters={spellLetters(s.spellings)} vowel={articulation(s.symbol)?.kind !== "consonante"} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          {/* ── 4) Matriz de contrastes (plantilla 32.3) · [2026-11-24]: en la columna de apoyos, debajo de «Más sonidos» (pedido del usuario) ── */}
          {detail && detail.pairs.length > 0 && (
            <Section id="pairs-h" icon={ArrowLeftRight} title="Matriz de contrastes: escucha la diferencia" aside={<span className="type-meta text-muted-foreground">{detail.pairs.length} pares</span>}>
              <p className="type-meta text-muted-foreground">Palabras que solo cambian en este sonido. Escucha las dos y repítelas en voz alta.</p>
              <ul className="space-y-2">
                {detail.pairs.map(([a, aIpa, b, bIpa]) => (
                  <li key={`${a}-${b}`} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-xl border border-border p-2.5">
                    <PairWord word={a} ipa={aIpa} language={language} variant={variant} main end />
                    {/* `justify-self-center` (CSS Grid): círculo «vs» en el centro exacto de la fila */}
                    <span aria-hidden className="grid size-8 place-items-center justify-self-center rounded-full bg-muted text-[11px] font-bold uppercase text-muted-foreground">vs</span>
                    <PairWord word={b} ipa={bIpa} language={language} variant={variant} />
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* [2026-11-24]: también en la columna de apoyos → las dos columnas quedan parejas, sin huecos en blanco */}
          {/* [Reglas de distribución · plantilla 30.2 (4.2)]: tres tarjetas derivadas de los datos — grafías (✓) · variación UK/US (~) · confusiones de los pares mínimos (✗) */}
          {/* [2026-11-28 · pedido del usuario «la caja no es Regla del sonido sino Reglas de distribución»]: siempre que haya grafías o detalle */}
          {(detail || spellRules.length > 0) && (
            <Section id="rules-h" icon={SlidersHorizontal} title="Reglas de distribución">
              <div className="grid gap-3">
                <article className="rounded-xl border border-tone-brand-line bg-tone-brand-soft/50 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-tone-brand"><CheckCircle2 aria-hidden className="size-4" /> Casi obligatorio</p>
                  <h3 className="mt-1 font-semibold">Grafías habituales</h3>
                  <ul className="mt-2 space-y-1 text-sm">
                    {spellRules.map(([sp, w]) => (
                      <li key={sp}><span aria-hidden className="font-bold text-tone-success">✓</span> <b className="font-mono">{sp}</b>{w && <> → <span lang={language}>{w[0]}</span> <span lang={ipaLang} className="font-mono text-muted-foreground">[{w[1]}]</span></>}</li>
                    ))}
                  </ul>
                </article>
                {language === "en" && ( // UK/US solo tiene sentido en inglés
                <article className="rounded-xl border border-tone-info-line bg-tone-info-soft/50 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-tone-info"><SlidersHorizontal aria-hidden className="size-4" /> Facultativo / estilo</p>
                  <h3 className="mt-1 font-semibold">Acento británico y estadounidense</h3>
                  <ul className="mt-2 space-y-1 text-sm">
                    {corpus.slice(0, 2).map(([text, ipa]) => (
                      <li key={text}><span aria-hidden className="font-bold text-tone-warning">~</span> <span lang={language}>{text}</span> <span lang={ipaLang} className="font-mono text-muted-foreground">[{ipa}] UK · [{toUsIpa(ipa)}] US</span></li>
                    ))}
                  </ul>
                </article>
                )}
                <article className="rounded-xl border border-tone-danger-line bg-tone-danger-soft/50 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-tone-danger"><OctagonX aria-hidden className="size-4" /> Evitar</p>
                  <h3 className="mt-1 font-semibold">Confusiones que cambian el sentido</h3>
                  <ul className="mt-2 space-y-1 text-sm">
                    {(detail?.pairs ?? []).slice(0, 3).map(([a, aIpa, b, bIpa]) => (
                      <li key={`${a}-${b}`}><span aria-hidden className="font-bold text-tone-danger">✗</span> <span lang={language}>{a}</span> <span lang={ipaLang} className="font-mono text-muted-foreground">[{aIpa}]</span> ≠ <span lang={language}>{b}</span> <span lang={ipaLang} className="font-mono text-muted-foreground">[{bIpa}]</span></li>
                    ))}
                    {!detail?.pairs.length && <li className="text-muted-foreground">Este sonido no tiene pares mínimos frecuentes.</li>}
                  </ul>
                </article>
              </div>
            </Section>
          )}

          {/* [Excepciones · 2026-11-24]: misma grafía, otro sonido → cuándo NO se aplica la regla del fonema */}
          {exceptions.length > 0 && (
            <Section id="except-h" icon={Ban} title="Excepciones: cuándo no se aplica">
              <p className="type-meta text-muted-foreground">
                Se escriben con la misma grafía pero <b>no</b> suenan <span lang={ipaLang} className="font-mono">/{phoneme.symbol}/</span>.
              </p>
              <ul className="space-y-3 text-sm">
                {exceptions.map(({ sp, words }) => (
                  <li key={sp} className="space-y-1.5 rounded-xl border border-tone-warning-line bg-tone-warning-soft/40 p-3">
                    {sp && <p className="font-semibold">Grafía <b className="font-mono text-tone-brand">{sp}</b></p>}
                    <ul className="space-y-1">
                      {words.map(({ t, ipa, sound }) => (
                        <li key={t} className="flex flex-wrap items-center gap-1.5">
                          <SpeakButton text={t} lang={language} variant={variant} label={`Escuchar «${t}»`} />
                          <b lang={language}>{t}</b>
                          <span lang={ipaLang} className="font-mono text-xs">[{ipa}]</span>
                          <span className="text-muted-foreground">→ suena <span lang={ipaLang} className="font-mono font-semibold text-foreground">/{sound}/</span></span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </Section>
          )}

        </aside>
      </div>

      {/* [2026-11-25 · pedido del usuario «Cuándo se usa debe ocupar el 100 % del contenedor»]: la tabla de fichas del docente va FUERA de la rejilla 2/3 + 1/3,
          a todo el ancho → sin espacios vacíos al lado */}
      {items && (
        <Section id="teacher-h" icon={BookOpen} title={itemsTitle}>
          {items}
        </Section>
      )}
    </>
  );
}
