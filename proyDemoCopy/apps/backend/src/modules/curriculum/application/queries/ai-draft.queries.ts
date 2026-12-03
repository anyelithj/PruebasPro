import { type ExerciseType } from '../../domain/content/curriculum-content.schema';
import { curatedGrammar } from '../../domain/content/grammar-templates'; // [2026-11-13 · Caso D]: reglas verificadas (sin LLM)
import { contentIpa } from '../../../../shared/domain/article-ipa';
import { headline, headlineText, textKey } from '../../domain/headline'; // [Dominio]: titular normalizado compartido (DRY)
import { draftContradiction } from '../../domain/source-comparison'; // [Etapa 4]: comparación con otras fuentes
import { createHash } from 'node:crypto'; // [Node.js crypto]: sha256 determinista para la huella de la petición
import {
  Inject,
  Injectable,
  Optional,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CefrLevel } from '../../../../shared/domain/cefr-level.vo';
import {
  Language,
  LANGUAGE_LABEL,
  DEFAULT_VARIANT,
} from '../../../../shared/domain/language.vo';
import {
  LANGUAGE_SKILL_LABEL_ES,
  LanguageSkill,
} from '../../../../shared/domain/language-skill.vo';
import {
  languageMismatch,
  validateCurriculumContent,
} from '../../domain/content/curriculum-content.schema';
import {
  CurriculumGeneration,
  type GenerationFlags,
} from '../../domain/entities/curriculum-generation.entity';
import {
  CURRICULUM_LLM,
  type CurriculumLlm,
  type LlmMetrics,
} from '../../domain/interfaces/curriculum-llm.interface';
import {
  CURRICULUM_REPOSITORY,
  type ICurriculumRepository,
} from '../../domain/interfaces/curriculum.repository.interface';
import { slugify } from '../../domain/slug';
import {
  applyGrammar,
  needsGrammar,
  withArticle,
} from '../../domain/content/vocabulary-grammar'; // [2026-11-06]: artículo (también deducido del género)
import { articleInLemma } from '../../domain/content/vocabulary-article';
import { NounGrammarService } from '../../../../shared/noun-grammar/noun-grammar.service';
import {
  CURRICULUM_ITEM_KIND_LABEL_ES,
  CurriculumItemKind,
} from '../../domain/value-objects/curriculum-item-kind.vo';
// [Casos de uso de IA del contexto Curriculum]: producen BORRADORES trazables; el autor revisa y guarda | [Patrón]: Pipeline / Chain of Responsibility (existente → caché → LLM) + Port/Adapter + Cache-Aside persistente | [Principio]: SRP + DIP + OCP | [Paradigma]: POO + Funcional
// [Principio de la especificación]: el LLM es un componente especializado, NO la fuente de verdad → primero se reutiliza lo que ya existe; solo lo que falta se genera
// [Garantía]: la salida del LLM pasa por el MISMO esquema Zod que el contenido manual + la regla de coherencia de idioma

// [Versión del prompt]: cambiarla invalida la caché de borradores (evita reutilizar salidas de un prompt antiguo)
export const PROMPT_VERSION = 'content-v7'; // v7 (2026-11-25): regla gramatical con ¿qué es?/cómo/cuándo, texto de lectura y tablas de 7 tipos de oración
// // v6 (2026-11-05): vocabulario con artículo, plural y clasificador por idioma
// // v5 (2026-10-24): reglas gramaticales robustas + ficha de fonema (cuándo/cómo/palabras/frases) → invalida los borradores v4

// [Forma JSON esperada por tipo]: descripción compacta que va dentro del prompt (espejo de curriculum-content.schema.ts) | `Record<Enum, string>` exhaustivo | [Patrón]: Lookup Table
const SHAPE: Readonly<Record<CurriculumItemKind, string>> = {
  [CurriculumItemKind.VOCABULARY]:
    '{"lemma": palabra en el idioma (sustantivo de/fr/pt/es: SIEMPRE con su artículo definido delante, p. ej. "der Tisch", "l\'école"), "partOfSpeech": categoría en español (sustantivo, verbo…), "gender": género si aplica o "", "article": artículo definido del sustantivo o "", "plural": plural con su artículo (p. ej. "die Tische") o "", "classifier": solo zh, clasificador con numeral (p. ej. "一本书") o "", "translationEs": traducción, "ipa": {"value": "/IPA/", "variant": código BCP-47 del idioma (p. ej. fr-FR), "source": "diccionario de referencia"}, "romanization": solo zh/ru o "", "emoji": un emoji que represente la palabra o "", "examples": [{"text": frase en el idioma, "translationEs": traducción}] (2 ejemplos)}',
  // [2026-10-24]: tipos explícitos ("texto", lista de OBJETOS) → los modelos pequeños devolvían explanationEs como lista o los ejemplos como cadenas sueltas y el esquema los rechazaba
  // [2026-11-24 · diseño 12 + Cartilla]: + tarjetas de estructura (afirmativa · negativa · interrogativa con «realidad actual»/«intención pragmática») y 6 ejemplos con modalidad, nota y respuestas → la ficha recién creada ya trae TODOS los bloques
  // [2026-11-25 · pedido del usuario]: + "whatIsEs", "howToUseEs", "whenToUseEs", "reading" (texto que aplica la regla) y tablas de 7 filas: afirmativa, negativa,
  //   interrogativa y las 4 respuestas (corta/larga, positiva/negativa) del MISMO contexto, cada una con su traducción
  [CurriculumItemKind.GRAMMAR_RULE]:
    '{"title": nombre corto de la regla (texto), "structure": fórmula corta (texto, p. ej. "Sujeto + have/has + participio"), "explanationEs": explicación clara en español en UN solo texto de 3-5 frases (cuándo y cómo se usa), "whatIsEs": qué es la regla, en español (2-3 frases), "howToUseEs": cómo se forma y se usa en afirmativa, negativa y pregunta, en español (2-4 frases), "whenToUseEs": cuándo se aplica (situaciones concretas), en español (2-4 frases), "reading": {"title": título corto en el idioma, "text": texto narrativo de 6-8 frases en el idioma, en primera o tercera persona, que use la regla MUCHAS veces en contexto real, "translationEs": su traducción al español}, "forms": {"affirmative": {"pattern": fórmula afirmativa con piezas separadas por " + ", "descriptionEs": para qué sirve (1 frase), "example": frase modelo, "reality": realidad o hecho que expresa (frase corta en el idioma)}, "negative": {igual, en negativa}, "interrogative": {igual, en pregunta; "reality" = intención pragmática en español}}, "examples": [{"text": frase en el idioma, "translationEs": su traducción al español, "mode": "affirmative" | "negative" | "interrogative" | "short_yes" | "short_no" | "long_yes" | "long_no", "note": foco léxico o reducción (corto), "set": número de la tabla}] (14 objetos = 2 tablas)}',
  [CurriculumItemKind.EXAMPLE]:
    '{"text": una frase natural en el idioma, "translationEs": traducción, "romanization": solo zh/ru o ""}',
  [CurriculumItemKind.TRANSLATION]:
    '{"source": texto corto (1-3 frases) en el idioma, "targetEs": traducción al español, "notes": matices o alternativas en español}',
  // [Ficha de fonema · 2026-10-24]: para un sonido como /ɒ/ → cuándo se usa, cómo se pronuncia, palabras y frases donde se oye (la vista añade el audio de cada una)
  [CurriculumItemKind.PRONUNCIATION]:
    '{"text": palabra CLAVE en el idioma donde se oye claramente el sonido, "phoneme": símbolo IPA del sonido practicado SIN barras (p. ej. "ɒ"), "ipa": {"value": "/IPA de la palabra clave/", "variant": código BCP-47 del idioma, "source": "diccionario de referencia"}, "romanization": solo zh/ru o "", "ruleEs": CUÁNDO se usa este sonido: qué letras o combinaciones lo producen y en qué posiciones, en español (2-3 frases), "articulationEs": CÓMO se pronuncia: labios, lengua y mandíbula comparados con un sonido del español (1-2 frases), "words": [{"text": palabra en el idioma que contiene el sonido, "ipa": "/IPA/", "translationEs": traducción}] (5 objetos), "examples": [{"text": frase en el idioma con varias palabras que tienen el sonido, "ipa": "IPA de la frase", "translationEs": traducción al español}] (3 objetos)}',
  [CurriculumItemKind.COMMON_ERROR]:
    '{"incorrect": frase con el error típico de hispanohablantes, "correct": la forma correcta, "explanationEs": por qué es un error, en español}',
  [CurriculumItemKind.EXERCISE]:
    '{"prompt": enunciado (en el idioma; si es de completar, marca el hueco con ___), "type": "multiple_choice", "options": [4 opciones en el idioma], "answerKey": [la opción correcta, copiada EXACTAMENTE de options], "explanationEs": explicación en español}',
  [CurriculumItemKind.RUBRIC]:
    '{"title": nombre de la rúbrica, "criteria": [{"name": criterio, "descriptorEs": qué se evalúa, "maxPoints": entero 1-10, "bands": [{"points": entero, "descriptorEs": descripción}]}] (3-4 criterios)}',
};

// [grammarShape · 2026-11-25 · «N elementos = N tablas con el mismo texto y contexto»]: molde de la regla gramatical con `tables` tablas de 3 ejemplos
//   (afirmativa → su negativa → su pregunta con respuesta corta y larga, MISMA situación; `set` = nº de tabla) | sin número → el molde base (2 tablas)
// [Patrón]: Pure Function (exportada → testeable) | [Principio]: SRP | [Paradigma]: Funcional (`replace` sobre el texto inmutable del molde)
export const GRAMMAR_ROWS = 7; // [2026-11-25]: tipos de oración por tabla (afirmativa · negativa · interrogativa · corta + · corta − · larga + · larga −)
export function grammarShape(tables?: number): string {
  const base = SHAPE[CurriculumItemKind.GRAMMAR_RULE];
  if (!tables) return base;
  // [2026-11-25 · pedido del usuario]: 7 filas por tabla, TODAS sobre la misma situación (p. ej. «You shall come to the party tonight»)
  return base.replace(
    '(14 objetos = 2 tablas)',
    `(${GRAMMAR_ROWS * tables} objetos = ${tables} tablas; en CADA tabla ${GRAMMAR_ROWS} objetos con el MISMO sujeto, verbo y contexto, en este orden de "mode": "affirmative", "negative", "interrogative", "short_yes" (Yes, I do.), "short_no" (No, I don't.), "long_yes" (respuesta completa positiva con un motivo), "long_no" (respuesta completa negativa con un motivo); cada uno con su "translationEs"; "set" = 1…${tables})`,
  );
}

// [grammarGaps · 2026-11-25 · pedido del usuario «la IA no genera la lectura, el ¿qué es?, las estructuras ni las tablas completas»]: qué le falta a una regla
//   generada → solo ESO se pide después en llamadas cortas (los modelos pequeños omiten bloques de un JSON largo) | [Patrón]: Specification | Función pura (testeada)
// [GRAMMAR_LEAN_SHAPE · 2026-11-26 · Fix «La IA tardó demasiado en responder (qwen2.5:3b)» al crear una regla gramatical]: la PRIMERA llamada pide solo
//   la cabecera de la regla (≈ 600 tokens); la lectura, las estructuras y las tablas las pide `completeGrammar` en llamadas cortas con el tiempo que quede.
//   Antes una sola inferencia de ~2 000–6 000 tokens superaba en CPU los 150 s del adaptador → 504 | [Patrón]: Chain of small prompts | [Principio]: Fail Soft
export const GRAMMAR_LEAN_SHAPE =
  '{"title": nombre corto de la regla (texto), "structure": fórmula corta (texto, p. ej. "Sujeto + have/has + participio"), "explanationEs": explicación clara en español en UN solo texto de 3-5 frases, "whatIsEs": qué es la regla (2-3 frases en español), "howToUseEs": cómo se forma en afirmativa, negativa y pregunta (2-4 frases en español), "whenToUseEs": cuándo se aplica (2-4 frases en español)}';
// [GRAMMAR_REQUEST_BUDGET_MS · 2026-11-26]: plazo total de una petición de regla gramatical (< 170 s del BFF) → las llamadas de relleno no empiezan pasado este tiempo
export const GRAMMAR_REQUEST_BUDGET_MS = 160_000;
const GRAMMAR_MIN_CALL_MS = 25_000; // Por debajo de esto una llamada de relleno no alcanza a terminar en CPU → se omite (el docente completa a mano)

export const GRAMMAR_MODES = ['affirmative', 'negative', 'interrogative', 'short_yes', 'short_no', 'long_yes', 'long_no'] as const;
// [CORE_MODES · Fix 2026-11-27 · «La IA completó 0 de 9 tablas»]: el modelo pequeño casi nunca devolvía las 7 filas exactas → la tabla se descartaba entera.
//   Ahora basta con afirmativa + negativa + interrogativa (las respuestas corta/larga se conservan si vienen) | [Principio]: Fail Soft
export const CORE_MODES = ['affirmative', 'negative', 'interrogative'] as const;
export interface GrammarGaps { about: boolean; reading: boolean; forms: boolean; formula: boolean; tables: number[] } // [2026-11-27]: + formula (fórmula canónica maestra)
export function grammarGaps(c: Record<string, unknown>, tables: number): GrammarGaps {
  const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const reading = (c.reading ?? {}) as Record<string, unknown>;
  const text = txt(reading.text);
  const forms = (c.forms ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const examples = Array.isArray(c.examples) ? (c.examples as Record<string, unknown>[]) : [];
  const complete = (n: number) => {
    const modes = new Set(examples.filter((e) => e.set === n).map((e) => e.mode));
    return CORE_MODES.every((m) => modes.has(m));
  };
  return {
    about: !txt(c.whatIsEs) || !txt(c.howToUseEs) || !txt(c.whenToUseEs),
    reading: text.length < 350 || text.split(/(?<=[.!?])\s+/).filter(Boolean).length < 6, // Mínimo un párrafo de ~5 renglones (6+ frases)
    forms: (['affirmative', 'negative', 'interrogative'] as const).some((k) => !txt(forms[k]?.pattern) || !txt(forms[k]?.example) || !txt(forms[k]?.descriptionEs) || !txt(forms[k]?.reality)),
    // [2026-11-27 · pedido del usuario «en gramática SIEMPRE la Fórmula canónica maestra»]: falta si no hay patrón o menos de 2 bloques con fórmula
    formula: !txt((c.formula as Record<string, unknown> | undefined)?.pattern) || (Array.isArray((c.formula as Record<string, unknown> | undefined)?.parts) ? ((c.formula as { parts: Record<string, unknown>[] }).parts.filter((p) => txt(p.pattern)).length < 2) : true),
    tables: Array.from({ length: tables }, (_, i) => i + 1).filter((n) => !complete(n)),
  };
}

// [sameSituation · 2026-11-28]: la negativa y la interrogativa comparten al menos la mitad de las palabras de la afirmativa (misma oración transformada)
//   `Set` (ES2015) + intersección | sin letras (zh) → se acepta (no hay espacios que comparar) | Función pura (testeada)
export function sameSituation(rows: ReadonlyArray<Record<string, unknown>>): boolean {
  const words = (m: string) => new Set(String(rows.find((x) => x.mode === m)?.text ?? '').toLowerCase().split(/[^\p{L}']+/u).filter((w) => w.length > 2));
  const base = words('affirmative');
  if (base.size < 2) return true;
  return ['negative', 'interrogative'].every((m) => [...words(m)].filter((w) => base.has(w)).length >= Math.ceil(base.size / 2));
}

// [tableProblem · 2026-11-30 · «las oraciones son las mismas en todas las tablas» («Ich esse das Essen.» ×9) y «la negativa igual a la afirmativa»]:
//   una tabla se descarta si su afirmativa ya salió en otra tabla, si la negativa es la misma oración o no lleva negación del idioma
//   Función pura (exportada → testeada) | [Patrón]: Specification | [Principio]: Fail Fast (se vuelve a pedir esa tabla)
const NEGATION: Readonly<Record<string, RegExp>> = {
  en: /\b(not|never|no)\b|n't/i,
  de: /\b(nicht|kein\w*|nie)\b/i,
  fr: /\b(ne|pas|jamais)\b|\bn'/i,
  es: /(^|[^\p{L}])(no|nunca)([^\p{L}]|$)/iu,
  pt: /(^|[^\p{L}])(não|nunca)([^\p{L}]|$)/iu,
  ru: /(^|\s)(не|нет)(\s|$)/i,
  zh: /[不没]/,
};
const norm = (t: unknown) => String(t ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function tableProblem(rows: ReadonlyArray<Record<string, unknown>>, used: readonly string[], language: string): string | null {
  const text = (m: string) => String(rows.find((x) => x.mode === m)?.text ?? '');
  const aff = norm(text('affirmative'));
  if (used.some((u) => norm(u) === aff)) return 'repeated';
  if (norm(text('negative')) === aff) return 'negative-equal';
  const neg = NEGATION[language];
  if (neg && !neg.test(text('negative'))) return 'no-negation';
  return null;
}
// [SHORT_MAX_WORDS · 2026-11-30 · «falta la pregunta corta»]: la respuesta corta es corta («Yes, I do.» / «Ja, gern.») → más de 6 palabras no se guarda como corta
export const SHORT_MAX_WORDS = 6;
// [DAILY_SITUATIONS · 2026-11-30 · «oraciones de la vida cotidiana, distintas en cada tabla»]: situación fija por nº de tabla → el modelo pequeño no repite la misma
const DAILY_SITUATIONS = ['en casa por la mañana', 'en el trabajo', 'en el supermercado', 'con amigos el fin de semana', 'en el colegio o la universidad', 'de viaje', 'en un restaurante', 'en el médico', 'en la cocina preparando la cena', 'haciendo deporte'];

// [Tokens de salida por elemento · 2026-10-24]: margen según la longitud de la forma JSON | `Partial<Record>`: el resto usa 450
const TOKENS_PER_ITEM: Readonly<Partial<Record<CurriculumItemKind, number>>> = {
  [CurriculumItemKind.GRAMMAR_RULE]: 700, // [2026-11-26]: cabecera ligera (GRAMMAR_LEAN_SHAPE); el resto lo completa `completeGrammar` en llamadas cortas · antes 1800 // [2026-11-25]: + ¿qué es?/cómo/cuándo, texto de lectura y 14 filas (antes 1200) | [2026-11-24]: + forms y 6 ejemplos con modalidad/respuestas (antes 650 → JSON cortado) | ponytail: ~120 s en CPU, cerca del límite de 150 s; si se corta, subir CURRICULUM_LLM_TIMEOUT_MS
  [CurriculumItemKind.PRONUNCIATION]: 800,
  [CurriculumItemKind.RUBRIC]: 700,
};

// [Instrucciones por tipo · 2026-10-24]: cada tipo recibe SOLO las reglas que le aplican (antes la regla gramatical recibía también las de traducción, IPA y género → confundía al modelo)
// [Patrón]: Lookup Table + Strategy | [Principio]: ISP aplicado al prompt (cada tipo, sus instrucciones)
const LEXICAL = new Set<CurriculumItemKind>([
  CurriculumItemKind.VOCABULARY,
  CurriculumItemKind.PRONUNCIATION,
]); // Llevan IPA de palabra
// [ARTICLE_EXERCISE · 2026-11-05]: en ejercicios con sustantivos se evalúa el artículo (o el clasificador): las opciones difieren en él y la respuesta lo incluye
const ARTICLE_EXERCISE: Readonly<Partial<Record<Language, string>>> = {
  [Language.DE]:
    'Si el ejercicio usa sustantivos, al menos la mitad deben evaluar el artículo correcto (der/die/das) o el plural: las opciones solo difieren en el artículo y la respuesta lo incluye (p. ej. "___ Tisch" → "der").',
  [Language.FR]:
    'Si el ejercicio usa sustantivos, al menos la mitad deben evaluar el artículo correcto (le/la/l’/les): las opciones difieren en el artículo y la respuesta lo incluye.',
  [Language.PT]:
    'Si el ejercicio usa sustantivos, al menos la mitad deben evaluar el artículo correcto (o/a/os/as): las opciones difieren en el artículo y la respuesta lo incluye.',
  [Language.ES]:
    'Si el ejercicio usa sustantivos, al menos la mitad deben evaluar el artículo correcto (el/la/los/las): las opciones difieren en el artículo y la respuesta lo incluye.',
  [Language.EN]:
    'Si el ejercicio usa sustantivos, incluye preguntas sobre a/an/the y sobre contables e incontables (sin artículo cuando el inglés no lo usa).',
  [Language.ZH]:
    'Si el ejercicio usa sustantivos con números o cantidades, al menos la mitad deben evaluar el clasificador correcto (个/本/张…): las opciones difieren en el clasificador.',
};

const KIND_RULES: Readonly<Partial<Record<CurriculumItemKind, string>>> = {
  // [2026-11-05 · Regla obligatoria de vocabulario]: cada sustantivo es una unidad gramatical completa (artículo/género/plural/clasificador según el idioma)
  [CurriculumItemKind.VOCABULARY]:
    'Vocabulario: si es sustantivo, incluye SIEMPRE sus datos gramaticales según el idioma. Alemán: "lemma" con der/die/das ("der Tisch"), "plural" con artículo ("die Tische"), "gender". Francés: "lemma" con le/la/l\' ("le livre", "l\'école"), "plural" ("les livres"), "gender" masculino o femenino. Portugués: "lemma" con o/a ("o livro"), "plural" con os/as ("os livros"), "gender". Español: "lemma" con el/la ("el libro"), "plural" con los/las ("los libros"), "gender". Inglés: "lemma" con a/an/the solo cuando el uso natural lo pide ("a book", "an apple"; incontables sin artículo: "water") y en "partOfSpeech" indica contable o incontable. Ruso: SIN artículo; "gender" masculino/femenino/neutro y "plural" en nominativo plural. Mandarín: SIN artículo; "lemma" en caracteres, "romanization" con pinyin y "classifier" con numeral ("一本书"). No traduzcas literalmente los artículos de un idioma a otro.',
  [CurriculumItemKind.GRAMMAR_RULE]:
    'Regla gramatical: "title" es el nombre de la regla en español o en el idioma (p. ej. "Present perfect"); si creas varias, cada una trata un ASPECTO DISTINTO del tema (afirmativa, negativa, preguntas, usos…) con un título diferente. "explanationEs" es UN texto (no una lista). Cada ejemplo es un OBJETO con "text" en el idioma y "translationEs" en español.',
  [CurriculumItemKind.PRONUNCIATION]:
    'Pronunciación: si el tema es un fonema (p. ej. "/ɒ/ · hot"), TODO el recurso trata de ESE sonido: "phoneme" es ese símbolo, y la palabra clave, las 5 palabras y las 3 frases lo contienen. Explica en "ruleEs" cuándo aparece (grafías y posiciones) y en "articulationEs" cómo se produce. Si creas varios, cada uno usa una palabra clave distinta. Toda "translationEs" va en ESPAÑOL (nunca en inglés).',
  // [2026-11-27 · pedido del usuario: enunciados mezclados («__le manger pourrais-je… ? ___l’manger / ____ le manger») y dos preguntas en una]
  [CurriculumItemKind.EXERCISE]:
    'Ejercicio: TODOS evalúan exactamente el tema indicado (p. ej. tema "adjetivos posesivos" → el hueco es el posesivo: "Moi, j’ai un chien. C’est ___ chien." → "mon"). NUNCA escribas la respuesta entre paréntesis; como pista solo se admite el infinitivo en temas de verbos. Nunca resaltes palabras con __palabra__; como máximo UN hueco ___ por enunciado; verdadero/falso y respuesta abierta no llevan huecos. Cada uno evalúa UNA sola cosa del tema con UNA sola pregunta o frase corta y natural (nunca juntes dos preguntas ni copies las opciones dentro del enunciado). Usa ___ SOLO para el hueco del enunciado, nunca dentro de las opciones. Las opciones son palabras o formas reales y bien escritas del idioma; solo una es correcta. Si el tema es de verbos, evalúa la conjugación correcta del verbo (p. ej. "Nous ___ (manger) à midi." → "mangeons"), no artículos.',
};

// [VERB_TOPIC · 2026-11-27]: temas de verbos, tiempos o conjugación → los ejercicios NO evalúan artículos (antes salía «le manger») | `i` (RegExp): sin mayúsculas
export const VERB_TOPIC = /verb|tiempo|presente|pasado|pret[eé]rito|futuro|condicional|subjuntivo|imperativo|conjuga|tense|temps|zeit|tempo/i;

// [Qué es un "tema" según el tipo]: orienta a la IA para que las sugerencias encajen con lo que se va a crear | [Patrón]: Lookup Table
const TOPIC_HINT: Readonly<Record<CurriculumItemKind, string>> = {
  [CurriculumItemKind.VOCABULARY]:
    'campos léxicos, p. ej. "La familia", "La ropa"',
  [CurriculumItemKind.GRAMMAR_RULE]:
    'estructuras gramaticales, p. ej. "Presente simple", "Artículos definidos"',
  [CurriculumItemKind.EXAMPLE]:
    'situaciones comunicativas, p. ej. "Pedir en un restaurante", "Presentarse"',
  [CurriculumItemKind.TRANSLATION]:
    'situaciones o textos cortos, p. ej. "Correo formal", "Indicaciones en la calle"',
  [CurriculumItemKind.PRONUNCIATION]:
    'sonidos o grupos de palabras, p. ej. "Vocales nasales", "Números"',
  [CurriculumItemKind.COMMON_ERROR]:
    'errores típicos de hispanohablantes, p. ej. "Falsos amigos", "Uso de preposiciones"',
  [CurriculumItemKind.EXERCISE]:
    'contenidos evaluables, p. ej. "Verbos regulares en presente", "Vocabulario de la casa"',
  [CurriculumItemKind.RUBRIC]:
    'tareas de expresión, p. ej. "Descripción de una persona", "Correo informal"',
};

// [EXERCISE_SHAPE · 2026-11-26 · pedido del usuario «escoger el tipo de preguntas»]: molde JSON por tipo de pregunta | `Record<ExerciseType, string>` (TS): uno por tipo, sin olvidar ninguno
const EXERCISE_SHAPE: Readonly<Record<ExerciseType, string>> = {
  multiple_choice: SHAPE[CurriculumItemKind.EXERCISE]!,
  true_false:
    '{"prompt": afirmación en el idioma que el alumno marca como verdadera o falsa, "type": "true_false", "options": ["True", "False"], "answerKey": ["True"] o ["False"], "explanationEs": por qué, en español}',
  fill_blank:
    '{"prompt": frase en el idioma con UN hueco marcado ___, "type": "fill_blank", "answerKey": [la palabra exacta que va en el hueco y, si las hay, variantes aceptadas], "explanationEs": explicación en español}',
  open_answer:
    '{"prompt": pregunta abierta en el idioma que se responde con una frase, "type": "open_answer", "answerKey": [1-3 respuestas modelo correctas en el idioma], "explanationEs": qué se espera, en español}',
};

// [repairExercise · 2026-11-26 · Fix 422 «La IA devolvió un contenido no válido» / «Al menos una respuesta»]: los modelos pequeños responden la clave como
//   letra («B»), número («2»), con otra capitalización o en `answer`/`correctAnswer` → se mapea a la opción REAL; nada se inventa
//   Exportada para el test | [Patrón]: Normalizer (Anti-Corruption Layer LLM → dominio) | [Paradigma]: Funcional sobre una copia
export function repairExercise(draft: Record<string, unknown>, type?: ExerciseType): void {
  if (type) draft.type = type; // El autor eligió el tipo → manda sobre el del modelo
  // [2026-11-27 · «La IA creó 2 de 10» por rechazos]: lo que se puede ARREGLAR sin inventar se arregla en vez de descartar el ejercicio
  //   · «__porte__» → «porte» (marca de resaltado del modelo) | `replace` con grupo (RegExp) | [Principio]: Fail Soft
  if (typeof draft.prompt === 'string') draft.prompt = draft.prompt.replace(/__([^_\s][^_]*?)__/g, '$1');
  try {
    fixExercise(draft);
  } finally {
    stripAnswerHint(draft); // Siempre al final: la clave ya está normalizada
  }
}

// [stripAnswerHint · 2026-11-27 · pedido del usuario «no me queda claro por qué estas palabras están en paréntesis (schwarze)»]: el modelo ponía la RESPUESTA
//   entre paréntesis junto al hueco → se quita el paréntesis que contiene la clave (o es contenido en ella); el infinitivo de pista («(manger)» → «mangeons») se conserva
//   porque no es la respuesta | [Patrón]: Normalizer | Función pura sobre la copia
export function stripAnswerHint(draft: Record<string, unknown>): void {
  if (typeof draft.prompt !== 'string') return;
  const keys = (Array.isArray(draft.answerKey) ? draft.answerKey : []).map((k) => String(k).trim().toLowerCase()).filter((k) => k && k !== 'true' && k !== 'false');
  if (!keys.length) return;
  draft.prompt = draft.prompt
    .replace(/\s*\(([^()]{1,40})\)/g, (all, inner: string) => {
      const h = inner.trim().toLowerCase();
      // Igual a la clave o una forma de ella («schwarz» ↔ «schwarze»); «(manger)» → «mangeons» NO coincide y se conserva como pista
      return keys.some((k) => k === h || (h.length >= 4 && k.length >= 4 && (k.startsWith(h) || h.startsWith(k)))) ? '' : all;
    })
    .trim();
}

function fixExercise(draft: Record<string, unknown>): void {
  const alt = draft.answerKey ?? draft.answer ?? draft.correctAnswer ?? draft.correct ?? draft.answers; // `??` (ES2020): primera clave presente
  const keys = (Array.isArray(alt) ? alt : alt == null ? [] : [alt]).map((k) => String(k).trim()).filter(Boolean);
  const options = Array.isArray(draft.options) ? draft.options.map((o) => String(o).trim()).filter(Boolean) : [];
  const norm = (t: string) => t.toLowerCase().replace(/^[a-h][).:-]\s+/, '').replace(/[.!?]+$/, '').trim(); // «b) Apple.» → «apple»
  if (draft.type === 'true_false') {
    // [2026-11-27 · «Verdadero/falso y respuesta abierta no llevan huecos»]: el modelo devolvió un ejercicio de hueco con su palabra → se completa la frase
    //   con esa palabra (afirmación verdadera) en lugar de descartarlo
    const word = keys.find((k) => !/^(true|false|verdadero|falso|vrai|faux|wahr|falsch|v|f)$/i.test(k));
    if (typeof draft.prompt === 'string' && (draft.prompt.match(/_{3,}/g) ?? []).length === 1 && word) {
      draft.prompt = draft.prompt.replace(/_{3,}/, word);
      keys.splice(0, keys.length, 'True');
    }
    draft.options = ['True', 'False'];
    draft.answerKey = keys.map((k) => (/^(true|verdadero|vrai|wahr|v|t|yes|sí|si)$/i.test(k) ? 'True' : /^(false|falso|faux|falsch|f|no|non|nein)$/i.test(k) ? 'False' : k));
    return;
  }
  if (draft.type === 'multiple_choice' && options.length) {
    draft.options = options.map((o) => o.replace(/^[A-H][).:-]\s+/, '')); // «A) apple» → «apple»
    const opts = draft.options as string[];
    draft.answerKey = keys.map((k) => {
      if (opts.includes(k)) return k;
      const letter = /^([A-H])[).:]?$/i.exec(k); // «B» / «b)» → índice 1
      if (letter) return opts[letter[1]!.toUpperCase().charCodeAt(0) - 65] ?? k;
      const num = /^(\d)$/.exec(k); // «2» → índice 1
      if (num) return opts[Number(num[1]) - 1] ?? k;
      return opts.find((o) => norm(o) === norm(k)) ?? k;
    });
    return;
  }
  if (draft.type !== 'multiple_choice') delete draft.options; // fill_blank / open_answer: sin opciones
  // [2026-11-27]: respuesta abierta con un hueco → se pide completar la frase entera (la respuesta modelo es la frase con la palabra) en vez de descartarla
  if (draft.type === 'open_answer' && typeof draft.prompt === 'string' && (draft.prompt.match(/_{3,}/g) ?? []).length === 1 && keys[0] && !keys[0].includes(' ')) {
    const full = draft.prompt.replace(/_{3,}/, keys[0]);
    draft.prompt = draft.prompt.replace(/_{3,}/, '…');
    keys.splice(0, keys.length, full);
  }
  draft.answerKey = keys;
}

// [exerciseProblem · 2026-11-27 · pedido del usuario «frases con más de tres huecos, opciones que son enunciados, verdadero/falso con huecos»]:
//   control de calidad DETERMINISTA del ejercicio que devuelve la IA → si falla, el elemento se descarta y se vuelve a pedir (no se guarda basura)
//   Reglas: sin marcas «__palabra__» · como máximo UN hueco ___ (y solo en opción múltiple / completar) · completar = exactamente un hueco ·
//   opción múltiple = 3-4 opciones distintas, cortas (≤ 4 palabras), sin huecos y con UNA sola correcta que esté entre ellas
//   [Patrón]: Specification (regla de calidad pura) | [Principio]: Fail Fast + SRP | [Paradigma]: Funcional — exportada para el test
export function exerciseProblem(c: Record<string, unknown>): string | null {
  const prompt = String(c.prompt ?? '');
  const blanks = (prompt.match(/_{3,}/g) ?? []).length; // `match` + /g: cuántos huecos ___ hay
  const options = Array.isArray(c.options) ? c.options.map((o) => String(o).trim()) : [];
  const keys = Array.isArray(c.answerKey) ? c.answerKey.map((k) => String(k).trim()) : [];
  if (/__[^_\s][^_]*__/.test(prompt)) return 'Enunciado con marcas «__palabra__»: escribe la frase sin resaltar.';
  if (blanks > 1) return 'Enunciado con más de un hueco: usa UN solo ___.';
  if ((c.type === 'true_false' || c.type === 'open_answer') && blanks) return 'Verdadero/falso y respuesta abierta no llevan huecos ___.';
  if (c.type === 'fill_blank' && blanks !== 1) return 'Completar el hueco necesita exactamente un ___.';
  if (c.type === 'multiple_choice') {
    if (options.length < 3 || new Set(options.map((o) => o.toLowerCase())).size !== options.length) return 'Opción múltiple: 3-4 opciones distintas.';
    if (options.some((o) => /_{2,}/.test(o) || o.split(/\s+/).length > 4)) return 'Las opciones deben ser palabras o expresiones cortas, sin huecos.';
    if (keys.length !== 1 || !options.includes(keys[0]!)) return 'Opción múltiple: exactamente UNA respuesta correcta, copiada de las opciones.';
  }
  return null;
}

// [articleNoun · 2026-11-30 · «contradicción: ¿der o das? para "Auto"»]: ¿el ejercicio pregunta el ARTÍCULO de un sustantivo? → el sustantivo
//   (entre comillas en el enunciado o tras el hueco: «'Auto'», «___ Auto») · solo si las opciones/la clave son artículos del idioma | Función pura (testeada)
//   [Patrón]: Specification | null = no es una pregunta de artículo
export const DEFINITE_ARTICLES: Readonly<Record<string, readonly string[]>> = {
  de: ['der', 'die', 'das'],
  fr: ['le', 'la', "l'", 'les'],
  es: ['el', 'la', 'los', 'las'],
  pt: ['o', 'a', 'os', 'as'],
};
export function articleNoun(c: Record<string, unknown>, language: string): string | null {
  const arts = DEFINITE_ARTICLES[language];
  if (!arts) return null;
  const prompt = String(c.prompt ?? '');
  const options = Array.isArray(c.options) ? c.options.map((o) => String(o).trim().toLowerCase()) : [];
  const keys = Array.isArray(c.answerKey) ? c.answerKey.map((k) => String(k).trim().toLowerCase()) : [];
  const asks = (options.length > 1 && options.filter((o) => arts.includes(o)).length >= 2) || keys.some((k) => arts.includes(k)) || /art[ií]culo|article|artikel/i.test(prompt);
  if (!asks) return null;
  const quoted = /['‘’"“”«]([\p{Lu}\p{Ll}][\p{L}-]{1,30})['‘’"“”»]/u.exec(prompt)?.[1]; // `\p{L}` (Unicode RegExp): letras de cualquier idioma
  const afterBlank = /_{2,}\s+([\p{L}-]{2,30})/u.exec(prompt)?.[1];
  return quoted ?? afterBlank ?? null;
}

// [altKeyword · 2026-11-27]: ficha de pronunciación con la palabra clave repetida → primera de sus `words` que cumpla `free` pasa a ser la clave (con su IPA)
//   y la clave antigua queda como palabra | Función pura (exportada → testeable) | [Paradigma]: Funcional (copia, sin mutar)
export function altKeyword(c: Record<string, unknown>, free: (c: Record<string, unknown>) => boolean): Record<string, unknown> | null {
  const words = Array.isArray(c.words) ? (c.words as Array<Record<string, unknown>>) : [];
  for (const w of words) {
    if (typeof w.text !== 'string' || !w.text.trim()) continue;
    const ipa = { ...((c.ipa as Record<string, unknown>) ?? {}), value: typeof w.ipa === 'string' ? w.ipa : '' };
    const rest = [...words.filter((x) => x !== w), { text: c.text, ipa: (c.ipa as { value?: string } | undefined)?.value ?? '' }];
    const uniq = rest.filter((x, i) => rest.findIndex((y) => String(y.text) === String(x.text)) === i); // Sin palabras repetidas | `findIndex` (ES2015)
    const next = { ...c, text: w.text, ipa, words: uniq };
    if (free(next)) return next;
  }
  return null;
}

// `export interface` (TS): entrada común de las consultas (la valida el DTO en presentación)
export interface DraftTarget {
  language: Language;
  level: CefrLevel;
  skill: LanguageSkill;
}

// [Estrategia usada]: para la UI y el registro → deja claro si se gastó cómputo de LLM o no
export type DraftStrategy = 'existing' | 'cache' | 'llm' | 'template'; // [2026-11-13 · Caso D]: + plantilla curada (sin LLM)

// [Borrador individual]: un elemento del lote con su registro trazable
export interface DraftItem {
  content: Record<string, unknown>;
  generationId?: string;
}

// `export interface` (TS): respuesta del caso de uso (lo que ve el autor antes de guardar)
export interface DraftResult {
  strategy: DraftStrategy;
  llmRequired: boolean; // LLM_REQUIRED de la especificación
  content: Record<string, unknown>; // Primer elemento (compatibilidad con clientes de un solo elemento)
  drafts: DraftItem[]; // [Lote]: todos los elementos generados (1…MAX_BATCH)
  generationId?: string; // Id del registro trazable (cache/llm) → se enlaza al recurso al guardar
  existingItemId?: string; // strategy=existing: el recurso que ya cubre este tema
  trace?: CurriculumGeneration; // Traza completa (modelo, tokens, latencia…)
}

export const MAX_BATCH = 10; // Máximo de elementos por generación (límite de contexto del modelo local)
// [Presupuesto de reintentos · 2026-10-27]: un lote de 3 elementos tarda 1–2 min en CPU; antes se encadenaban hasta 3 inferencias por petición (≈ 6 min)
// y el formulario repetía además los lotes incompletos → ~6,5 min para crear 10 recursos. Ahora no se EMPIEZA otro intento pasado este plazo: se devuelve lo válido
// y el cliente pide solo lo que falta | [Patrón]: Deadline (presupuesto de tiempo) | [Principio]: Fail Fast — la petición siempre cabe en los 300 s del BFF
export const DRAFT_BUDGET_MS = 90_000;
export const PRONUNCIATION_COMPLETE_MS = 150_000; // [2026-11-30]: tiempo para completar los bloques de la ficha del fonema tras el plazo del borrador
// [Tope de exclusiones en el prompt · 2026-10-27]: cada titular excluido son tokens que el CPU evalúa antes de generar (80 → 40 ≈ −10/20 s por llamada) | los repetidos igual se filtran después
const EXCLUDE_IN_PROMPT = 40;
const ROMANIZED = new Set<Language>([Language.ZH, Language.RU]); // Solo estos idiomas llevan romanización
const GENDERED = new Set<Language>([
  Language.ES,
  Language.FR,
  Language.DE,
  Language.PT,
  Language.RU,
]); // Idiomas con género gramatical (en y zh no)

// [sameAsWord]: la traducción repite la palabra original (p. ej. hoodie → "hoodie") → posible error del modelo o préstamo | [Paradigma]: Funcional (pura)
export const sameAsWord = (c: Record<string, unknown>): boolean =>
  typeof c.lemma === 'string' &&
  typeof c.translationEs === 'string' &&
  slugify(c.lemma) !== '' &&
  slugify(c.lemma) === slugify(c.translationEs);

// [requestHash]: huella normalizada (minúsculas, sin tildes vía slug) → "La Familia" y "la familia" son la misma petición | [Paradigma]: Funcional (pura)
export function requestHash(
  input: DraftTarget & {
    kind: CurriculumItemKind;
    topic: string;
    count?: number;
  },
): string {
  return createHash('sha256')
    .update(
      [
        input.kind,
        input.language,
        input.level,
        input.skill,
        slugify(input.topic),
        input.count ?? 1,
        PROMPT_VERSION,
      ].join('|'),
    )
    .digest('hex');
}

export { withArticle } from '../../domain/content/vocabulary-grammar'; // [2026-11-06]: movido al dominio (compatibilidad de imports)

// [cleanDraft]: correcciones deterministas SIN inventar contenido | [Paradigma]: Funcional
// - variante IPA ausente → la del idioma · - romanización solo en zh/ru (los modelos pequeños la inventan para otros idiomas)
function cleanDraft(language: Language, raw: unknown): Record<string, unknown> {
  const draft = normalizeShape(
    (raw && typeof raw === 'object' && !Array.isArray(raw)
      ? { ...raw }
      : {}) as Record<string, unknown>,
  );
  normalizeIpa(draft);
  clipOptionalTexts(draft);
  const ipa = draft.ipa as { value?: string; variant?: string } | undefined;
  if (ipa?.value && !ipa.variant) ipa.variant = DEFAULT_VARIANT[language];
  // [answerKey · 2026-10-20]: los modelos pequeños devuelven a veces la respuesta como texto ("A") en vez de lista (["A"]) → se envuelve (no se inventa nada)
  if (typeof draft.answerKey === 'string') draft.answerKey = [draft.answerKey];
  // [Chino · 2026-10-20]: el modelo pone el pinyin en el campo principal y los caracteres en `romanization` → se intercambian si es así
  if (language === Language.ZH) swapPinyin(draft);
  withArticle(language, draft); // [2026-11-05]: la palabra se guarda con su artículo (der Tisch)
  contentIpa(language, draft); // [2026-11-06]: … y su IPA también (der Tisch → /deːɐ̯ tɪʃ/)
  if (!GENDERED.has(language)) delete draft.gender; // [Determinista]: el inglés y el chino no tienen género gramatical (evita "skirt · femenino")
  if (!ROMANIZED.has(language)) {
    delete draft.romanization; // `delete` (JS): quita la propiedad del objeto copiado
    // `Object.entries/fromEntries` (ES2019): cada ejemplo sin su romanización
    if (Array.isArray(draft.examples))
      draft.examples = (draft.examples as Array<Record<string, unknown>>).map(
        (e) =>
          Object.fromEntries(
            Object.entries(e).filter(([k]) => k !== 'romanization'),
          ),
      );
  }
  return draft;
}

// [Normalización de forma · 2026-10-24]: correcciones ESTRUCTURALES sin inventar contenido — los modelos locales pequeños (qwen2.5:3b) devuelven a menudo:
//   · claves sin el sufijo "Es" ("explanation", "translation") o sinónimos ("formula", "rule") → se renombran
//   · textos como lista de frases (["Se usa…", "Se forma…"]) → se unen en un texto
//   · ejemplos como cadenas («I have eaten - He comido») → objeto {text, translationEs}; los que no traen traducción se descartan (el esquema la exige)
// [Bug que corrige]: las reglas gramaticales generadas por IA fallaban con «La IA devolvió un contenido no válido (explanationEs: Expected string…)»
// [Patrón]: Normalizer / Anti-Corruption Layer (LLM → dominio) | [Paradigma]: Funcional (copia, sin efectos fuera)
const KEY_ALIASES: Readonly<Record<string, string>> = {
  explanation: 'explanationEs',
  explicacion: 'explanationEs',
  translation: 'translationEs',
  traduccion: 'translationEs',
  formula: 'structure',
  pattern: 'structure',
  rule: 'ruleEs',
  articulation: 'articulationEs',
  example: 'examples',
};
const TEXT_FIELDS = [
  'title',
  'structure',
  'explanationEs',
  'ruleEs',
  'articulationEs',
  'translationEs',
  'text',
  'lemma',
] as const;
// [Separadores habituales]: «frase - traducción» / «frase = traducción» / «frase → traducción» (PAIR_RE) y «frase (traducción)» (PAREN_RE) | `+?` (RegExp): captura perezosa → corta en el PRIMER separador
const PAIR_RE = /^(.+?)\s+(?:[-–—=→]|->)\s+(.+)$/;
const PAREN_RE = /^(.+?)\s*\((.+)\)\s*$/;

function renameKeys(o: Record<string, unknown>): Record<string, unknown> {
  // `Object.entries/fromEntries` (ES2019): renombra solo si la clave canónica no existe ya
  return Object.fromEntries(
    Object.entries(o).map(([k, v]) => {
      const canonical = KEY_ALIASES[k];
      return canonical && !(canonical in o) ? [canonical, v] : [k, v];
    }),
  );
}

// [toExample]: objeto o cadena → {text, translationEs} | null si no hay traducción posible (no se inventa)
function toExample(e: unknown): Record<string, unknown> | null {
  if (typeof e === 'string') {
    const m = PAIR_RE.exec(e.trim()) ?? PAREN_RE.exec(e.trim()); // `??` (ES2020): primer patrón que encaje
    return m ? { text: m[1].trim(), translationEs: m[2].trim() } : null;
  }
  if (!e || typeof e !== 'object') return null;
  const o = renameKeys(withoutNulls(e as Record<string, unknown>)); // Sin `null` en romanization/translationEs opcionales
  return typeof o.text === 'string' &&
    typeof o.translationEs === 'string' &&
    o.translationEs.trim()
    ? o
    : null;
}

// [withoutNulls · 2026-10-24]: los modelos locales devuelven `null` en campos opcionales ("gender": null, "source": null) y Zod solo admite `undefined` → 422 «expected string, received null» en vocabulario francés | `null` = «sin dato» → se quita la clave (no se inventa nada) | [Paradigma]: Funcional (copia)
const withoutNulls = (o: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null)); // `Object.fromEntries` (ES2019): reconstruye el objeto sin las claves nulas

// [normalizeIpa · 2026-10-24]: IPA como cadena ("/mɛ.zɔ̃/") → {value}; objeto con `value` vacío → sin IPA (es opcional en vocabulario y FastAPI la completa después) | [Patrón]: Normalizer
function normalizeIpa(d: Record<string, unknown>): void {
  const ipa = d.ipa;
  if (typeof ipa === 'string') {
    if (ipa.trim()) d.ipa = { value: ipa.trim() };
    else delete d.ipa;
    return;
  }
  if (!ipa || typeof ipa !== 'object' || Array.isArray(ipa)) return; // Forma desconocida: el esquema dará el error legible
  const clean = withoutNulls(ipa as Record<string, unknown>);
  if (typeof clean.value !== 'string' || !clean.value.trim()) delete d.ipa;
  else d.ipa = clean;
}

// [Topes de los textos opcionales cortos]: espejo de curriculum-content.schema (partOfSpeech ≤ 40, gender ≤ 20, emoji ≤ 16) | un "sustantivo masculino singular contable…" demasiado largo se recorta por palabra en vez de rechazar el recurso entero
const OPTIONAL_TEXT_LIMITS: Readonly<Record<string, number>> = {
  partOfSpeech: 40,
  gender: 20,
};
function clipOptionalTexts(d: Record<string, unknown>): void {
  for (const [field, max] of Object.entries(OPTIONAL_TEXT_LIMITS)) {
    const v = d[field];
    if (typeof v !== 'string' || v.length <= max) continue;
    const cut = v.slice(0, max); // `slice` (JS): primeros `max` caracteres
    const lastSpace = cut.lastIndexOf(' ');
    d[field] = (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trim(); // Corta en el último espacio → nunca media palabra
  }
  // [Emoji]: un "emoji" larguísimo no es un emoji (el modelo escribió texto) → se descarta (apoyo visual opcional)
  if (typeof d.emoji === 'string' && [...d.emoji].length > 4) delete d.emoji; // `[...str]` (ES2015): cuenta puntos de código, no unidades UTF-16
}

// [readableProblems · 2026-10-24]: mensajes de Zod (inglés técnico) → español para el docente: «gender: tipo incorrecto (llegó vacío)» en vez de «Invalid input: expected string, received null» | [Patrón]: Error Translation | [Paradigma]: Funcional (pura)
const TYPE_ES: Readonly<Record<string, string>> = {
  string: 'texto',
  object: 'objeto',
  array: 'lista',
  number: 'número',
  null: 'vacío (null)',
  boolean: 'sí/no',
};
export function readableProblem(problem: string): string {
  return problem
    .replace(
      /Invalid input: expected (\w+), received undefined/g,
      'falta el campo',
    )
    .replace(
      /Invalid input: expected (\w+), received (\w+)/g,
      (_m, exp: string, got: string) =>
        `se esperaba ${TYPE_ES[exp] ?? exp} y llegó ${TYPE_ES[got] ?? got}`,
    )
    .replace(
      /Too small: expected string to have >=1 characters?/g,
      'está vacío',
    )
    .replace(
      /Too big: expected string to have <=(\d+) characters?/g,
      'demasiado largo (máx. $1 caracteres)',
    )
    .replace(
      /Too big: expected array to have <=(\d+) items?/g,
      'demasiados elementos (máx. $1)',
    );
}

export function normalizeShape(
  d: Record<string, unknown>,
): Record<string, unknown> {
  const out = renameKeys(withoutNulls(d));
  for (const f of TEXT_FIELDS) {
    const v = out[f];
    // Lista de textos → un solo texto (las explicaciones se separan por espacio; nunca se pierde una frase)
    if (Array.isArray(v) && v.every((x) => typeof x === 'string'))
      out[f] = v.join(' ');
  }
  if (out.examples !== undefined) {
    const list = Array.isArray(out.examples) ? out.examples : [out.examples]; // Un solo ejemplo suelto → lista
    out.examples = list
      .map(toExample)
      .filter((x): x is Record<string, unknown> => x !== null);
  }
  if (Array.isArray(out.words))
    // Palabras de una ficha de fonema: cadena → {text}; objeto → claves canónicas
    out.words = out.words
      .map((w) =>
        typeof w === 'string'
          ? { text: w }
          : w && typeof w === 'object'
            ? renameKeys(withoutNulls(w as Record<string, unknown>))
            : null,
      )
      .filter(
        (w): w is Record<string, unknown> =>
          !!w && typeof w.text === 'string' && w.text.trim() !== '',
      );
  if (typeof out.phoneme === 'string')
    out.phoneme = out.phoneme.replace(/[/[\]]/g, '').trim(); // Sin barras ni corchetes
  return out;
}

// [itemsOf · 2026-10-24]: lista de borradores en la respuesta — {"items": [...]}, un array suelto, {"rules": [...]} u otro nombre, o un único objeto
export function itemsOf(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [data];
  const o = data as Record<string, unknown>;
  if (Array.isArray(o.items)) return o.items;
  if (headlineText(o)) return [o]; // Ya es un elemento (tiene lemma/text/title…)
  // Primera propiedad que sea una lista de objetos (p. ej. "rules", "grammar_rules")
  const list = Object.values(o).find(
    (v) =>
      Array.isArray(v) &&
      v.length > 0 &&
      v.every((x) => x && typeof x === 'object' && !Array.isArray(x)),
  );
  return (list as unknown[] | undefined) ?? [o];
}

// [phonemeOf · 2026-10-24]: tema «/ɒ/ · hot» (catálogo IPA) → "ɒ" | null si el tema no es un fonema
export const phonemeOf = (topic: string): string | null =>
  /\/([^/\s]{1,8})\//.exec(topic)?.[1] ?? null;

// [swapPinyin]: campo de texto sin caracteres chinos + romanización CON caracteres → estaban al revés | también en los ejemplos | Funcional (muta la copia)
const HAN_RE = /\p{Script=Han}/u;
function swapPinyin(d: Record<string, unknown>): void {
  for (const field of ['lemma', 'text']) {
    const main = d[field];
    const rom = d.romanization;
    if (
      typeof main === 'string' &&
      typeof rom === 'string' &&
      !HAN_RE.test(main) &&
      HAN_RE.test(rom)
    ) {
      d[field] = rom;
      d.romanization = main;
    }
  }
  if (Array.isArray(d.examples))
    (d.examples as Array<Record<string, unknown>>).forEach(
      (e) => e && typeof e === 'object' && swapPinyin(e),
    );
}

// [Banderas deterministas]: reglas explícitas, sin LLM | [Patrón]: Specification | lo generado nunca se presenta como verificado
export function generationFlags(
  kind: CurriculumItemKind,
  content: Record<string, unknown>,
): GenerationFlags {
  const reasons = [
    'Contenido generado por IA: requiere revisión humana antes de publicarse.',
  ];
  if ((content.ipa as { value?: string } | undefined)?.value)
    reasons.push(
      'IPA propuesta por la IA sin diccionario verificado: contrástala con una fuente especializada.',
    );
  if (kind === CurriculumItemKind.VOCABULARY && sameAsWord(content))
    reasons.push(
      'La traducción es igual a la palabra original: confirma si es un préstamo aceptado o tradúcela.',
    );
  if (kind === CurriculumItemKind.EXERCISE)
    reasons.push('Comprueba que la respuesta correcta sea única e inequívoca.');
  if (
    kind === CurriculumItemKind.TRANSLATION ||
    kind === CurriculumItemKind.COMMON_ERROR
  )
    reasons.push(
      'Verifica la traducción/explicación con un hablante competente.',
    );
  // `contradiction: 'not_checked'`: hubo una sola fuente (el LLM) → no se afirma ausencia de contradicciones
  return {
    requiresReview: true,
    reasons,
    contradiction: 'not_checked',
    reusable: true,
    llmRequired: true,
  };
}

@Injectable()
export class GenerateContentDraftQuery {
  // `@Inject(TOKEN)` (NestJS): recibe los Adapters por sus puertos → el caso de uso no conoce Ollama ni TypeORM concreto | [Principio]: DIP
  constructor(
    @Inject(CURRICULUM_LLM) private readonly llm: CurriculumLlm,
    @Inject(CURRICULUM_REPOSITORY)
    private readonly items: ICurriculumRepository,
    @InjectRepository(CurriculumGeneration)
    private readonly generations: Repository<CurriculumGeneration>,
    @Optional() private readonly nouns?: NounGrammarService, // [2026-11-06]: artículo, género y plural AL GENERAR (opcional: tests sin FastAPI)
  ) {}

  // `force`: el autor pidió explícitamente una versión nueva (salta existente y caché) · `count`: cuántos elementos distintos crear (1…MAX_BATCH)
  async execute(
    input: DraftTarget & {
      kind: CurriculumItemKind;
      topic: string;
      force?: boolean;
      count?: number;
      exclude?: string[];
      examples?: number; // [2026-11-24]: ejemplos por regla gramatical (1…10) · [2026-11-25]: = nº de TABLAS (3 ejemplos cada una)
      exerciseType?: ExerciseType; // [2026-11-26]: tipo de pregunta pedido para «Ejercicio»
      draft?: Record<string, unknown>; // [2026-11-26]: regla ya generada que se quiere completar
      guidance?: string; // [Etapa 5]: indicación extra (p. ej. formato de una certificación) que se añade al prompt
    },
    actorId: string,
  ): Promise<DraftResult> {
    // ── 0) [Continuar · 2026-11-26 · «pedí 9 tablas y solo creó una»]: regla a medias (el plazo de CPU solo alcanzó 1-2 tablas) → se completa lo que falta
    //   con un plazo nuevo; el formulario encadena rondas | [Patrón]: Continuation | [Principio]: Fail Soft (lo que no alcance queda como estaba)
    if (input.kind === CurriculumItemKind.GRAMMAR_RULE && input.draft) {
      const content = await this.completeGrammar(input, cleanDraft(input.language, input.draft));
      return { strategy: 'llm', llmRequired: true, content, drafts: [{ content }] };
    }
    const count = Math.min(Math.max(input.count ?? 1, 1), MAX_BATCH); // `Math.min/max`: acota el tamaño del lote
    // [Exclusión]: lo que el autor ya tiene en el formulario + lo ya guardado de este tema → la IA propone elementos NUEVOS (sin repetir entre lotes)
    const existingInTopic = await this.items.search({
      language: input.language,
      kind: input.kind,
      topic: input.topic.trim(),
      page: 1,
      limit: 100,
    });
    // [Fix 2026-10-28 · Orden]: lo guardado PRIMERO y lo del formulario (lo más reciente) AL FINAL → el prompt toma los últimos EXCLUDE_IN_PROMPT
    // (antes los recién generados quedaban fuera del prompt al pasar de 40 → la IA los repetía y el lote acababa en 422 «solo propuso elementos que ya existen»)
    const exclude = [
      ...new Set(
        [
          ...existingInTopic.data.map((i) => headlineText(i.content)),
          ...(input.exclude ?? []),
        ].filter(Boolean),
      ),
    ];
    const excluded = new Set(exclude.map((t) => textKey(t))); // Comparación normalizada (sin tildes ni mayúsculas)
    // ── 1) Contenido existente (determinista, coste ~0): mismo idioma + tipo + tema ya creado → reutilizar, no duplicar (solo al pedir UNO)
    if (!input.force && count === 1 && !exclude.length) {
      const existing = await this.items.findByNaturalKey(
        input.language,
        input.kind,
        slugify(input.topic),
      );
      if (existing)
        return {
          strategy: 'existing',
          llmRequired: false,
          content: existing.content,
          drafts: [{ content: existing.content }],
          existingItemId: existing.id,
        };
    }

    // ── 1b) [2026-11-13 · Caso D · RNF-37]: regla gramatical con plantilla curada → NO se genera libremente con un modelo pequeño
    // (la IA publicó «a antes de consonantes sonoras»). Se entregan las reglas verificadas que aún no están en el tema; quedan como borrador para revisión
    const templates =
      input.kind === CurriculumItemKind.GRAMMAR_RULE
        ? curatedGrammar(input.language, input.topic)
        : null;
    if (templates) {
      const fresh = templates
        .filter((t) => !excluded.has(textKey(t.title))) // Sin repetir lo que ya tiene el tema o el formulario
        .slice(0, count)
        .map((t) => ({
          content: structuredClone(t) as unknown as Record<string, unknown>,
        })); // `structuredClone` (Web API/Node 17+): copia mutable de la plantilla inmutable
      if (!fresh.length)
        throw new UnprocessableEntityException(
          'Este tema ya tiene todas las reglas curadas. Revísalas y publícalas, o escribe una nueva a mano.',
        );
      return {
        strategy: 'template',
        llmRequired: false,
        content: fresh[0]!.content,
        drafts: fresh,
      };
    }

    // ── 2) Caché persistente: petición idéntica (incluida la cantidad) ya generada → mismo lote sin volver a llamar al LLM
    const hash = requestHash({ ...input, count });
    if (!input.force && !exclude.length) {
      // ponytail: toma los `count` registros más recientes del hash; un lote parcial podría mezclarse con uno anterior (aceptable: todos son válidos)
      const cached = await this.generations.find({
        where: { requestHash: hash },
        order: { createdAt: 'DESC' },
        take: count,
      });
      // [Revalidación]: la caché también pasa la regla de idioma → un borrador antiguo mal generado no se reutiliza
      if (
        cached.length === count &&
        cached.every((g) => !languageMismatch(input.language, g.content))
      ) {
        // [2026-11-06]: borradores guardados antes de la regla → también salen con artículo/género/plural
        if (input.kind === CurriculumItemKind.VOCABULARY && this.nouns) {
          const contents = cached.map((g) => g.content);
          await this.completeNouns(input.language, contents, actorId);
          cached.forEach((g, i) => (g.content = contents[i]!));
        }
        // [2026-11-25]: reglas gramaticales en caché generadas antes del completado → se completan igual (lectura, ¿qué es?, estructuras, tablas)
        if (input.kind === CurriculumItemKind.GRAMMAR_RULE) {
          for (const g of cached) g.content = await this.completeGrammar(input, g.content, Date.now() + GRAMMAR_REQUEST_BUDGET_MS);
        }
        return {
          strategy: 'cache',
          llmRequired: false,
          content: cached[0].content,
          drafts: cached.map((g) => ({
            content: g.content,
            generationId: g.id,
          })),
          generationId: cached[0].id,
          trace: cached[0],
        };
      }
    }

    // ── 3) LLM: solo lo que falta · hasta 3 intentos que ACUMULAN los válidos hasta llegar a la cantidad pedida (antes se quedaba corto)
    // [2026-10-20]: cada reintento pide solo los que faltan, con más temperatura (variedad) y la lista de lo repetido → menos «solo propuso elementos que ya existen»
    const valid: Record<string, unknown>[] = [];
    let problems: string[] = [];
    let metrics: LlmMetrics | null = null;
    let repeated: string[] = [];
    const seen = new Set<string>(excluded); // [Sin duplicados]: ni dentro del lote ni con lo ya creado | `Set` (ES2015)
    const avoid = [...exclude];
    const deadline = Date.now() + DRAFT_BUDGET_MS; // `Date.now()` (JS): ms desde epoch → plazo absoluto de esta petición
    for (let attempt = 0; attempt < 3 && valid.length < count; attempt++) {
      // [Deadline]: reintentar solo si queda presupuesto; si ya hay válidos se devuelven (el cliente pide el resto) y si no hay ninguno se informa el motivo
      if (attempt > 0 && Date.now() >= deadline) break;
      // [Velocidad · 2026-11-28 · pedido del usuario «10 elementos tardan ~20 min»]: en Pronunciación cada ficha del modelo trae 5 palabras con el sonido
      //   → se pide 1 ficha por cada 5 elementos y el resto sale de sus palabras (abajo) → ~5 veces menos llamadas al LLM en CPU
      const missing = input.kind === CurriculumItemKind.PRONUNCIATION ? Math.ceil((count - valid.length) / 5) : count - valid.length;
      const res = await this.llm.generateJson(
        this.prompt(input, missing, problems, avoid, repeated),
        // [Presupuesto de tokens por tipo · 2026-10-24]: reglas y fichas de fonema son más largas → antes se cortaban (JSON incompleto)
        Math.min(
          350 +
            ((TOKENS_PER_ITEM[input.kind] ?? 450) +
              (input.kind === CurriculumItemKind.GRAMMAR_RULE ? 0 : 60 * Math.max(GRAMMAR_ROWS * (input.examples ?? 2) - 2 * GRAMMAR_ROWS, 0))) * // [2026-11-26]: la regla ya no pide las tablas en la 1.ª llamada
              missing,
          6000, // ponytail: tope de salida para 8+ tablas (~56 filas); en CPU tarda minutos → generar en tandas si se queda corto
        ), // +60 tokens por ejemplo extra
        [0.3, 0.6, 0.85][attempt],
      );
      metrics = res.metrics;
      // Un elemento → objeto; varios → {"items": [...]} (se toleran también arrays sueltos y otros nombres de lista: itemsOf)
      const raws = itemsOf(res.data);
      problems = [];
      repeated = [];
      for (const raw of raws.slice(0, missing + 2)) {
        if (valid.length >= count) break;
        const draft = cleanDraft(input.language, raw);
        if (input.kind === CurriculumItemKind.EXERCISE) {
          repairExercise(draft, input.exerciseType); // [2026-11-26]: clave/tipo reparados sin inventar contenido
          const bad = exerciseProblem(draft); // [2026-11-27]: calidad → descartar y volver a pedir
          if (bad) {
            problems.push(bad);
            continue;
          }
        }
        // [Fonema del tema · 2026-10-24]: tema «/ɒ/ · hot» y la IA no indicó el símbolo → se toma del tema (determinista)
        const phoneme = phonemeOf(input.topic);
        if (
          input.kind === CurriculumItemKind.PRONUNCIATION &&
          phoneme &&
          !draft.phoneme
        )
          draft.phoneme = phoneme;
        const result = validateCurriculumContent(input.kind, draft); // [Validación de dominio]: mismo esquema que el contenido manual
        if (!result.ok) {
          problems.push(result.errors.join('; '));
          continue;
        }
        const mismatch = languageMismatch(input.language, result.content); // [Coherencia de idioma]: regla determinista
        if (mismatch) {
          problems.push(mismatch);
          continue;
        }
        let content = result.content;
        // [Fix 2026-11-27 · «La IA creó 3 de 10» en Pronunciación]: el modelo repite la misma palabra clave del sonido → si ya existe, la ficha toma como clave
        //   una de SUS propias palabras con el sonido que aún no se usó (dato del modelo, nada inventado) | [Patrón]: Repair antes que descartar | [Principio]: Fail Soft
        if (seen.has(headline(content)) && input.kind === CurriculumItemKind.PRONUNCIATION) {
          const alt = altKeyword(content, (c) => !seen.has(headline(c)));
          const checked = alt ? validateCurriculumContent(input.kind, alt) : null; // Mismo esquema de dominio que lo demás
          if (checked?.ok) content = checked.content;
        }
        const h = headline(content);
        if (seen.has(h)) {
          repeated.push(headlineText(content));
          continue;
        }
        seen.add(h);
        avoid.push(headlineText(content));
        valid.push(content);
      }
      // [Pronunciación · 2026-11-28 · pedido del usuario «La IA creó 3 de 10»]: el modelo pequeño repite la misma palabra clave → lo que falta se completa con las
      //   OTRAS palabras con el sonido que ya devolvió (cada una pasa a ser la palabra clave de un elemento) | [Patrón]: Repair antes que descartar | [Principio]: Fail Soft
      // ponytail: los elementos así creados comparten regla y frases con su origen; si se quieren frases propias, pedir otra tanda con «Generar más»
      if (input.kind === CurriculumItemKind.PRONUNCIATION) {
        for (let i = 0; i < valid.length && valid.length < count; i++) {
          let alt = altKeyword(valid[i]!, (c) => !seen.has(headline(c)));
          while (alt && valid.length < count) {
            const checked = validateCurriculumContent(input.kind, alt); // Mismo esquema de dominio
            if (!checked.ok) break;
            seen.add(headline(checked.content));
            valid.push(checked.content);
            alt = altKeyword(valid[i]!, (c) => !seen.has(headline(c)));
          }
        }
      }
    }
    if (!valid.length && metrics && !problems.length) {
      throw new UnprocessableEntityException(
        'La IA solo propuso elementos que ya existen en este tema. Prueba con un tema más amplio o escribe los nuevos a mano.',
      );
    }
    if (!valid.length || !metrics) {
      throw new UnprocessableEntityException(
        `La IA devolvió un contenido no válido (${[...new Set(problems)].slice(0, 3).map(readableProblem).join(' | ')}). Intenta de nuevo, prueba otro tema o complétalo a mano.`, // `new Set`: sin repetir el mismo motivo de cada intento
      );
    }

    // [2026-11-06 · Regla obligatoria de vocabulario]: el modelo pequeño ignora «der Tisch» del prompt → se completa aquí, en UNA llamada para todo el lote
    if (input.kind === CurriculumItemKind.VOCABULARY && this.nouns) {
      await this.completeNouns(input.language, valid, actorId);
      // [2026-11-24]: significado en inglés (portugués/francés/alemán…) → se retraduce al español
      const fixes = await this.nouns.spanishMeanings(
        valid.map((c) => ({
          term: String(c.lemma ?? ''),
          meaning: String(c.translationEs ?? ''),
        })),
        input.language,
        actorId,
      );
      fixes.forEach((es, i) => es && (valid[i]!.translationEs = es));
    }

    // [2026-11-30 · «¿der o das? para "Auto"»]: ejercicios que preguntan el artículo → se comprueba con el diccionario de sustantivos (FastAPI)
    //   y la clave/explicación se corrigen si el modelo se equivocó (antes un ejercicio decía «der» y otro «das») | [Principio]: determinista sobre el LLM
    if (input.kind === CurriculumItemKind.EXERCISE && this.nouns) await this.verifyArticles(input.language, valid, actorId);

    // [2026-11-25]: regla gramatical → se completa lo que el modelo omitió (¿qué es?/cómo/cuándo, lectura, estructuras y tablas de 7 filas)
    if (input.kind === CurriculumItemKind.GRAMMAR_RULE) {
      const until = deadline - DRAFT_BUDGET_MS + GRAMMAR_REQUEST_BUDGET_MS; // [2026-11-26]: mismo reloj que la petición (inicio + 160 s)
      for (let i = 0; i < valid.length; i++) valid[i] = await this.completeGrammar(input, valid[i]!, until);
    }

    if (input.kind === CurriculumItemKind.PRONUNCIATION) {
      // [Ficha completa · 2026-11-28 · «debe tener SIEMPRE los campos de /resources/fonema»]: la 1.ª tanda del tema pide los bloques de la ficha que falten
      //   (definición canónica, boca/lengua/labios…, alerta L1, grafías, pares mínimos, excepciones e IPA de las frases) en llamadas cortas
      // [2026-11-30 · «no generó CUERDAS VOCALES, SALIDA DEL AIRE, DURACIÓN, alerta L1, matriz de contrastes, excepciones»]: el plazo terminaba a los 180 s
      //   desde el inicio y la generación de la ficha ya consumía casi todo → +150 s propios para los bloques (siempre < 300 s del BFF)
      if (!exclude.length && valid[0]) valid[0] = await this.completePronunciation(input, valid[0], deadline + PRONUNCIATION_COMPLETE_MS);
    }

    // [Etapa 4 · Contradicciones]: cada borrador se compara con lo ya guardado del mismo idioma y tipo (otras fuentes) → bandera en la traza
    const stored = await this.items.listForComparison(
      input.language,
      input.kind,
    );
    // [Registro trazable]: un registro por elemento válido → reutilizable y auditable
    const m = metrics;
    const saved = await this.generations.save(
      valid.map((content) =>
        this.generations.create({
          requestHash: hash,
          kind: input.kind,
          language: input.language,
          level: input.level,
          skill: input.skill,
          topic: input.topic.trim(),
          content,
          ...m,
          promptVersion: PROMPT_VERSION,
          flags: {
            ...generationFlags(input.kind, content),
            contradiction: draftContradiction(input.kind, content, stored), // not_checked | none | detected
          },
          createdBy: actorId,
        }),
      ),
    );
    return {
      strategy: 'llm',
      llmRequired: true,
      content: saved[0].content,
      drafts: saved.map((g) => ({ content: g.content, generationId: g.id })),
      generationId: saved[0].id,
      trace: saved[0],
    };
  }

  // [completeNouns]: sustantivos sin artículo/género/plural/clasificador → /noun-grammar/batch → solo se rellena lo que falta (muta `valid`) | fallo → quedan igual
  // [verifyArticles · 2026-11-30]: UNA llamada para todos los sustantivos del lote · si el servicio no responde, el ejercicio queda como vino (fail-soft)
  //   opción múltiple → la clave pasa a ser el artículo correcto (si está entre las opciones; si no, se descarta la explicación errónea) ·
  //   respuesta abierta → respuesta modelo «das Auto» · la explicación se reescribe cuando nombraba otro artículo | [Patrón]: Repair | [Principio]: Fail Soft
  private async verifyArticles(language: string, items: Record<string, unknown>[], actorId?: string): Promise<void> {
    const targets = items.map((c) => ({ c, noun: articleNoun(c, language) })).filter((t): t is { c: Record<string, unknown>; noun: string } => !!t.noun);
    if (!targets.length) return;
    const found = await this.nouns!.many(targets.map((t) => t.noun), language, actorId);
    const arts = DEFINITE_ARTICLES[language] ?? [];
    targets.forEach(({ c, noun }, i) => {
      const article = found[i]?.grammar?.is_noun ? found[i]?.grammar?.article?.trim().toLowerCase() : null;
      if (!article || !arts.includes(article)) return; // Sin dato fiable → no se toca
      const options = Array.isArray(c.options) ? c.options.map(String) : [];
      const match = options.find((o) => o.trim().toLowerCase() === article);
      if (c.type === 'multiple_choice' && match) c.answerKey = [match];
      else if (c.type === 'open_answer' || c.type === 'fill_blank') c.answerKey = [c.type === 'open_answer' ? `${article} ${noun}` : article];
      const expl = String(c.explanationEs ?? '');
      const wrong = arts.filter((a) => a !== article).some((a) => new RegExp(`['‘’"“”«]${a}['‘’"“”»]`, 'i').test(expl));
      if (wrong || !expl) c.explanationEs = `El sustantivo «${noun}» lleva el artículo «${article}»: se dice «${article} ${noun}».`;
    });
  }

  // [completeGrammar · 2026-11-25]: pide en llamadas CORTAS solo los bloques que faltan y los fusiona; cada llamada es fail-soft (si falla, queda lo que había)
  //   y el resultado se vuelve a validar con el MISMO esquema de dominio | [Patrón]: Chain of small prompts + Specification (grammarGaps) | [Principio]: SRP + Fail Soft
  // ponytail: una llamada por tabla incompleta (CPU: ~30–60 s cada una); paralelizar o usar un modelo mayor si la espera molesta
  private async completeGrammar(
    input: DraftTarget & { kind: CurriculumItemKind; topic: string; examples?: number },
    content: Record<string, unknown>,
    until = Date.now() + GRAMMAR_REQUEST_BUDGET_MS, // [2026-11-26]: hora límite (ms epoch) → ninguna llamada de relleno deja la petición sin responder
  ): Promise<Record<string, unknown>> {
    const lang = LANGUAGE_LABEL[input.language];
    const tables = input.examples ?? 2;
    const head = `Eres profesor de ${lang} para hispanohablantes. Tema gramatical: "${input.topic}" (nivel MCER ${input.level}). Responde SOLO con JSON válido.`;
    const ask = async (body: string, tokens: number): Promise<Record<string, unknown> | null> => {
      const left = until - Date.now(); // Tiempo que queda de la petición
      if (left < GRAMMAR_MIN_CALL_MS) return null; // [Deadline]: sin tiempo → se omite (la regla se guarda con lo que ya tiene y se edita después)
      try {
        const res = await this.llm.generateJson(`${head}\n${body}`, tokens, 0.4, Math.min(left, 150_000)); // `Math.min` (JS): plazo de ESTA llamada
        return res.data && typeof res.data === 'object' && !Array.isArray(res.data) ? (res.data as Record<string, unknown>) : null;
      } catch {
        return null; // Fail soft: la regla se guarda con lo que ya tenía
      }
    };
    const c: Record<string, unknown> = { ...content };
    const gaps = grammarGaps(c, tables);
    const rt = (c.reading as { text?: unknown } | undefined)?.text;
    if (typeof rt === 'string' && languageMismatch(input.language, { text: rt })) gaps.reading = true; // [2026-11-28]: lectura en otro idioma → se vuelve a pedir
    if (gaps.about) {
      const r = await ask('Devuelve {"whatIsEs": qué es la regla (2-3 frases en español), "howToUseEs": cómo se forma y se usa en afirmativa, negativa y pregunta (3-4 frases en español), "whenToUseEs": cuándo se aplica, con situaciones concretas (3-4 frases en español)}.', 500);
      for (const k of ['whatIsEs', 'howToUseEs', 'whenToUseEs']) if (r && typeof r[k] === 'string' && r[k]) c[k] = r[k];
    }
    if (gaps.reading) {
      const r = await ask(`Devuelve {"reading": {"title": título corto en ${lang}, "text": UN párrafo narrativo en ${lang} de 7 a 9 frases (al menos 5 renglones) sobre una situación cotidiana que use la regla "${input.topic}" MUCHAS veces y use TODAS las formas o palabras que la regla explica (p. ej. si son «do, does, did», cada una al menos una vez); marca con **doble asterisco** cada palabra o grupo de palabras donde se aplica la regla (p. ej. "You **have to** speak"), "translationEs": su traducción al español (sin asteriscos)}.`, 900);
      const rd = r?.reading as Record<string, unknown> | undefined;
      // [2026-11-28 · «la lectura debe estar en el idioma asignado»]: un texto en español u otra escritura se descarta (misma regla determinista que los borradores)
      if (rd && typeof rd.text === 'string' && rd.text.length > 120 && !languageMismatch(input.language, { text: rd.text })) c.reading = { title: rd.title, text: rd.text, translationEs: rd.translationEs };
    }
    if (gaps.forms) {
      const r = await ask(`Devuelve {"forms": {"affirmative": {"pattern": fórmula con piezas separadas por " + ", "descriptionEs": para qué sirve (1 frase en español), "example": frase modelo en ${lang}, "reality": hecho que expresa (frase corta en ${lang})}, "negative": {igual en negativa}, "interrogative": {igual en pregunta; "reality" = intención pragmática en español}}}.`, 700);
      if (r?.forms && typeof r.forms === 'object') c.forms = { ...(c.forms as object), ...(r.forms as object) };
    }
    // [Fórmula canónica maestra · 2026-11-27]: dos bloques (causa/condición ➔ resultado, o la estructura partida en sus dos mitades) con su tiempo y qué expresa
    if (gaps.formula) {
      const r = await ask(`Devuelve {"formula": {"pattern": patrón general corto en inglés con flecha (p. ej. "Past Action [V3] ➔ Present Consequence [V1]" o "Subject [S] ➔ Verb [V1] ➔ Object [O]"), "parts": [2 objetos {"label": nombre del bloque en español en mayúsculas (p. ej. "PRÓTASIS (CONDICIÓN PASADA NO REAL)" o "SUJETO Y AUXILIAR"), "tense": tiempo o función en ${lang} (p. ej. "Past Perfect"), "pattern": fórmula del bloque con piezas separadas por " + " (p. ej. "IF + Subject + had (not) + Past Participle (V3)"), "noteEs": qué expresa este bloque (1 frase en español)}]}} para la regla "${input.topic}".`, 500);
      const f = r?.formula as Record<string, unknown> | undefined;
      const parts = Array.isArray(f?.parts) ? (f!.parts as Record<string, unknown>[]).filter((p) => typeof p.pattern === 'string' && p.pattern.trim()).slice(0, 3) : [];
      if (parts.length) c.formula = { pattern: typeof f!.pattern === 'string' ? f!.pattern : undefined, parts };
    }
    // [Interferencia L1 · 2026-11-27 · «no está llenando todos los campos»]: el «Foco pedagógico crítico» (error por calco del español) también se pide si falta
    const inter = (c.interference ?? {}) as Record<string, unknown>;
    if (!(typeof inter.incorrect === 'string' && inter.incorrect.trim())) {
      const r = await ask(`Devuelve {"interference": {"incorrect": frase en ${lang} con el error típico de un hispanohablante en "${input.topic}", "correct": la misma frase corregida, "explanationEs": por qué ocurre el calco del español (1-2 frases), "mnemonic": regla nemotécnica corta en español}}.`, 350);
      const it = r?.interference as Record<string, unknown> | undefined;
      if (it && typeof it.incorrect === 'string' && typeof it.correct === 'string') c.interference = it;
    }
    if (gaps.tables.length) {
      let examples = (Array.isArray(c.examples) ? (c.examples as Record<string, unknown>[]) : []).filter((e) => !gaps.tables.includes(Number(e.set)));
      const used: string[] = examples.filter((e) => e.mode === 'affirmative').map((e) => String(e.text));
      for (const n of gaps.tables) {
        const r = await ask(
          `Crea UNA tabla de 7 oraciones en ${lang} que aplique "${input.topic}", sobre una situación cotidiana: ${DAILY_SITUATIONS[(n - 1) % DAILY_SITUATIONS.length]}` +
            (used.length ? `, con una situación distinta de: ${used.slice(-6).map((t) => `"${t}"`).join(', ')}` : '') +
            // [2026-11-28 · pedido del usuario «la MISMA oración de la afirmativa tiene que estar en negativa e interrogativa, y las respuestas también»]:
            //   plantilla explícita (ejemplo del usuario) → la negativa y la pregunta son la afirmativa transformada, palabra por palabra
            `. TODAS las filas usan EXACTAMENTE la misma oración afirmativa (mismo sujeto, verbo y complemento): la negativa es esa oración con la negación, la interrogativa es esa oración en pregunta, y las respuestas largas repiten esa oración y añaden un motivo. Ejemplo en inglés: "You shall come to the party tonight." → "You shall not come to the party tonight." → "Shall you come to the party tonight?" → "Yes, I shall." → "No, I shall not." → "Yes, I shall come to the party tonight because I want to have fun with my friends." → "No, I shall not come to the party tonight because I have to study for my exam."` +
            ` "short_yes" y "short_no" son respuestas CORTAS de 2 a 4 palabras (como "Yes, I shall." / "No, I shall not.").` +
            ` Devuelve {"rows": [7 objetos {"text": oración en ${lang}, "translationEs": traducción al español, "mode": tipo}]} con "mode" EXACTAMENTE en este orden: "affirmative", "negative", "interrogative", "short_yes", "short_no", "long_yes", "long_no".`,
          650, // [2026-11-30]: 7 frases cortas + traducción caben en ~400 tokens → menos espera en CPU (antes 900)
        );
        const rows = Array.isArray(r?.rows) ? (r!.rows as Record<string, unknown>[]) : [];
        const has = (m: string) => rows.some((x) => x.mode === m && typeof x.text === 'string' && x.text);
        if (!CORE_MODES.every(has)) continue; // Sin las 3 modalidades básicas → no se mezcla con oraciones sueltas
        if (!sameSituation(rows)) continue; // [2026-11-28]: negativa o pregunta con OTRA oración → tabla descartada (se vuelve a pedir)
        if (tableProblem(rows, used, input.language)) continue; // [2026-11-30]: misma oración que otra tabla o negativa sin negar → se vuelve a pedir
        // [2026-11-30]: respuestas «cortas» largas se quitan (mejor sin fila que una corta que no lo es)
        const isShort = (m: string) => !m.startsWith('short_') || String(rows.find((x) => x.mode === m)?.text ?? '').split(/\s+/).filter(Boolean).length <= SHORT_MAX_WORDS;
        const ordered = GRAMMAR_MODES.filter((m) => has(m) && isShort(m)).map((m) => rows.find((x) => x.mode === m)!).map((x) => ({ text: x.text, translationEs: x.translationEs ?? '', mode: x.mode, set: n }));
        used.push(String(ordered[0]!.text));
        examples = [...examples, ...ordered];
      }
      c.examples = examples.sort((a, b) => Number(a.set ?? 99) - Number(b.set ?? 99)).slice(0, 80); // = examples.max(80) del esquema
    }
    const checked = validateCurriculumContent(input.kind, c); // [Validación de dominio]: lo añadido pasa el MISMO esquema
    return checked.ok ? checked.content : content;
  }

  // [completePronunciation · 2026-11-28]: misma técnica que completeGrammar (llamadas CORTAS, fail-soft, re-validación con el esquema de dominio) para los bloques
  //   de la ficha del fonema que antes solo tenía el inglés en la config estática | [Patrón]: Chain of small prompts | [Principio]: SRP + Fail Soft
  private async completePronunciation(
    input: DraftTarget & { kind: CurriculumItemKind; topic: string },
    content: Record<string, unknown>,
    until: number,
  ): Promise<Record<string, unknown>> {
    const lang = LANGUAGE_LABEL[input.language];
    const sound = typeof content.phoneme === 'string' && content.phoneme ? `/${content.phoneme}/` : input.topic;
    const head = `Eres profesor de fonética de ${lang} para hispanohablantes. Sonido: ${sound} (tema "${input.topic}", nivel MCER ${input.level}). Todo texto explicativo y toda traducción van en ESPAÑOL. Responde SOLO con JSON válido.`;
    const ask = async (body: string, tokens: number): Promise<Record<string, unknown> | null> => {
      const left = until - Date.now();
      if (left < GRAMMAR_MIN_CALL_MS) return null; // [Deadline]: sin tiempo → se guarda con lo que tiene
      try {
        const res = await this.llm.generateJson(`${head}
${body}`, tokens, 0.4, Math.min(left, 150_000));
        return res.data && typeof res.data === 'object' && !Array.isArray(res.data) ? (res.data as Record<string, unknown>) : null;
      } catch {
        return null; // Fail soft
      }
    };
    const c: Record<string, unknown> = { ...content };
    const has = (k: string) => (Array.isArray(c[k]) ? (c[k] as unknown[]).length > 0 : typeof c[k] === 'string' ? !!(c[k] as string).trim() : !!c[k]);
    if (!has('mouthEs') || !has('articulationParts') || !has('mistakesEs')) {
      const r = await ask('Devuelve {"mouthEs": definición canónica de cómo se articula, comparada con el español (1-2 frases), "articulationParts": {"mouth": apertura de la boca y la mandíbula, "tongue": posición de la lengua, "lips": forma de los labios, "voicing": si vibran las cuerdas vocales y cómo notarlo, "airflow": por dónde sale el aire (boca o nariz), "duration": si es corto o largo} (1 frase cada uno), "mistakesEs": [2 o 3 errores típicos de un hispanohablante con este sonido]}.', 700);
      if (r && typeof r.mouthEs === 'string') c.mouthEs = r.mouthEs;
      if (r?.articulationParts && typeof r.articulationParts === 'object') c.articulationParts = r.articulationParts;
      if (Array.isArray(r?.mistakesEs)) c.mistakesEs = (r!.mistakesEs as unknown[]).filter((m) => typeof m === 'string' && m.trim()).slice(0, 6);
    }
    if (!has('spellings') || !has('pairs') || !has('exceptions')) {
      const r = await ask(`Devuelve {"spellings": [2 a 4 objetos {"grapheme": letra o grupo de letras de ${lang} que produce el sonido, "example": palabra en ${lang} con esa grafía, "ipa": "IPA de esa palabra sin barras"}], "pairs": [3 objetos {"a": palabra en ${lang} con el sonido, "aIpa": "IPA", "b": palabra en ${lang} que solo cambia en ese sonido, "bIpa": "IPA"}], "exceptions": [2 o 3 objetos {"text": palabra en ${lang} escrita con una de esas grafías que NO tiene el sonido, "ipa": "IPA", "sound": símbolo IPA del sonido que sí tiene, sin barras}]}.`, 800);
      for (const k of ['spellings', 'pairs', 'exceptions']) if (Array.isArray(r?.[k])) c[k] = (r![k] as unknown[]).filter((x) => x && typeof x === 'object').slice(0, 8);
    }
    const examples = Array.isArray(c.examples) ? (c.examples as Record<string, unknown>[]) : [];
    if (examples.some((e) => !(typeof e.ipa === 'string' && e.ipa.trim()))) {
      const r = await ask(`Para cada frase en ${lang} devuelve {"rows": [{"text": la frase tal cual, "ipa": "transcripción IPA de la frase sin barras", "translationEs": traducción al ESPAÑOL}]}. Frases: ${examples.map((e) => JSON.stringify(e.text)).join(', ')}.`, 120 + 120 * examples.length);
      const rows = Array.isArray(r?.rows) ? (r!.rows as Record<string, unknown>[]) : [];
      c.examples = examples.map((e, i) => {
        const x = rows.find((row) => row.text === e.text) ?? rows[i];
        return x ? { ...e, ipa: typeof x.ipa === 'string' ? x.ipa.replace(/^[/[]|[/\]]$/g, '') : e.ipa, translationEs: typeof x.translationEs === 'string' && x.translationEs.trim() ? x.translationEs : e.translationEs } : e;
      });
    }
    const checked = validateCurriculumContent(input.kind, c); // [Validación de dominio]: lo añadido pasa el MISMO esquema
    return checked.ok ? checked.content : content;
  }

  private async completeNouns(
    language: Language,
    valid: Record<string, unknown>[],
    actorId: string,
  ): Promise<void> {
    const idx = valid
      .map((c, i) => (needsGrammar(language, c) ? i : -1))
      .filter((i) => i >= 0);
    if (!idx.length) return;
    const terms = idx.map((i) => {
      const lemma = String(valid[i]!.lemma ?? '').trim();
      const art = articleInLemma(language, lemma);
      return art ? lemma.slice(art.length).trim() : lemma; // «der Tisch» → «Tisch»
    });
    const results = await this.nouns!.many(terms, language, actorId);
    idx.forEach((i, k) => {
      const r = results[k];
      const next = r ? applyGrammar(language, valid[i]!, r) : null;
      if (next) valid[i] = contentIpa(language, next)!; // [2026-11-10]: el artículo llegó tarde → el IPA del borrador también lo lleva (antes solo al guardar)
    });
  }

  // [prompt]: instrucciones explícitas de idioma + forma JSON; en el reintento incluye por qué se rechazó la respuesta anterior | [Principio]: SRP
  private prompt(
    input: DraftTarget & {
      kind: CurriculumItemKind;
      topic: string;
      guidance?: string;
      examples?: number;
      exerciseType?: ExerciseType;
    },
    count: number,
    problems: string[],
    exclude: string[] = [],
    repeated: string[] = [],
  ): string {
    const lang = LANGUAGE_LABEL[input.language];
    const kindLabel = CURRICULUM_ITEM_KIND_LABEL_ES[input.kind];
    const skill = LANGUAGE_SKILL_LABEL_ES[input.skill];
    const lexical = LEXICAL.has(input.kind); // ¿Lleva IPA y traducción de palabra?
    // [2026-11-24]: regla gramatical → «(3 objetos)» del molde pasa a la cantidad de ejemplos pedida | `replace` (JS) sobre el texto del molde
    const shape =
      input.kind === CurriculumItemKind.GRAMMAR_RULE
        ? GRAMMAR_LEAN_SHAPE // [2026-11-26]: cabecera ligera; tablas/lectura/estructuras → completeGrammar (grammarShape queda para quien pida el molde completo)
        : input.kind === CurriculumItemKind.EXERCISE
          ? EXERCISE_SHAPE[input.exerciseType ?? 'multiple_choice'] // [2026-11-26]: molde del tipo de pregunta elegido
          : SHAPE[input.kind];
    return [
      `Eres un profesor experto de ${lang} para hispanohablantes.`,
      count === 1
        ? `Crea UN recurso ORIGINAL de tipo "${kindLabel}" para nivel MCER ${input.level}, habilidad "${skill}", tema "${input.topic}".`
        : `Crea ${count} recursos ORIGINALES y DISTINTOS entre sí de tipo "${kindLabel}" para nivel MCER ${input.level}, habilidad "${skill}", tema "${input.topic}".`,
      `IDIOMA OBLIGATORIO: las palabras, frases y opciones del recurso se escriben en ${lang} (código ${input.language}), NUNCA en español. Solo los campos que terminan en "Es" (traducciones y explicaciones) van en español.`,
      // [Calidad de traducción e IPA]: instrucciones explícitas para modelos pequeños (errores observados: sweater → "gorro", hoodie → "hoodie", IPA americana con variante en-GB)
      // [2026-10-24]: solo para tipos léxicos (vocabulario y pronunciación) → la regla gramatical ya no recibe instrucciones de IPA/género que no le aplican
      lexical
        ? 'translationEs: la traducción ESPAÑOLA (idioma español, NUNCA inglés) MÁS COMÚN y exacta de la palabra (no una palabra parecida ni otra prenda u objeto); no copies la palabra original salvo que en español se use igual (p. ej. "hotel").'
        : '',
      lexical
        ? `IPA: transcripción fonética de la variante ${DEFAULT_VARIANT[input.language]}${input.language === Language.EN ? ' (inglés británico: NO rótico, p. ej. "water" /ˈwɔːtə/, "sweater" /ˈswetə/)' : ''}, entre barras.`
        : '',
      input.kind === CurriculumItemKind.VOCABULARY
        ? GENDERED.has(input.language)
          ? 'gender: el género gramatical del sustantivo en el idioma objetivo, o "" si no aplica.'
          : 'gender: siempre "" (este idioma no tiene género gramatical).'
        : '',
      KIND_RULES[input.kind] ?? '',
      ROMANIZED.has(input.language) ? '' : 'No incluyas romanización.',
      'No copies material protegido ni preguntas de exámenes oficiales.',
      input.guidance ?? '', // [Etapa 5]: formato de la certificación + originalidad
      exclude.length
        ? `NO repitas estos elementos que ya existen: ${exclude.slice(-EXCLUDE_IN_PROMPT).join(', ')}.` // `slice(-n)` (JS): los n MÁS RECIENTES (los que la IA tiende a repetir)
        : '',
      problems.length
        ? `Tu respuesta anterior fue rechazada por: ${problems.slice(0, 3).join(' | ')}. Corrígelo.`
        : '',
      repeated.length
        ? `Repetiste elementos que YA EXISTEN (${repeated.slice(0, 10).join(', ')}): propón otros DIFERENTES del mismo tema, también menos frecuentes o más específicos.`
        : '',
      // [Fix 2026-10-28 · Variedad]: con muchos elementos ya creados se pide explorar sub-aspectos del tema → más elementos NUEVOS por ronda (pedir 16 de un tema ya no se queda en 4)
      exclude.length >= 6
        ? 'Ya hay muchos elementos de este tema: explora sub-aspectos, situaciones, sinónimos o casos menos frecuentes pero útiles para el nivel, sin salirte del tema.'
        : '',
      input.language === Language.ZH
        ? 'Chino: el campo principal (lemma/text/source) y los ejemplos van en caracteres chinos (汉字); el pinyin con tonos va SOLO en "romanization".'
        : '',
      input.language === Language.RU
        ? 'Ruso: el campo principal y los ejemplos van en alfabeto cirílico; la transliteración latina va SOLO en "romanization".'
        : '',
      // [2026-11-05 · Regla de vocabulario]: los ejercicios también evalúan artículos y clasificadores
      input.kind === CurriculumItemKind.EXERCISE &&
      !VERB_TOPIC.test(input.topic) && // [2026-11-27]: en temas de verbos no se fuerzan preguntas de artículos
      ARTICLE_EXERCISE[input.language]
        ? ARTICLE_EXERCISE[input.language]
        : '',
      input.kind === CurriculumItemKind.EXERCISE
        ? '"answerKey" es SIEMPRE una lista (array) aunque haya una sola respuesta, p. ej. ["la bonne réponse"].'
        : '',
      count === 1
        ? `Responde SOLO con un objeto JSON con esta forma exacta: ${shape}`
        : `Responde SOLO con JSON: {"items": [${count} objetos, cada uno con esta forma exacta: ${shape}]}`,
    ]
      .filter(Boolean) // Quita las líneas vacías condicionales
      .join('\n');
  }
}

@Injectable()
export class SuggestTopicsQuery {
  constructor(
    @Inject(CURRICULUM_LLM) private readonly llm: CurriculumLlm,
    @Inject(CURRICULUM_REPOSITORY)
    private readonly items: ICurriculumRepository,
  ) {}

  // [Sugerencia de temas]: el autor ya ve el temario existente en la lista → el botón pide a la IA temas NUEVOS (sin repetir el temario) acordes al tipo, idioma y nivel
  async execute(
    input: DraftTarget & { kind?: CurriculumItemKind },
  ): Promise<{ topics: string[]; llmRequired: boolean }> {
    const catalog = (
      await this.items.searchTopics({
        language: input.language,
        level: input.level,
        skill: input.skill,
        kind: input.kind,
        limit: 50,
      })
    ).map((t) => t.name);
    const lang = LANGUAGE_LABEL[input.language];
    const kind = input.kind
      ? ` para recursos de tipo "${CURRICULUM_ITEM_KIND_LABEL_ES[input.kind]}" (${TOPIC_HINT[input.kind]})`
      : '';
    const prompt = [
      `Eres coordinador académico de ${lang} (MCER) para hispanohablantes.`,
      `Propón 8 temas del temario de ${lang} nivel ${input.level}, habilidad "${LANGUAGE_SKILL_LABEL_ES[input.skill]}"${kind}.`,
      catalog.length
        ? `No repitas estos temas que ya existen: ${catalog.slice(0, 30).join('; ')}.`
        : '',
      'Cada tema: nombre corto (2-6 palabras), en español, sin numeración.',
      'Responde SOLO con JSON: {"topics": ["tema 1", "tema 2", ...]}',
    ]
      .filter(Boolean)
      .join('\n');

    const { data } = await this.llm.generateJson(prompt, 300);
    const raw = data as { topics?: unknown };
    const seen = new Set(catalog.map((t) => slugify(t))); // Temario + ya añadidos (comparación normalizada)
    // `Array.isArray` + type guard (TS) + `Set` (ES2015): strings útiles, únicos y NUEVOS; máx. 10
    const topics = Array.isArray(raw?.topics)
      ? raw.topics
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.trim())
          .filter(
            (t) =>
              t.length >= 2 &&
              t.length <= 160 &&
              !seen.has(slugify(t)) &&
              Boolean(seen.add(slugify(t))),
          )
          .slice(0, 10)
      : [];
    if (!topics.length)
      throw new UnprocessableEntityException(
        'La IA no devolvió temas nuevos. Intenta de nuevo.',
      );
    return { topics, llmRequired: true };
  }
}
