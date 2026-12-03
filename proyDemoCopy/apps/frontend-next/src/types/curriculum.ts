import type { Language, LanguageSkill } from "@/types/quiz";
import type { CefrLevel } from "@/types/courses";
// [Tipos de Recursos (curriculum)]: contrato frontend ↔ backend NestJS + metadatos de UI + contenido tipado por tipo | [Patrón]: Type Module + SSOT | [Principio]: DRY + SSOT | [Paradigma]: Tipado estructural (TS)

// `export type` (TS) con uniones de literales: tipos cerrados equivalentes a los enums del backend (se borran al compilar)
export type CurriculumItemKind =
  | "grammar_rule"
  | "vocabulary"
  | "example"
  | "translation"
  | "pronunciation"
  | "common_error"
  | "exercise"
  | "rubric";

export type Provenance = "manual" | "imported" | "generated" | "expert_validated";

// [Estados editoriales]: espejo del enum ReviewStatus del backend (Etapa 2 de la especificación MCER) | unión de literales (TS)
export type ReviewStatus = "draft" | "generated" | "review_required" | "reviewed" | "approved" | "archived";

// [Habilidad]: el backend usa las 7 competencias (sin "general"/"custom") | `Exclude<U, E>` (TS) quita miembros de una unión
export type CurriculumSkill = Exclude<LanguageSkill, "general" | "custom">;

// `export interface` (TS): forma del recurso devuelto por GET /curriculum
export interface CurriculumItem {
  id: string;
  key: string;
  kind: CurriculumItemKind;
  language: Language;
  level: CefrLevel;
  skill: CurriculumSkill;
  topic: string;
  content: Record<string, unknown>; // `Record<string, unknown>` (TS): objeto JSON con estructura según `kind` (ver ContentByKind)
  provenance: Provenance;
  reviewStatus: ReviewStatus;
  source: string | null;
  topicId: string | null; // Tema del catálogo (null en recursos anteriores)
  sourceId: string | null; // Fuente del catálogo
  reviewNote: string | null;
  flags?: string[]; // [Banderas de calidad]: p. ej. CONTRADICCION_DETECTADA (Etapa 4) | `?`: respuestas anteriores no la traen
  version: number; // Se envía como expectedVersion al editar (concurrencia optimista)
  createdAt: string;
  updatedAt: string;
}

export interface CurriculumRevision {
  id: string;
  version: number;
  changeType: "created" | "updated" | "status_changed";
  changedBy: string;
  note: string | null;
  createdAt: string;
}

// [Traza de una generación con IA]: espejo de CurriculumGeneration del backend | `null` = dato no informado por el proveedor (nunca estimado)
export interface GenerationFlags {
  requiresReview: boolean; // REQUIERE_REVISION
  reasons: string[];
  contradiction: "not_checked" | "none" | "detected"; // CONTRADICCION_DETECTADA
  reusable: boolean; // REUTILIZABLE
  llmRequired: boolean; // LLM_REQUIRED
}
export interface CurriculumGeneration {
  id: string;
  model: string;
  modelDigest: string | null;
  quantization: string | null;
  parameterSize: string | null;
  promptTokens: number | null;
  outputTokens: number | null;
  latencyMs: number | null;
  loadMs: number | null;
  ramBytes: number | null;
  vramBytes: number | null;
  promptVersion: string;
  flags: GenerationFlags;
  content: Record<string, unknown>;
  createdAt: string;
}

// [Resultado de "Generar con IA"]: qué estrategia se usó (existente / caché / LLM) | `DraftStrategy` (TS union literal)
export type DraftStrategy = "existing" | "cache" | "llm";
// [DraftItem]: un elemento del lote generado, con su registro trazable
export interface DraftItem {
  content: Record<string, unknown>;
  generationId?: string;
}
export interface DraftResult {
  strategy: DraftStrategy;
  llmRequired: boolean;
  content: Record<string, unknown>; // Primer elemento (compatibilidad)
  drafts: DraftItem[]; // [Lote]: todos los elementos generados (`count` en la petición)
  generationId?: string;
  existingItemId?: string;
  trace?: CurriculumGeneration;
}

export interface CurriculumItemView {
  item: CurriculumItem & { generationId?: string | null };
  revisions?: CurriculumRevision[]; // `?` (TS): solo para docentes/admin
  generation?: CurriculumGeneration | null; // Traza IA (solo docentes/admin)
}

// [TopicGroup]: una tarjeta de /resources = tema + idioma + nivel (espejo del read model del backend)
export interface TopicGroup {
  topic: string;
  language: Language;
  level: CefrLevel;
  count: number;
  approved: number; // Publicados (aprobados) dentro del grupo
  kinds: CurriculumItemKind[];
  emoji: string | null;
  image?: string | null; // [2026-11-23 · diseño 38]: imagen de portada del tema (BD)
}

// [groupQuery]: query string de un grupo (tema + idioma + nivel + tipo) para enlazar sus páginas | [Principio]: DRY
export const groupQuery = (g: { topic: string; language: string; level: string; kind?: string }): string =>
  new URLSearchParams(Object.entries(g).filter(([, v]) => v) as [string, string][]).toString();

export interface PaginatedCurriculum {
  data: CurriculumItem[];
  total: number;
  page: number;
  limit: number;
}

// ───────────────────── Metadatos de UI por tipo de recurso ─────────────────────
// [KindMeta]: qué ES cada tipo, explicado al autor → "Tipo" (qué creas) ya no se confunde con "Habilidad" (qué practica el estudiante)
// `skill.mode`: "fixed" = el tipo determina la habilidad (no se pregunta) · "suggested" = se preselecciona pero se puede cambiar
export interface KindMeta {
  label: string; // Nombre corto
  icon: string; // Emoji decorativo (aria-hidden en la UI)
  description: string; // Una línea: para qué sirve
  skill?: { value: CurriculumSkill; mode: "fixed" | "suggested" };
}

// `Readonly<Record<K, V>>` (TS): exhaustivo → si el backend añade un tipo, el compilador exige su metadata | [Patrón]: Lookup Table + SSOT
export const KIND_META: Readonly<Record<CurriculumItemKind, KindMeta>> = {
  vocabulary: { label: "Vocabulario", icon: "🔤", description: "Una palabra con traducción, pronunciación y ejemplos.", skill: { value: "vocabulary", mode: "fixed" } },
  grammar_rule: { label: "Regla gramatical", icon: "📐", description: "Explica una estructura con su fórmula y ejemplos.", skill: { value: "grammar", mode: "fixed" } },
  example: { label: "Frases", icon: "💬", description: "Una frase en el idioma con su traducción." },
  translation: { label: "Traducción", icon: "🔁", description: "Texto original y su traducción verificada.", skill: { value: "reading", mode: "suggested" } },
  pronunciation: { label: "Pronunciación", icon: "🗣️", description: "Cómo suena una palabra o frase (transcripción IPA).", skill: { value: "pronunciation", mode: "fixed" } },
  common_error: { label: "Error frecuente", icon: "⚠️", description: "Lo que se suele decir mal y cómo corregirlo.", skill: { value: "grammar", mode: "suggested" } },
  exercise: { label: "Banco de ejercicios", icon: "✏️", /* [2026-11-30 · pedido del usuario]: antes «Ejercicio» → no se confunde con Actividades › Prácticas */ description: "Pregunta con respuesta que se corrige automáticamente." },
  rubric: { label: "Rúbrica", icon: "📋", description: "Criterios para evaluar textos escritos u orales.", skill: { value: "writing", mode: "suggested" } },
};

// [Orden de presentación]: vocabulario primero (el más usado) | `Object.keys(...) as T[]` (TS): claves tipadas
export const KINDS = Object.keys(KIND_META) as CurriculumItemKind[];

// [RESOURCE_KINDS · 2026-10-23 · 4.º pase]: tipos que se OFRECEN en Recursos (chips y «¿Qué vas a crear?») — «Traducción» sale: traducir es una herramienta (menú «Traductor», estilo Google Translate)
// Los recursos de traducción ya guardados se siguen viendo en «Todos» y se pueden editar (KIND_META sigue siendo exhaustivo) | [Principio]: OCP (filtrar, no borrar el tipo del backend)
export const RESOURCE_KINDS: readonly CurriculumItemKind[] = KINDS.filter((k) => k !== "translation"); // Tipo ancho: `includes(k)` acepta cualquier tipo

// [KIND_LABEL]: derivada de KIND_META (compatibilidad con código existente) | `Object.fromEntries` (ES2019) | [Principio]: DRY
export const KIND_LABEL = Object.fromEntries(KINDS.map((k) => [k, KIND_META[k].label])) as Readonly<Record<CurriculumItemKind, string>>;

// [BACK_LABEL · 2026-10-24]: texto del enlace «Volver a …» según el TIPO del recurso abierto («Volver a vocabulario», «Volver a regla gramatical»…) | [Patrón]: Lookup Table
// [Principio]: DRY + SSOT — un solo mapa para todas las páginas de recursos (Gestión y estudiantes) | `Record<Kind, string>` exhaustivo: un tipo nuevo obliga a añadir su texto (TS)
export const BACK_LABEL: Readonly<Record<CurriculumItemKind, string>> = {
  vocabulary: "Volver a vocabulario",
  grammar_rule: "Volver a regla gramatical",
  example: "Volver a frases",
  translation: "Volver a traducción",
  pronunciation: "Volver a pronunciación",
  common_error: "Volver a error frecuente",
  exercise: "Volver a banco de ejercicios",
  rubric: "Volver a rúbrica",
};
// [backLabel]: sin tipo conocido (p. ej. «Crear recurso» o un tema mixto) → texto genérico | `?` (TS): parámetro opcional
export const backLabel = (kind?: CurriculumItemKind): string => (kind ? BACK_LABEL[kind] : "Volver a recursos");

export const PROVENANCE_LABEL: Readonly<Record<Provenance, string>> = {
  manual: "Creado por el equipo",
  imported: "Tomado de una fuente externa",
  generated: "Generado por IA",
  expert_validated: "Validado por especialista",
};

// [Estados con nombres de uso]: "Publicado"/"Devuelto" dicen qué pasa, no el término interno
export const STATUS_LABEL: Readonly<Record<ReviewStatus, string>> = {
  draft: "Borrador",
  generated: "Generado por IA",
  review_required: "En revisión",
  reviewed: "Revisado",
  approved: "Publicado",
  archived: "Archivado",
};

// [Explicación de cada estado]: qué significa para el estudiante → el autor entiende el flujo sin manual (UX)
export const STATUS_HELP: Readonly<Record<ReviewStatus, string>> = {
  draft: "Solo lo ven docentes y administradores. Puedes editarlo con calma. Si te lo devolvieron, lee el comentario en el historial.",
  generated: "Creado por la IA y sin revisar: no es contenido verificado. Revísalo y envíalo a revisión.",
  review_required: "Esperando que un docente o administrador lo revise.",
  reviewed: "Un docente ya lo revisó. Falta que un administrador lo apruebe para publicarlo.",
  approved: "Visible para los estudiantes y usado por la plataforma.",
  archived: "Retirado: ya no se muestra ni se usa.",
};

// [Acción por transición]: verbo claro en lugar de "→ Estado" | `note`: si el comentario es obligatorio u opcional | `tone`: estilo del botón
type TransitionAction = { label: string; note?: "required" | "optional"; tone: "primary" | "outline" | "danger" };
const TRANSITION_ACTION: Readonly<Record<ReviewStatus, TransitionAction>> = {
  draft: { label: "Volver a borrador", tone: "outline" },
  generated: { label: "Marcar como generado", tone: "outline" }, // No se usa como destino: solo lo asigna el backend al crear desde IA
  review_required: { label: "Enviar a revisión", tone: "primary" },
  reviewed: { label: "Marcar como revisado", note: "optional", tone: "primary" },
  approved: { label: "Aprobar y publicar", note: "optional", tone: "primary" },
  archived: { label: "Archivar", tone: "outline" },
};
// [Devolución]: volver a borrador DESDE revisión = devolver al autor con comentario obligatorio (espejo de isReturn del backend)
const RETURN_ACTION: TransitionAction = { label: "Devolver con cambios", note: "required", tone: "danger" };
const IN_REVIEW: ReadonlyArray<ReviewStatus> = ["review_required", "reviewed"];

// [transitionAction]: acción según origen y destino | función pura | [Patrón]: Lookup Table + regla especial
export const transitionAction = (from: ReviewStatus, to: ReviewStatus): TransitionAction =>
  to === "draft" && IN_REVIEW.includes(from) ? RETURN_ACTION : TRANSITION_ACTION[to];

export const SKILL_LABEL: Readonly<Record<CurriculumSkill, string>> = {
  grammar: "Gramática",
  vocabulary: "Vocabulario",
  reading: "Comprensión lectora",
  listening: "Comprensión auditiva",
  writing: "Expresión escrita",
  speaking: "Expresión oral",
  pronunciation: "Pronunciación",
};

// [Transiciones]: espejo de la máquina de estados del backend, solo para mostrar botones válidos (el backend decide) | [Principio]: la UI no es la autoridad
export const STATUS_TRANSITIONS: Readonly<Record<ReviewStatus, ReadonlyArray<ReviewStatus>>> = {
  draft: ["review_required", "archived"],
  generated: ["review_required", "draft", "archived"],
  review_required: ["reviewed", "draft", "archived"],
  reviewed: ["approved", "draft", "review_required"],
  approved: ["archived", "draft"],
  archived: ["draft"],
};

// ───────────────────── Contenido tipado por tipo de recurso ─────────────────────
// [Espejo de curriculum-content.schema.ts del backend]: el formulario edita estos objetos con campos, nunca JSON a mano | [Principio]: Tipado seguro
export interface IpaValue {
  value: string; // Transcripción, p. ej. /ˈwɔːtə/
  variant: string; // Variante regional BCP-47, p. ej. en-GB (obligatoria si hay IPA)
  source?: string; // Diccionario de referencia
}
export interface ExampleValue {
  text: string; // Frase en el idioma
  translationEs: string; // Traducción al español
  romanization?: string; // Pinyin / transliteración
  ipa?: string; // [2026-11-02]: IPA ya conocida (sin barras) → se muestra al instante en vez de calcularla
}
// [Ficha de gramática completa · 2026-11-20]: bloques opcionales del diseño docs/12_actividades_ficha_de_gramática (espejo del esquema Zod de NestJS)
// Todos opcionales → las reglas antiguas siguen siendo válidas y cada bloque solo se pinta si tiene datos (nada quemado)
// [2026-11-25 · pedido del usuario]: + las 4 respuestas como FILAS de la tabla (corta/larga · positiva/negativa), cada una con su traducción
export type GrammarMode = "affirmative" | "negative" | "interrogative" | "short_yes" | "short_no" | "long_yes" | "long_no" | "modal" | "inversion";
export const GRAMMAR_MODE_LABEL: Readonly<Record<GrammarMode, string>> = {
  affirmative: "Afirmativa",
  negative: "Negativa",
  interrogative: "Interrogativa",
  short_yes: "Respuesta corta positiva",
  short_no: "Respuesta corta negativa",
  long_yes: "Respuesta larga positiva",
  long_no: "Respuesta larga negativa",
  modal: "Modal",
  inversion: "Inversión",
};
// [GRAMMAR_MODE_ORDER · 2026-11-25]: orden de las filas en cada tabla (= orden del ejemplo del usuario) | SSOT para tablas, editor y prompt
export const GRAMMAR_MODE_ORDER: readonly GrammarMode[] = ["affirmative", "negative", "interrogative", "short_yes", "short_no", "long_yes", "long_no", "modal", "inversion"];
export interface GrammarExample extends ExampleValue { mode?: GrammarMode; note?: string; shortAnswer?: string; longAnswer?: string; set?: number /* [2026-11-25]: nº de tabla (afirmativa · negativa · pregunta de la misma situación) */ } // `note`: foco léxico, reducción o matiz · [2026-11-24] respuestas corta/larga de las interrogativas
// [grammarModeOf · 2026-11-23]: modalidad del ejemplo — la guardada o, en reglas antiguas sin `mode`, deducida de la oración (antes todas salían «Afirmativa»)
// `?`/`？` final → interrogativa · partícula negativa de los 7 idiomas (en, es, fr, de, it, pt, ru, zh) → negativa · resto → afirmativa
// ponytail: heurística por palabras; «modal» e «inversión» solo si el docente las guarda · ampliar NEGATION si se añade un idioma
const NEGATION = /n't(?!\p{L})|(?<!\p{L})(not|never|no|nicht|kein\p{L}*|non|não|ne|pas|jamais|nunca|не|нет)(?!\p{L})|[不没別别]/iu; // `\p{L}` + lookarounds: límite de palabra válido en cirílico y con tildes (`\b` solo entiende ASCII)
export const grammarModeOf = (ex: Pick<GrammarExample, "text" | "mode">): GrammarMode =>
  ex.mode ?? (/[?？]\s*$/.test(ex.text) ? "interrogative" : NEGATION.test(ex.text) ? "negative" : "affirmative");
// [tableExamples · 2026-11-24 · pedido del usuario]: la tabla de la regla muestra `max` ejemplos REPARTIDOS entre afirmativa, negativa e interrogativa
// (por turnos: A, N, I, A, N, I…; si falta una modalidad, completan las demás) → el resto se ve con «+» (modal) | [Paradigma]: Funcional (pura) | datos de la BD
export function tableExamples<T extends Pick<GrammarExample, "text" | "mode">>(examples: readonly T[], max = 6): T[] {
  const queues = GRAMMAR_MODE_ORDER.map((m) => examples.filter((e) => grammarModeOf(e) === m)); // Una cola por modalidad, en el orden guardado
  const out: T[] = [];
  while (out.length < max && queues.some((q) => q.length)) for (const q of queues) if (q.length && out.length < max) out.push(q.shift()!);
  return out;
}
// [exampleTables · 2026-11-25 · «N elementos = N tablas»]: agrupa los ejemplos por su `set` (los nuevos de la IA) | sin `set` (reglas antiguas) → `null`
//   y la vista conserva la tabla única de siempre (tableExamples) | `Map` (ES2015) conserva el orden de llegada | [Paradigma]: Funcional (pura, testeada)
export function exampleTables<T extends Pick<GrammarExample, "set" | "text" | "mode">>(examples: readonly T[]): T[][] | null {
  if (!examples.some((e) => e.set)) return null;
  const groups = new Map<number, T[]>();
  for (const e of examples) {
    const k = e.set ?? Number.MAX_SAFE_INTEGER; // Sin número → al final
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  // [2026-11-25]: filas de cada tabla en el orden canónico (afirmativa → … → respuesta larga negativa) | `sort` estable (ES2019): conserva el orden guardado entre iguales
  const rank = (e: T) => GRAMMAR_MODE_ORDER.indexOf(grammarModeOf(e as unknown as Pick<GrammarExample, "text" | "mode">));
  return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([, g]) => [...g].sort((x, y) => rank(x) - rank(y)));
}
// [expandAnswers · 2026-11-25 · pedido del usuario «las respuestas corta y larga, positiva y negativa, como filas de la tabla»]: en reglas guardadas antes de las
//   4 modalidades nuevas, la pregunta trae `shortAnswer`/`longAnswer` dentro → se vuelven FILAS propias (mismo `set`), positiva o negativa según empiecen por «No»
//   (no/non/nein/não/нет/不) | sin traducción guardada → la tabla muestra «—» | [Paradigma]: Funcional (pura, testeada) | datos de la BD, nada inventado
const NO_ANSWER = /^\s*(no|non|nein|não|nao|нет|不)(?!\p{L})/iu;
export function expandAnswers<T extends GrammarExample>(examples: readonly T[]): GrammarExample[] {
  return examples.flatMap((e): GrammarExample[] => {
    if (grammarModeOf(e) !== "interrogative" || (!e.shortAnswer && !e.longAnswer)) return [e];
    const row = (text: string, kind: "short" | "long"): GrammarExample => ({ text, translationEs: "", set: e.set, mode: `${kind}_${NO_ANSWER.test(text) ? "no" : "yes"}` as GrammarMode });
    return [{ ...e, shortAnswer: undefined, longAnswer: undefined }, ...(e.shortAnswer ? [row(e.shortAnswer, "short")] : []), ...(e.longAnswer ? [row(e.longAnswer, "long")] : [])];
  });
}
// [VISIBLE_TABLES · 2026-11-25 · pedido del usuario «8 elementos → 6 tablas en la página y las 2 que faltan en la modal»]
export const VISIBLE_TABLES = 6;
export interface GrammarInterference { incorrect?: string; correct?: string; explanationEs?: string; mnemonic?: string } // Foco pedagógico: error típico por calco del español
export interface GrammarFormulaPart { label?: string; tense?: string; pattern?: string; noteEs?: string } // Prótasis / apódosis (o las dos mitades de la fórmula)
export interface GrammarForm { pattern?: string; descriptionEs?: string; example?: string; reality?: string } // Una de las tres estructuras
export type GrammarFormType = "affirmative" | "negative" | "interrogative";
export interface GrammarItem { type?: string; difficulty?: string; prompt: string; distractors?: string[]; answer?: string } // Reactivo LMS derivado de la regla
export interface GrammarRuleContent {
  title: string;
  explanationEs: string;
  structure?: string;
  examples: GrammarExample[];
  descriptor?: string; // «Descriptor oficial #108.4»
  interference?: GrammarInterference;
  formula?: { pattern?: string; parts?: GrammarFormulaPart[] };
  forms?: Partial<Record<GrammarFormType, GrammarForm>>;
  items?: GrammarItem[];
  // [2026-11-25 · pedido del usuario «¿Qué es? · Cómo se usa · Cuándo se aplica» + «un texto aplicando la regla»]: opcionales (espejo del Zod de NestJS)
  whatIsEs?: string;
  howToUseEs?: string;
  whenToUseEs?: string;
  reading?: GrammarReading;
}
export interface GrammarReading { title?: string; text: string; translationEs?: string }
// `emoji` / `image` (data URL ≤ 256 px): apoyo visual de la ficha
export interface VocabularyContent { lemma: string; article?: string; partOfSpeech?: string; gender?: string; plural?: string; classifier?: string; translationEs: string; ipa?: IpaValue; romanization?: string; examples: ExampleValue[]; emoji?: string; image?: string }
export type ExampleContent = ExampleValue;
export interface TranslationContent { source: string; targetEs: string; notes?: string }
// `ruleEs` + `examples` (2026-10-23): regla fonética y frases que la aplican
// [2026-10-24]: ficha de FONEMA (p. ej. /ɒ/) → `phoneme` (símbolo), `articulationEs` (cómo se pronuncia), `ruleEs` (cuándo se usa), `words` (palabras de ejemplo) y `examples` (frases)
export interface PronunciationWord { text: string; ipa?: string; translationEs?: string }
// [Ficha completa del fonema · 2026-11-28]: bloques de /resources/fonema guardados en la BD (espejo de curriculum-content.schema.ts de NestJS)
export interface PronunciationParts { mouth?: string; tongue?: string; lips?: string; voicing?: string; airflow?: string; duration?: string }
export interface PronunciationSpelling { grapheme: string; example?: string; ipa?: string }
export interface MinimalPairValue { a: string; aIpa?: string; b: string; bIpa?: string }
export interface PronunciationException { text: string; ipa?: string; sound?: string }
export interface PronunciationContent { text: string; ipa: IpaValue; romanization?: string; audioRef?: string; phoneme?: string; ruleEs?: string; articulationEs?: string; mouthMedia?: string; words?: PronunciationWord[]; examples?: ExampleValue[]; mouthEs?: string; articulationParts?: PronunciationParts; mistakesEs?: string[]; spellings?: PronunciationSpelling[]; pairs?: MinimalPairValue[]; exceptions?: PronunciationException[] } // [2026-11-14] mouthMedia: clave de la imagen/video de la boca // [2026-11-14] mouthMedia: clave de la imagen/video de la boca
export interface CommonErrorContent { incorrect: string; correct: string; explanationEs: string; ruleKey?: string }
export type ExerciseType = "multiple_choice" | "true_false" | "fill_blank" | "open_answer";
export interface ExerciseContent { prompt: string; type: ExerciseType; options?: string[]; answerKey: string[]; explanationEs?: string; rubricKey?: string }
export interface RubricBand { points: number; descriptorEs: string }
export interface RubricCriterion { name: string; descriptorEs: string; maxPoints: number; bands: RubricBand[] }
export interface RubricContent { title: string; criteria: RubricCriterion[] }

// [Mapa tipo → forma]: `ContentByKind["vocabulary"]` = VocabularyContent | [Patrón]: Type-level Registry
// [VisualFields · 2026-10-30]: emoji o imagen opcional en TODOS los tipos (espejo del `visual` de Zod en NestJS) | `&` (TS): intersección
export interface VisualFields { emoji?: string; image?: string }
export interface ContentByKind {
  grammar_rule: GrammarRuleContent & VisualFields;
  vocabulary: VocabularyContent;
  example: ExampleContent & VisualFields;
  translation: TranslationContent & VisualFields;
  pronunciation: PronunciationContent & VisualFields;
  common_error: CommonErrorContent & VisualFields;
  exercise: ExerciseContent & VisualFields;
  rubric: RubricContent & VisualFields;
}

export const EXERCISE_TYPE_LABEL: Readonly<Record<ExerciseType, string>> = {
  multiple_choice: "Opción múltiple",
  true_false: "Verdadero / falso",
  fill_blank: "Completar el espacio",
  open_answer: "Respuesta abierta",
};

// [Contenido vacío por tipo]: el formulario arranca en blanco (los ejemplos van como placeholder) | `{ [K in …]: … }` (TS mapped type) | [Patrón]: Prototype
export const EMPTY_CONTENT: { readonly [K in CurriculumItemKind]: ContentByKind[K] } = {
  grammar_rule: { title: "", explanationEs: "", structure: "", examples: [] },
  vocabulary: { lemma: "", article: "", partOfSpeech: "", gender: "", translationEs: "", romanization: "", examples: [] },
  example: { text: "", translationEs: "", romanization: "" },
  translation: { source: "", targetEs: "", notes: "" },
  pronunciation: { text: "", ipa: { value: "", variant: "", source: "" }, romanization: "", phoneme: "", ruleEs: "", articulationEs: "", mouthMedia: "", words: [], examples: [] },
  common_error: { incorrect: "", correct: "", explanationEs: "", ruleKey: "" },
  exercise: { prompt: "", type: "multiple_choice", options: ["", ""], answerKey: [], explanationEs: "" },
  rubric: { title: "", criteria: [{ name: "", descriptorEs: "", maxPoints: 5, bands: [] }] },
};

// [compactContent]: quita textos vacíos, objetos vacíos y filas vacías antes de enviar → el backend no recibe "" en campos opcionales | [Paradigma]: Funcional (recursiva y pura)
export function compactContent(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(compactContent).filter((v) => v !== undefined); // `filter` (ES5): descarta filas vacías
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => [k, compactContent(v)] as const) // `as const` (TS): tupla [clave, valor]
      .filter(([, v]) => v !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined; // Objeto sin datos → se omite
  }
  if (typeof value === "string") return value.trim() === "" ? undefined : value.trim();
  return value; // number / boolean tal cual
}

// [Catálogo de temas]: filtrado por idioma + nivel + habilidad (+ tipo opcional)
export interface CurriculumTopic {
  id: string;
  name: string;
  slug: string;
  language: Language;
  level: CefrLevel;
  skill: CurriculumSkill;
  kind: CurriculumItemKind | null;
  parentId: string | null;
}

// [Catálogo de fuentes]: registradas una vez y reutilizadas por los recursos
export interface CurriculumSource {
  id: string;
  name: string;
  slug: string;
  type: string | null;
  author: string | null;
  publisher: string | null;
  url: string | null;
  license: string | null;
  language: string | null;
  attribution: string;
  isOwnContent: boolean;
}

export interface KeyCheckResult {
  available: boolean;
  conflict?: { id: string; topic: string };
}

// ───── Etapa 4 · Comparación entre fuentes (espejo de source-comparison.ts del backend) ─────
export const CONTRADICTION_FLAG = "CONTRADICCION_DETECTADA";
// [Resultado del escaneo]: lo que devuelve POST /curriculum/contradictions/scan
export interface ScanResult {
  scanned: number;
  flagged: number;
  cleared: number;
  contradictions: Array<{ kind: CurriculumItemKind; headline: string; field: string; items: Array<{ id: string; key: string; origin: string; value: string }> }>;
}

// ───── Etapa 3 · Estructura del curso (espejo de course-outline.ts del backend) ─────
export type CourseNodeType = "level" | "module" | "unit" | "lesson";
// [Nodo del árbol]: lecciones con sus recursos, si están vacías (gap) y si el usuario ya las completó
export interface OutlineNode {
  id: string;
  type: CourseNodeType;
  title: string;
  level: CefrLevel;
  topic: string | null;
  kind: CurriculumItemKind | null;
  skill: CurriculumSkill | null;
  items?: Array<{ id: string; key: string; kind: CurriculumItemKind; reviewStatus: ReviewStatus }>;
  gap?: boolean;
  completed?: boolean;
  children: OutlineNode[];
}
export interface CourseOutline {
  courseId: string;
  levels: OutlineNode[];
  summary: { lessons: number; gaps: number; completed: number; nextLessonId: string | null };
}
// [Lección]: contenido completo para estudiar + navegación de la línea de tiempo
export interface LessonView {
  lesson: OutlineNode;
  items: CurriculumItem[];
  path: string[];
  position: { index: number; total: number };
  prevLessonId: string | null;
  nextLessonId: string | null;
}
// [Esquema editable]: lo que envía el editor (id = nodo existente → conserva el progreso)
export interface OutlineLessonInput { id?: string; title: string; topic: string; kind: CurriculumItemKind; skill: CurriculumSkill }
export interface OutlineUnitInput { id?: string; title: string; lessons: OutlineLessonInput[] }
export interface OutlineModuleInput { id?: string; title: string; units: OutlineUnitInput[] }
export interface OutlineLevelInput { id?: string; level: CefrLevel; title?: string; modules: OutlineModuleInput[] }

// ───── Etapa 5 · Certificaciones (espejo de certifications.ts) ─────
export interface Certification {
  id: string;
  name: string;
  language: Language;
  issuer: string;
  levels: Array<{ cefr: CefrLevel; exam: string }>;
  skills: CurriculumSkill[];
  cefrMapping: "official" | "approximate";
  url: string | null;
}
export interface CertificationPractice {
  strategy: "existing" | "cache" | "llm";
  drafts: Array<{ content: Record<string, unknown>; generationId?: string }>;
  generationId?: string;
  certification: Pick<Certification, "id" | "name" | "issuer" | "cefrMapping" | "url">;
  exam: string;
  topic: string;
  notice: string;
}

// ───────── [Artículo de las fichas de vocabulario · 2026-11-02] ─────────
// [Espejo]: backend/src/modules/curriculum/domain/content/vocabulary-article.ts (NestJS vuelve a validar) | [Paradigma]: Funcional (puro)
// de/fr/pt/es: obligatorio en sustantivos · en: opcional (a, an, the) · ru/zh: sin artículos → «No aplica»
export const VOCAB_ARTICLES: Readonly<Record<string, readonly string[]>> = {
  de: ["der", "die", "das"],
  fr: ["le", "la", "l'", "les"],
  pt: ["o", "a", "os", "as"],
  es: ["el", "la", "los", "las"],
  en: ["a", "an", "the"],
  ru: [],
  zh: [],
};
export const ARTICLE_REQUIRED: ReadonlySet<string> = new Set(["de", "fr", "pt", "es"]);
export const normalizeArticle = (a: unknown): string => (typeof a === "string" ? a.trim().toLowerCase().replace(/’/g, "'") : "");
// Sin «Tipo de palabra» no se sabe si es sustantivo → no se exige (nunca se adivina)
export const isNoun = (partOfSpeech: unknown): boolean => typeof partOfSpeech === "string" && /^(sustantivo|nombre|noun)\b/i.test(partOfSpeech.trim());

// [articleInLemma]: la palabra ya trae el artículo escrito («das Obst», «l'eau») → la información existe (fichas antiguas siguen siendo válidas)
export function articleInLemma(language: string, lemma: unknown): string | null {
  if (typeof lemma !== "string") return null;
  const l = lemma.trim().toLowerCase().replace(/’/g, "'");
  return (VOCAB_ARTICLES[language] ?? []).find((a) => (a.endsWith("'") ? l.startsWith(a) && l.length > a.length : l.startsWith(`${a} `))) ?? null;
}

// [vocabularyArticleProblem]: null = correcto · texto = motivo (misma regla que el backend)
export function vocabularyArticleProblem(language: string, c: { lemma?: unknown; article?: unknown; partOfSpeech?: unknown }): string | null {
  const article = normalizeArticle(c.article);
  const allowed = VOCAB_ARTICLES[language] ?? [];
  if (!allowed.length) return article ? "Este idioma no tiene artículos: el artículo no aplica" : null;
  if (article && !allowed.includes(article)) return `Artículo no válido para este idioma (usa: ${allowed.join(", ")})`;
  if (!article && ARTICLE_REQUIRED.has(language) && isNoun(c.partOfSpeech) && !articleInLemma(language, c.lemma)) return `Artículo del sustantivo (${allowed.join(", ")})`;
  return null;
}

// [withArticle]: «das Obst», «l'eau», «the apple» para mostrar en la ficha | si la palabra ya lo lleva escrito, se muestra tal cual (sin «das das Obst»)
export function withArticle(language: string, lemma: string, article: unknown): string {
  const a = normalizeArticle(article);
  if (!a || articleInLemma(language, lemma)) return lemma;
  return a.endsWith("'") ? `${a}${lemma}` : `${a} ${lemma}`;
}
