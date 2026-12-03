import { z } from 'zod';
import { CurriculumItemKind } from '../value-objects/curriculum-item-kind.vo';
import {
  Language,
  LANGUAGE_LABEL,
} from '../../../../shared/domain/language.vo';
// [Especificación del contenido]: un esquema por tipo de recurso para que el JSONB sea estructurado y reutilizable, no texto libre | [Patrón]: Specification + Schema Registry | [Principio]: OCP + SRP | [Paradigma]: Declarativo
// [Tecnología]: Zod (librería de validación pura, sin E/S ni framework) → el dominio sigue independiente de NestJS/TypeORM

// [EXERCISE_TYPES · 2026-11-26]: tipos de pregunta del ejercicio (SSOT para el esquema, el DTO y el prompt de la IA) | `as const` (TS): tupla literal
export const EXERCISE_TYPES = ['multiple_choice', 'true_false', 'fill_blank', 'open_answer'] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

// `const` + funciones auxiliares: bloques reutilizables entre esquemas | [Principio]: DRY
// [sanitize · 2026-10-27]: quita lo que PostgreSQL rechaza en JSONB/text → antes un recurso importado de PDF/OCR con «\u0000» (o un emoji cortado
// a la mitad por `.slice`, que deja un surrogate suelto) fallaba con 500 «Internal server error» al guardar | [Principio]: Fail Safe (se limpia, no se rechaza)
// Regex: caracteres de control C0 salvo \t \n \r + surrogates UTF-16 sin pareja (lookbehind/lookahead, ES2018)
const UNSAFE_CHARS =
  // eslint-disable-next-line no-control-regex -- se buscan precisamente los caracteres de control
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
export const sanitizeText = (s: string): string => s.replace(UNSAFE_CHARS, '');
const clean = () => z.string().transform(sanitizeText); // `.transform` (Zod): normaliza ANTES de las reglas de longitud (`.pipe`)
const text = (max: number) => clean().pipe(z.string().trim().min(1).max(max)); // Texto obligatorio con límite (evita payloads enormes)
const optionalText = (max: number) =>
  clean().pipe(z.string().trim().max(max)).optional(); // `.optional()` (Zod): admite undefined

// [IPA con referencia dialectal]: la variante es OBLIGATORIA (no se afirma una pronunciación universal) | [Regla del producto]
const ipaSchema = z.object({
  value: text(200), // Transcripción IPA, p. ej. /ˈwɔːtə/
  variant: text(20), // Variante regional BCP-47, p. ej. en-GB, en-US, pt-BR, pt-PT
  source: optionalText(300), // Diccionario o referencia de la transcripción
});

// [Ejemplo con traducción]: reutilizado por reglas y vocabulario
// [Imagen embebida]: data URL WebP/PNG/JPEG en base64, reducida en el navegador (≤ 256 px) → sin servidor de archivos extra | máx. ~110 KB
const imageSchema = z
  .string()
  .max(150_000)
  .regex(
    /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/,
    'Imagen no válida (WebP, PNG o JPEG en base64)',
  );

// [Apoyo visual · 2026-10-30]: emoji o imagen opcional en TODOS los tipos de recurso (antes solo vocabulario) | spread en cada `z.object` → sin migración: el contenido es JSONB | [Principio]: DRY
const visual = {
  emoji: optionalText(16), // Emoji que representa el elemento (p. ej. 🍎)
  image: imageSchema.optional(), // Imagen pequeña adjunta por el docente
};

const exampleSchema = z.object({
  text: text(500), // Frase en el idioma objetivo
  translationEs: text(500), // Traducción al español
  romanization: optionalText(500), // Pinyin con tonos (zh) o transliteración (ru), opcional
});

// [Bloques de la ficha de gramática · 2026-11-20]: piezas del diseño docs/12_actividades_ficha_de_gramática | [Principio]: DRY (optionalText) + OCP (campos opcionales: el contenido antiguo sigue siendo válido)
const grammarExampleSchema = exampleSchema.extend({
  ipa: optionalText(500), // IPA ya conocida → la vista no la recalcula
  mode: z
    // [2026-11-25 · pedido del usuario]: + respuestas corta/larga positiva/negativa como FILAS de la tabla (cada una con su traducción)
    .enum(['affirmative', 'negative', 'interrogative', 'short_yes', 'short_no', 'long_yes', 'long_no', 'modal', 'inversion'])
    .optional(), // Modalidad (tipo de oración) de la fila del corpus
  note: optionalText(200), // Foco léxico, reducción o matiz
  // [2026-11-24 · Cartilla «Respuesta: fórmula»]: en las interrogativas, respuesta corta (Yes, he does.) y larga (Yes, he plays soccer.) | opcionales → lo antiguo sigue válido
  shortAnswer: optionalText(200),
  longAnswer: optionalText(300),
  // [2026-11-25 · «N elementos = N tablas»]: número de la tabla (grupo) → afirmativa, negativa y pregunta de la MISMA situación van juntas | `z.number().int()` (Zod) · opcional: lo antiguo sigue válido
  set: z.number().int().min(1).max(20).optional(), // 2026-11-25: cada tabla = 7 filas (mismo contexto)
});
const formulaPartSchema = z.object({
  label: optionalText(80), // «Prótasis (condición pasada no real)»
  tense: optionalText(60), // «Past Perfect»
  pattern: optionalText(300), // «IF + [ Subject + had (not) + V3 ]»
  noteEs: optionalText(300), // Qué expresa
});
const grammarFormSchema = z.object({
  pattern: optionalText(300), // Plantilla de la estructura
  descriptionEs: optionalText(500), // Para qué sirve
  example: optionalText(500), // Frase modelo
  reality: optionalText(300), // Realidad actual / intención pragmática
});
const grammarItemSchema = z.object({
  type: optionalText(80), // «Cloze / Fill-in-the-blank»
  difficulty: optionalText(20), // «C1.1»
  prompt: text(500), // Enunciado (hueco o segmentos marcados)
  distractors: z.array(text(200)).max(4).default([]),
  answer: optionalText(300), // Clave
});

// [Palabra de una ficha de fonema · 2026-10-24]: palabra en el idioma + IPA (opcional: la vista la calcula si falta) + traducción opcional
const pronunciationWordSchema = z.object({
  text: text(120),
  ipa: optionalText(120),
  translationEs: optionalText(300),
});

// [Ficha completa del fonema · 2026-11-28]: piezas de /resources/fonema guardadas en la BD (antes solo en la config estática del inglés)
const pronunciationPartsSchema = z.object({
  mouth: optionalText(300), // Boca (apertura de la mandíbula)
  tongue: optionalText(300), // Lengua
  lips: optionalText(300), // Labios
  voicing: optionalText(300), // Cuerdas vocales
  airflow: optionalText(300), // Salida del aire
  duration: optionalText(300), // Duración
});
const pronunciationSpellingSchema = z.object({
  grapheme: text(40), // Grafía que produce el sonido («ão», «-am átono»)
  example: optionalText(120), // Palabra de ejemplo con esa grafía
  ipa: optionalText(120), // IPA de la palabra de ejemplo
});
const minimalPairSchema = z.object({ a: text(80), aIpa: optionalText(120), b: text(80), bIpa: optionalText(120) }); // «pão ≠ pau»
const pronunciationExceptionSchema = z.object({
  text: text(120), // Palabra con la grafía pero OTRO sonido
  ipa: optionalText(120),
  sound: optionalText(20), // Sonido que tiene en realidad (sin barras)
});

// [Registro tipo → esquema]: `Record<Enum, ZodType>` obliga (en compilación) a definir un esquema para CADA tipo | [Patrón]: Registry
export const CURRICULUM_CONTENT_SCHEMAS = {
  [CurriculumItemKind.GRAMMAR_RULE]: z.object({
    title: text(160), // Nombre de la regla (p. ej. "Present perfect")
    explanationEs: text(4000), // Explicación en español
    structure: optionalText(300), // Fórmula (p. ej. "have/has + participio")
    // [2026-11-20]: ejemplos de la ficha completa → + IPA, modalidad (afirmativa, negativa…) y nota (antes la IPA se perdía: `z.object` descarta claves desconocidas)
    // [2026-11-25]: máx. 80 → hasta 11 tablas de 7 tipos de oración (afirmativa · negativa · interrogativa · 4 respuestas)
    examples: z.array(grammarExampleSchema).max(80).default([]), // `.default([])` (Zod): array vacío si no llega
    // [2026-11-25 · pedido del usuario «¿Qué es? · Cómo se usa · Cuándo se aplica» + «un texto aplicando la regla»]: bloques OPCIONALES (lo antiguo sigue válido)
    whatIsEs: optionalText(1500), // Qué es la regla
    howToUseEs: optionalText(1500), // Cómo se forma y se usa
    whenToUseEs: optionalText(1500), // Cuándo se aplica
    reading: z
      .object({
        title: optionalText(160), // Título del texto
        text: optionalText(3000), // Texto en el idioma que aplica la regla varias veces (opcional: un título suelto no rechaza el guardado)
        translationEs: optionalText(3000), // Traducción al español
      })
      .optional(),
    // [Ficha de gramática completa · 2026-11-20 · diseño docs/12]: bloques OPCIONALES (todo texto opcional → un bloque a medio llenar no rechaza el guardado; la vista solo pinta lo que tiene datos)
    descriptor: optionalText(80), // «Descriptor oficial #108.4»
    interference: z
      .object({
        incorrect: optionalText(300), // Frase errónea por calco del español
        correct: optionalText(300), // Forma correcta
        explanationEs: optionalText(1000), // Por qué ocurre
        mnemonic: optionalText(200), // Regla nemotécnica
      })
      .optional(),
    formula: z
      .object({
        pattern: optionalText(200), // «Past Action [V3] ➔ Present Consequence [V1]»
        parts: z.array(formulaPartSchema).max(3).default([]), // Prótasis / apódosis
      })
      .optional(),
    forms: z
      .object({
        affirmative: grammarFormSchema.optional(),
        negative: grammarFormSchema.optional(),
        interrogative: grammarFormSchema.optional(),
      })
      .optional(),
    items: z.array(grammarItemSchema).max(6).optional(), // Reactivos LMS (cloze, detección de error…)
    ...visual,
  }),
  [CurriculumItemKind.VOCABULARY]: z.object({
    lemma: text(160), // Forma canónica de la palabra
    partOfSpeech: optionalText(40), // Categoría gramatical
    gender: optionalText(20), // Género gramatical (de, fr, pt, es, ru)
    article: optionalText(10), // [2026-11-02]: artículo del sustantivo (der/die/das, le/la/l'/les, o/a/os/as, el/la/los/las; en opcional; ru/zh no aplica) → regla en vocabulary-article.ts
    plural: optionalText(160), // [2026-11-05]: plural con su artículo (die Tische, les livres, os livros, los libros) · ru: nominativo plural
    classifier: optionalText(40), // [2026-11-05]: zh → clasificador con numeral (一本书 · yì běn shū)
    translationEs: text(300), // Traducción al español
    ipa: ipaSchema.optional(), // IPA opcional, pero si existe debe incluir variante
    romanization: optionalText(160), // Pinyin/transliteración
    examples: z.array(exampleSchema).max(10).default([]),
    ...visual,
  }),
  [CurriculumItemKind.EXAMPLE]: exampleSchema.extend(visual), // `.extend` (Zod): los ejemplos anidados no llevan imagen, el recurso «ejemplo» sí
  [CurriculumItemKind.TRANSLATION]: z.object({
    source: text(1000), // Texto original
    targetEs: text(1000), // Traducción verificada al español
    notes: optionalText(1000), // Matices o alternativas válidas
    ...visual,
  }),
  [CurriculumItemKind.PRONUNCIATION]: z.object({
    text: text(200), // Palabra o frase
    ipa: ipaSchema, // Obligatoria en este tipo
    romanization: optionalText(200),
    audioRef: optionalText(300), // Referencia a audio en caché (clave), nunca audio embebido
    ruleEs: optionalText(1000), // [2026-10-23]: regla fonética en español (p. ej. «la -ed suena /t/ tras sonido sordo») = CUÁNDO se usa el sonido
    examples: z.array(exampleSchema.extend({ ipa: optionalText(500) })).max(10).default([]), // [2026-10-23]: frases que aplican la regla | [2026-11-28]: + IPA (frase objetivo y «Frases donde se oye»)
    // [Ficha completa del fonema · 2026-11-28 · pedido del usuario «debe tener SIEMPRE los campos de /resources/fonema?language=en&p=ɒ»]: bloques que antes solo
    //   tenía el inglés (config estática) → ahora viven en la BD para todos los idiomas | opcionales → el contenido antiguo sigue siendo válido (OCP)
    mouthEs: optionalText(1000), // «Definición canónica (ortofonía comparada)»
    articulationParts: pronunciationPartsSchema.optional(), // Boca · lengua · labios · cuerdas vocales · salida del aire · duración
    mistakesEs: z.array(text(300)).max(6).default([]), // «Alerta pedagógica para hispanohablantes (filtro fonológico L1)»
    spellings: z.array(pronunciationSpellingSchema).max(8).default([]), // «Cómo se escribe» y «Reglas de distribución»
    pairs: z.array(minimalPairSchema).max(8).default([]), // «Matriz de contrastes» (pares mínimos)
    exceptions: z.array(pronunciationExceptionSchema).max(8).default([]), // «Excepciones: cuándo no se aplica»
    // [Ficha de fonema · 2026-10-24]: para un sonido como /ɒ/ → símbolo, cómo se articula y palabras de ejemplo (cada una con audio en la vista)
    phoneme: optionalText(20), // Símbolo IPA sin barras (p. ej. "ɒ")
    articulationEs: optionalText(1000), // CÓMO se pronuncia: labios, lengua y mandíbula comparados con el español
    // [2026-11-14]: imagen o video de la boca (clave de /pronunciation-media, p. ej. «video-mp4-<uuid>») · '' = sin archivo
    // [2026-11-14 · URL]: o un enlace https (imagen externa o video de YouTube) → la vista decide cómo pintarlo | solo https (sin http/javascript:)
    mouthMedia: z
      .string()
      .trim()
      .max(500)
      .regex(/^(((image|video)-[a-z0-9]+-[0-9a-f-]{36})|https:\/\/[^\s"'<>]+)?$/)
      .optional(),
    words: z.array(pronunciationWordSchema).max(20).default([]), // Palabras donde aparece el sonido
    ...visual,
  }),
  [CurriculumItemKind.COMMON_ERROR]: z.object({
    incorrect: text(500), // Forma errónea típica
    correct: text(500), // Forma correcta
    explanationEs: text(2000), // Por qué es un error
    ruleKey: optionalText(120), // `key` de la regla gramatical relacionada (enlace por clave natural)
    ...visual,
  }),
  [CurriculumItemKind.EXERCISE]: z
    .object({
      prompt: text(2000), // Enunciado
      type: z.enum(EXERCISE_TYPES), // `z.enum` (Zod): literal cerrado
      options: z.array(text(300)).max(8).optional(), // Opciones (solo multiple_choice)
      answerKey: z.array(text(500)).min(1).max(10), // Respuestas aceptadas → corrección determinista SIN LLM
      explanationEs: optionalText(2000),
      rubricKey: optionalText(120), // Rúbrica asociada (open_answer)
      ...visual,
    })
    // `.superRefine` (Zod): validación cruzada entre campos | [Patrón]: Specification compuesta
    .superRefine((ex, ctx) => {
      // Regla: una pregunta de opción múltiple necesita opciones y la clave debe estar entre ellas
      if (ex.type === 'multiple_choice') {
        if (!ex.options || ex.options.length < 2) {
          ctx.addIssue({
            code: 'custom',
            path: ['options'],
            message: 'multiple_choice requiere al menos 2 opciones',
          });
        } else if (!ex.answerKey.every((k) => ex.options!.includes(k))) {
          ctx.addIssue({
            code: 'custom',
            path: ['answerKey'],
            message: 'Cada respuesta de answerKey debe estar en options',
          });
        }
      }
    }),
  [CurriculumItemKind.RUBRIC]: z.object({
    title: text(160),
    ...visual,
    criteria: z
      .array(
        z
          .object({
            name: text(120), // Criterio (p. ej. "Coherencia")
            descriptorEs: text(1000), // Qué se evalúa
            maxPoints: z.number().int().min(1).max(100), // `z.number().int()` (Zod): entero positivo acotado
            bands: z
              .array(
                z.object({
                  points: z.number().int().min(0).max(100),
                  descriptorEs: text(1000),
                }),
              )
              .max(10)
              .default([]),
          })
          // [Sprint 5.5 · niveles ≤ peso]: ninguna banda puede otorgar más puntos que el peso del criterio | [Patrón]: Specification
          .refine((c) => c.bands.every((b) => b.points <= c.maxPoints), {
            message: 'Cada banda debe tener points ≤ maxPoints del criterio',
            path: ['bands'],
          }),
      )
      .min(1)
      .max(20),
  }),
} satisfies Record<CurriculumItemKind, z.ZodType>; // `satisfies` (TS 4.9): verifica el tipo sin perder la inferencia de cada esquema

// `export type` (TS): resultado discriminado → el llamador no necesita try/catch | [Patrón]: Result / Either | [Paradigma]: Funcional
export type ContentValidationResult =
  | { ok: true; content: Record<string, unknown> } // Contenido normalizado (trim, defaults)
  | { ok: false; errors: string[] }; // Mensajes legibles "campo: motivo"

// [Validador del dominio]: función pura que el caso de uso llama antes de persistir
export function validateCurriculumContent(
  kind: CurriculumItemKind,
  content: unknown,
): ContentValidationResult {
  const result = CURRICULUM_CONTENT_SCHEMAS[kind].safeParse(content); // `safeParse` (Zod): no lanza excepción
  if (result.success) {
    return { ok: true, content: result.data }; // Devuelve la versión normalizada
  }
  // `map` (ES5): convierte cada issue de Zod en "ruta: mensaje"
  return {
    ok: false,
    errors: result.error.issues.map(
      (i) => `${i.path.join('.') || '(raíz)'}: ${i.message}`,
    ),
  };
}

// [Textos en el idioma objetivo por tipo]: campos que DEBEN estar escritos en el idioma del recurso (traducciones y explicaciones van en español) | [Patrón]: Lookup Table
type Pair = { text?: unknown; translation?: unknown }; // Texto original + su traducción (para detectar "traducción = original")
const targetTexts = (
  c: Record<string, unknown>,
): Array<{ text: string; translation?: unknown }> => {
  const examples = Array.isArray(c.examples)
    ? (c.examples as Array<{ text?: unknown; translationEs?: unknown }>).map(
        (e) => ({ text: e.text, translation: e.translationEs }),
      )
    : [];
  const options = Array.isArray(c.options)
    ? (c.options as unknown[]).map((o) => ({ text: o }))
    : [];
  // [2026-10-24]: las palabras de una ficha de fonema también deben estar en el idioma del recurso
  const words = Array.isArray(c.words)
    ? (c.words as Array<{ text?: unknown }>).map((w) => ({ text: w?.text }))
    : [];
  return [
    { text: c.lemma },
    { text: c.text, translation: c.translationEs },
    { text: c.source, translation: c.targetEs },
    { text: c.incorrect },
    { text: c.correct },
    ...examples,
    ...options,
    ...words,
  ].filter(
    (p): p is Pair & { text: string } =>
      typeof p.text === 'string' && p.text.trim() !== '',
  ); // Type guard (TS): solo textos presentes
};

// [Escrituras por idioma]: Unicode Script properties (`\p{Script=…}` + flag `u`, ES2018) → detección determinista sin LLM
const HAN = /\p{Script=Han}/u;
const CYRILLIC = /\p{Script=Cyrillic}/u;
const OTHER_SCRIPTS =
  /[\p{Script=Han}\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const SPANISH_MARKS = /[¿¡ñÑ]/; // Signos exclusivos del español entre los 7 idiomas del catálogo
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim(); // Sin tildes ni signos

// [Regla de coherencia de idioma]: evita recursos "revueltos" (p. ej. un recurso de Inglés con la frase en español) | [Patrón]: Specification | [Paradigma]: Funcional (pura)
// 1) La variante IPA debe pertenecer al idioma · 2) la escritura debe ser la del idioma (zh → Han, ru → cirílico, resto → latino) · 3) sin signos del español si el idioma no es español · 4) una frase no puede ser igual a su traducción
export function languageMismatch(
  language: Language,
  content: Record<string, unknown>,
): string | null {
  const name = LANGUAGE_LABEL[language];
  const variant = (content.ipa as { variant?: string } | undefined)?.variant;
  // `string.startsWith` (ES2015): "fr-FR".startsWith("fr") → válido; "en-GB" en un recurso fr → error legible
  if (variant && !variant.toLowerCase().startsWith(language)) {
    return `La variante IPA "${variant}" no corresponde al idioma ${name}`;
  }
  for (const { text, translation } of targetTexts(content)) {
    const snippet = `«${text.slice(0, 60)}»`;
    if (language === Language.ZH && !HAN.test(text))
      return `El texto ${snippet} no está en ${name} (faltan caracteres chinos)`;
    if (language === Language.RU && !CYRILLIC.test(text))
      return `El texto ${snippet} no está en ${name} (falta alfabeto cirílico)`;
    if (
      language !== Language.ZH &&
      language !== Language.RU &&
      OTHER_SCRIPTS.test(text)
    )
      return `El texto ${snippet} usa una escritura que no es de ${name}`;
    if (language !== Language.ES && SPANISH_MARKS.test(text))
      return `El texto ${snippet} parece estar en español, no en ${name}`;
    // [Traducción idéntica]: solo frases (> 3 palabras) → las palabras sueltas pueden coincidir legítimamente ("hotel")
    if (
      language !== Language.ES &&
      typeof translation === 'string' &&
      text.trim().split(/\s+/).length > 3 &&
      norm(text) === norm(translation)
    ) {
      return `La frase ${snippet} es igual a su traducción: debe estar escrita en ${name}`;
    }
  }
  return null;
}
