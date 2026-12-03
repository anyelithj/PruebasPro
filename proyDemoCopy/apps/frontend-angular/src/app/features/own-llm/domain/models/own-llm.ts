import * as z from 'zod'; // [Tree-shaking · Zod 4]: import de namespace (`* as z`) → esbuild empaqueta solo las funciones usadas (con `{ z }` arrastraba Zod entero, ~450 kB)
import { CEFR_LEVELS, LANGUAGES } from '@aula/shared-schemas';
// [Modelo OwnLlm · Dominio]: redacción, errores marcados y corrección (contrato de /api/ai/own-llm/*) + regla pura para marcar el texto | [Patrón]: Schema-First (Zod) + Value Object | [Principio]: SSOT (tipos derivados de los esquemas) + Type-Safe | [Paradigma]: Funcional (sin Angular, sin HTTP)

export const LEVELS = CEFR_LEVELS; // A1–C2 (packages/shared-schemas); FastAPI es la fuente de verdad del alcance (/scope)
export const WRITING_LANGUAGES = LANGUAGES; // Los 7 idiomas de la plataforma (el modelo propio cubre inglés; el resto, el modelo base)
export type WritingLanguage = (typeof WRITING_LANGUAGES)[number];
// [2026-11-24 · textos largos y archivos]: el editor admite 20 000 caracteres; cada PETICIÓN sigue ≤ 2000 (DTO de NestJS y FastAPI) → `chunkText` reparte el texto
export const MAX_TEXT = 20_000;
export const MAX_REQUEST = 2000; // Igual que el DTO de NestJS (MaxLength 2000)
// [CHUNK_TARGET]: tamaño objetivo de cada trozo | ponytail: en CPU el modelo tarda ~90 s con 440 caracteres y el límite por modelo es 120 s → trozos de ~400; subir con GPU
export const CHUNK_TARGET = 400;
// [Detectar idioma · 2026-10-27]: opción por defecto (como GrammarMama) → FastAPI detecta el idioma y lo devuelve en `detected_language`
export const AUTO = 'auto' as const;
export type WritingLanguageOrAuto = WritingLanguage | typeof AUTO;

// [Entrada]: validada antes de llamar a la API (Fail Fast) — NestJS y FastAPI vuelven a validar
export const WritingInputSchema = z.object({
  text: z.string().trim().min(3).max(MAX_REQUEST),
  language: z.enum([...WRITING_LANGUAGES, AUTO]), // `[...tupla, 'auto']`: los 7 idiomas + «Detectar idioma»
  level: z.enum(LEVELS),
  context: z.string().max(400).optional(), // [2026-11-11]: pregunta del avatar a la que responde (diálogos)
});
export type WritingInput = z.infer<typeof WritingInputSchema>;

// [2026-10-28 · Estilo GrammarMama]: + «capitalization» (Mayúsculas) · el orden es el de la leyenda: Ortografía, Mayúsculas, Gramática, Puntuación, Vocabulario, Orden, Estilo
export const ERROR_TYPES = ['spelling', 'capitalization', 'grammar', 'punctuation', 'vocabulary', 'word_order', 'style', 'article', 'transcription'] as const; // [2026-11-02]: + «Artículo» · [2026-11-13]: + «Posible error de dictado» (Anexo A)
export type ErrorType = (typeof ERROR_TYPES)[number];

// [Hallazgo]: `start`/`end` = índices [start, end) sobre el texto original (los calcula el servidor; null si no los encontró)
export const ErrorFindingSchema = z.object({
  type: z.enum(ERROR_TYPES).catch('grammar'), // `.catch` (Zod 4): una categoría nueva del servidor no tumba la corrección entera → «Gramática»
  original: z.string(),
  correction: z.string(),
  explanation_es: z.string(), // SIEMPRE en español (FastAPI lo garantiza)
  start: z.number().int().nonnegative().nullable(),
  end: z.number().int().nonnegative().nullable(),
});
export type ErrorFinding = z.infer<typeof ErrorFindingSchema>;

export const WritingCorrectionSchema = z.object({
  findings: z.array(ErrorFindingSchema),
  corrected_text: z.string(),
  explanation_es: z.string(),
  model_used: z.string(),
  fallback_used: z.boolean(),
  latency_ms: z.number(),
  flags: z.array(z.string()),
  language: z.string().optional(), // [2026-10-27]: idioma con el que se corrigió (el detectado si se pidió «auto»)
  detected_language: z.string().nullish(), // `nullish()` (Zod): null o ausente (respuestas antiguas)
});
export type WritingCorrection = z.infer<typeof WritingCorrectionSchema>;

export const WritingScopeSchema = z.object({
  languages: z.array(z.string()),
  levels: z.array(z.string()),
  max_text_length: z.number(),
});
export type WritingScope = z.infer<typeof WritingScopeSchema>;

// [Segmento]: trozo del texto original; `finding` = índice del hallazgo si está marcado
export interface TextSegment {
  text: string;
  finding: number | null;
}

// [segmentText]: corta el texto en tramos normales y marcados | ignora hallazgos sin posición, fuera de rango o solapados (el primero gana)
// [Paradigma]: Funcional (pura, sin efectos) → se prueba sin Angular
export function segmentText(text: string, findings: readonly ErrorFinding[]): TextSegment[] {
  const marks = findings
    .map((f, i) => ({ start: f.start, end: f.end, i }))
    .filter((m): m is { start: number; end: number; i: number } => m.start !== null && m.end !== null && m.start < m.end && m.end <= text.length)
    .sort((a, b) => a.start - b.start);
  const out: TextSegment[] = [];
  let cursor = 0;
  for (const m of marks) {
    if (m.start < cursor) continue; // Solapado con el anterior
    if (m.start > cursor) out.push({ text: text.slice(cursor, m.start), finding: null });
    out.push({ text: text.slice(m.start, m.end), finding: m.i });
    cursor = m.end;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), finding: null });
  return out;
}

// ───────────────────────── [Textos largos · 2026-11-24] ─────────────────────────
// [Bug]: un texto de ~1000 caracteres agotaba los 120 s del modelo en CPU → 503 «El corrector no está disponible» (y un archivo adjunto nunca se podía corregir)
// [Solución]: se corrige por TROZOS de frases completas (cada uno cabe en el tiempo del modelo) y se unen las respuestas desplazando las posiciones
// [Patrón]: Splitter + Aggregator (Scatter-Gather secuencial) | [Paradigma]: Funcional (puras, sin Angular) → se prueban aparte

export interface TextChunk {
  readonly text: string; // Trozo tal cual (sin recortar → las posiciones cuadran)
  readonly offset: number; // Dónde empieza dentro del texto completo
}

// [chunkText]: frases completas (fin en . ! ? … o salto de párrafo) agrupadas hasta ~`target` caracteres; una frase enorme se parte por espacios (≤ MAX_REQUEST)
// `matchAll` (ES2020) con `[^]*?` (cualquier carácter, perezoso): cada frase con su espacio final → al unir los trozos se recupera el texto exacto
export function chunkText(text: string, target = CHUNK_TARGET): TextChunk[] {
  const sentences = [...text.matchAll(/[^]*?(?:[.!?…]+["'»”)\]]*\s+|\n\s*\n|$)/g)].map((m) => m[0]).filter(Boolean);
  // Frase más larga que una petición → cortes de ≤ MAX_REQUEST − 1 caracteres que acaban en espacio (o al final)
  const pieces = sentences.flatMap((s) => (s.length <= MAX_REQUEST ? [s] : s.match(new RegExp(`[^]{1,${MAX_REQUEST - 1}}(?:\\s|$)`, 'g')) ?? [s]));
  const out: TextChunk[] = [];
  let offset = 0;
  for (const piece of pieces) {
    const last = out.at(-1);
    if (last && last.text.length + piece.length <= target) out[out.length - 1] = { text: last.text + piece, offset: last.offset };
    else out.push({ text: piece, offset });
    offset += piece.length;
  }
  return out.filter((c) => c.text.trim()); // Trozos solo con espacios no se envían
}

// [mergeCorrections]: une las correcciones de los trozos → una sola WritingCorrection sobre el texto completo
// `null` en un trozo = no se pudo corregir → ese trozo queda como estaba (Fail Soft: el resto del texto sí se corrige)
export function mergeCorrections(text: string, chunks: readonly TextChunk[], results: readonly (WritingCorrection | null)[]): WritingCorrection | null {
  const ok = results.filter((r): r is WritingCorrection => r !== null);
  if (!ok.length) return null;
  let corrected = '';
  let cursor = 0;
  const findings: ErrorFinding[] = [];
  chunks.forEach((c, i) => {
    const r = results[i];
    corrected += text.slice(cursor, c.offset) + (r ? r.corrected_text.trim() + (c.text.match(/\s*$/)?.[0] ?? '') : c.text); // Conserva el espacio/párrafo que separaba el trozo
    cursor = c.offset + c.text.length;
    // Posiciones del trozo → posiciones del texto completo (null se queda null)
    for (const f of r?.findings ?? []) findings.push({ ...f, start: f.start === null ? null : f.start + c.offset, end: f.end === null ? null : f.end + c.offset });
  });
  corrected += text.slice(cursor);
  const failed = results.length - ok.length;
  return {
    ...ok[0]!,
    findings,
    corrected_text: corrected,
    explanation_es: ok.map((r) => r.explanation_es).filter(Boolean).join(' '),
    latency_ms: ok.reduce((n, r) => n + r.latency_ms, 0),
    fallback_used: ok.some((r) => r.fallback_used),
    flags: [...new Set(ok.flatMap((r) => r.flags)), ...(failed ? [`partial:${failed}`] : [])], // `partial:N` → la página avisa de N trozos sin corregir
  };
}

// ───────────────────────── [Análisis de calidad · 2026-11-24 · diseño 41 «Calidad C1 Académica»] ─────────────────────────
// Cuatro dimensiones a partir de los hallazgos REALES de la corrección + riqueza léxica (índice de Guiraud = palabras distintas / √palabras) | nada inventado
// [Patrón]: Lookup Table (grupo → tipos) + Value Object | [Paradigma]: Funcional (pura) → se prueba sin Angular
export const QUALITY_GROUPS = {
  spelling: ['spelling', 'capitalization', 'transcription'], // Ortografía & Grafías
  grammar: ['grammar', 'article', 'word_order'], // Gramática & Concordancia
  register: ['vocabulary', 'style', 'punctuation'], // Colocaciones, registro y puntuación
} as const satisfies Record<string, readonly ErrorType[]>;
export type QualityGroup = keyof typeof QUALITY_GROUPS;

export interface QualityRow {
  readonly key: QualityGroup | 'lexicon';
  readonly pct: number; // 0–100
  readonly n: number; // Hallazgos del grupo (léxico: 0)
}
export interface QualityReport {
  readonly rows: readonly QualityRow[];
  readonly guiraud: number; // Índice de Guiraud con un decimal
}

// [guiraudIndex]: palabras distintas (minúsculas, solo letras) / √palabras | `\p{L}` (regex Unicode, ES2018): letras de cualquier idioma
export function guiraudIndex(text: string): number {
  const tokens = text.toLowerCase().match(/[\p{L}'’-]+/gu) ?? [];
  return tokens.length ? Math.round((new Set(tokens).size / Math.sqrt(tokens.length)) * 10) / 10 : 0;
}

// [qualityReport]: % por grupo = 100 − (hallazgos del grupo / palabras) · léxico = Guiraud / 10 (ponytail: escala lineal; ~10 ya es muy alta en textos académicos de 150–400 palabras)
export function qualityReport(text: string, findings: readonly ErrorFinding[]): QualityReport {
  const words = countWords(text);
  const pctOf = (n: number) => (words ? Math.max(0, Math.round(100 * (1 - n / words))) : 100);
  const rows: QualityRow[] = (Object.keys(QUALITY_GROUPS) as QualityGroup[]).map((key) => {
    const types: readonly ErrorType[] = QUALITY_GROUPS[key];
    const n = findings.filter((f) => types.includes(f.type)).length;
    return { key, n, pct: pctOf(n) };
  });
  const guiraud = guiraudIndex(text);
  return { rows: [...rows, { key: 'lexicon', n: 0, pct: Math.min(100, Math.round(guiraud * 10)) }], guiraud };
}

// [countWords]: palabras separadas por espacios (contador del editor)
export const countWords = (text: string): number => (text.trim() ? text.trim().split(/\s+/).length : 0);

// ───────────────────────── [Revisión estilo GrammarMama · 2026-10-27] ─────────────────────────
// [Review]: texto en el editor + sugerencias pendientes (con posición válida, sin solapes, en orden) | aceptar reescribe el texto
// y desplaza las posiciones de las siguientes; ignorar solo quita la sugerencia | [Patrón]: Immutable State + Reducer (funciones puras)
export interface Review {
  readonly text: string;
  readonly findings: readonly ErrorFinding[];
}

type Positioned = ErrorFinding & { start: number; end: number };
const positioned = (f: ErrorFinding, len: number): f is Positioned => f.start !== null && f.end !== null && f.start < f.end && f.end <= len;

// [startReview]: descarta hallazgos sin posición, fuera de rango o solapados (el primero gana) → las marcas y «Aceptar» siempre cuadran
export function startReview(text: string, findings: readonly ErrorFinding[]): Review {
  const sorted = findings.filter((f) => positioned(f, text.length)).sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  const kept: ErrorFinding[] = [];
  for (const f of sorted) if (!kept.length || (f.start ?? 0) >= (kept.at(-1)!.end ?? 0)) kept.push(f); // `Array.at(-1)` (ES2022): último
  return { text, findings: kept };
}

// [acceptFinding]: aplica la sugerencia `i`; si borra una palabra, se lleva un espacio contiguo («I very like» → «I like»)
export function acceptFinding(review: Review, i: number): Review {
  const f = review.findings[i];
  if (!f || !positioned(f, review.text.length)) return review;
  let { start, end } = f;
  const { text } = review;
  if (!f.correction) {
    if (text[end] === ' ') end += 1;
    else if (text[start - 1] === ' ') start -= 1;
  }
  const delta = f.correction.length - (end - start);
  const findings = review.findings
    .filter((_, k) => k !== i)
    .map((g) => ((g.start ?? 0) >= f.end ? { ...g, start: (g.start ?? 0) + delta, end: (g.end ?? 0) + delta } : g)); // `...` (spread): copia inmutable
  return { text: text.slice(0, start) + f.correction + text.slice(end), findings };
}

export const ignoreFinding = (review: Review, i: number): Review => ({ ...review, findings: review.findings.filter((_, k) => k !== i) });

// [acceptAll]: aplica de la última a la primera → las posiciones pendientes nunca se desplazan
export function acceptAll(review: Review): Review {
  let r = review;
  for (let i = r.findings.length - 1; i >= 0; i--) r = acceptFinding(r, i);
  return r;
}

// [countByType]: contador por tipo (leyenda de colores con cifras) | `Partial<Record<…>>` (TS): solo los tipos presentes
export function countByType(findings: readonly ErrorFinding[]): Partial<Record<ErrorType, number>> {
  const out: Partial<Record<ErrorType, number>> = {};
  for (const f of findings) out[f.type] = (out[f.type] ?? 0) + 1;
  return out;
}

// ───── [Corrector pedagógico ÚNICO · Anexo A · 2026-11-13]: espejo de corrector_io.py (FastAPI) ─────
// El MISMO JSON alimenta la revisión previa al envío, la puntuación del turno y la frase a la que responde el avatar | [Principio]: SSOT
export const ANNEX_CATEGORIES = ['ortografia', 'mayuscula', 'puntuacion', 'gramatica', 'vocabulario', 'no_responde_a_la_pregunta', 'posible_error_de_transcripcion'] as const;
export type AnnexCategory = (typeof ANNEX_CATEGORIES)[number];

export const SentenceCorrectionSchema = z.object({
  frase_corregida: z.string(),
  veredicto: z.enum(['correcta', 'con_errores', 'no_responde']),
  errores: z.array(
    z.object({
      categoria: z.enum(ANNEX_CATEGORIES).catch('gramatica'), // `.catch` (Zod 4): categoría nueva del servidor → «Gramática» sin romper la vista
      original: z.string(),
      sugerencia: z.string(),
      explicacion: z.string(),
    }),
  ),
  traduccion: z.string().default(''),
  alternativas_traduccion: z.array(z.object({ tipo: z.enum(['literal', 'natural', 'cercana']), texto: z.string() })).default([]),
  comentario: z.string().default(''),
});
export type SentenceCorrection = z.infer<typeof SentenceCorrectionSchema>;

// [Resultado]: corrección + puntuación (100 solo si «correcta») + trazabilidad (modelo, versión del prompt)
export const CorrectorResultSchema = z.object({
  correccion: SentenceCorrectionSchema,
  puntuacion: z.number().int().min(0).max(100),
  modelo: z.string(),
  respaldo: z.boolean(),
  version_prompt: z.string(),
  latencia_ms: z.number(),
});
export type CorrectorResult = z.infer<typeof CorrectorResultSchema>;

export interface CorrectorInput {
  pregunta_previa?: string;
  texto: string;
  idioma: string;
  nivel: string;
  tema?: string;
  tipo_de_texto?: 'frase' | 'titulo' | 'expresion';
  origen?: 'voz' | 'escrito';
}

// [quoteParts · 2026-11-24 · pedido del usuario]: en la explicación de una sugerencia, lo que va entre comillas se colorea —
// la forma ERRÓNEA en rojo/vinotinto y la CORRECTA en azul | regla: igual a `original` → 'wrong'; igual a `correction` → 'right';
// si no coincide, lo citado tras «en lugar de / instead of / no» es el error y lo demás la forma correcta | Función pura (testeada)
// `split` con grupo de captura (JS): las citas quedan en los índices impares | comillas '…' "…" «…» “…” ‘…’
export type QuoteTone = 'wrong' | 'right' | null;
export function quoteParts(text: string, wrong: string, right: string): { text: string; tone: QuoteTone }[] {
  const norm = (s: string) => s.trim().toLowerCase();
  return text.split(/(['"«“‘][^'"«»“”‘’]+['"»”’])/u).filter(Boolean).map((part, i, all) => {
    if (!/^['"«“‘].+['"»”’]$/u.test(part)) return { text: part, tone: null };
    const inner = norm(part.slice(1, -1));
    if (inner === norm(wrong)) return { text: part, tone: 'wrong' };
    if (inner === norm(right)) return { text: part, tone: 'right' };
    const before = all[i - 1] ?? '';
    return { text: part, tone: /(en lugar de|instead of|\bno\b|incorrect[oa]?|error)\s*$/i.test(before) ? 'wrong' : 'right' };
  });
}
