import { nounRulePrompt } from '../../../../shared/domain/noun-rule.prompt';
import { Injectable, Optional, ServiceUnavailableException } from '@nestjs/common';
import { NounGrammarService } from '../../../../shared/noun-grammar/noun-grammar.service';
import { grammarNote, termWithArticle } from '../../../curriculum/domain/content/vocabulary-grammar';
import { ConfigService } from '@nestjs/config';
import { OllamaClient } from '../../../ai/ollama.client';
import { CONCEPT_KINDS } from '../../domain/entities/polyglot-concept.entity';
import type {
  DraftConcept,
  PolyglotDraftPort,
} from '../../domain/interfaces/polyglot-draft.interface';
// [Adapter PolyglotDraftClient · Sprint 10.6 · RF-132]: implementa PolyglotDraftPort con el OllamaClient compartido (JSON restringido) — solo términos y emoji; el IPA lo pone después FastAPI LanguageTools (EnrichTerms) | [Patrón]: Adapter + Filter | [Principio]: DIP + DRY (único cliente de Ollama) + determinístico primero | [Paradigma]: POO + funcional

const LANGS = ['en', 'de', 'fr', 'pt', 'ru', 'zh', 'es'] as const;
const ARTICLE_LANGS = ['de', 'fr', 'pt', 'es', 'en', 'ru', 'zh'] as const; // [2026-11-06]: artículo en la palabra · [2026-11-16]: + ru (género, plural) y zh (clasificador, pinyin) para la nota gramatical

// [Escritura por idioma · 2026-10-31]: cada letra debe ser de su alfabeto (`\P{L}` admite espacios y signos) | detecta mezclas reales del modelo como «сnow» | Regex Unicode (ES2018)
const SCRIPT: Readonly<Record<string, RegExp>> = { ru: /^[\P{L}\p{Script=Cyrillic}]+$/u, zh: /^[\P{L}\p{Script=Han}]+$/u };
const LATIN = /^[\P{L}\p{Script=Latin}]+$/u;
// [realEmoji · 2026-11-27 · pedido del usuario «los emojis no los está tomando» (salía «:shirt:»)]: solo se acepta un emoji Unicode real
//   `\p{Extended_Pictographic}` (Regex Unicode ES2018) → un «:shortcode:» o texto queda vacío (el docente lo elige en el selector) | Función pura
// [Fix 2026-11-27 · «salen caracteres mal»]: antes `slice(0, 16)` (unidades UTF-16) podía partir un emoji compuesto (👩‍🏫) → ahora se toma el PRIMER grafema
//   completo con `Intl.Segmenter` (ECMA-402, Node ≥ 16) y solo si mide ≤ 16 unidades (columna del concepto)
const GRAPHEMES = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export const realEmoji = (s: unknown): string => {
  if (typeof s !== 'string' || !/\p{Extended_Pictographic}/u.test(s) || /[:a-z]/i.test(s)) return '';
  const first = GRAPHEMES.segment(s.trim())[Symbol.iterator]().next().value?.segment ?? '';
  return /\p{Extended_Pictographic}/u.test(first) && first.length <= 16 ? first : '';
};
// [meaningKey]: significado sin mayúsculas, tildes ni espacios sobrantes → compara repetidos | Función pura
const meaningKey = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

// [cleanConcepts · 2026-10-31]: sin significados repetidos ni ya usados en el tema, y sin términos en otro alfabeto (quedan como hueco para el docente) | [Patrón]: Filter | [Paradigma]: Funcional (exportada para pruebas)
export function cleanConcepts<T extends { gloss: string; terms: Record<string, string> }>(
  concepts: readonly T[],
  exclude: readonly string[] = [],
): T[] {
  const seen = new Set(exclude.map(meaningKey)); // `Set` (ES2015): significados ya vistos en O(1)
  return concepts.flatMap((c) => {
    const key = meaningKey(c.gloss);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    const terms = Object.fromEntries(
      Object.entries(c.terms).filter(([lang, text]) => (SCRIPT[lang] ?? LATIN).test(text)),
    );
    return [{ ...c, terms }];
  });
}

@Injectable()
export class PolyglotDraftClient implements PolyglotDraftPort {
  private readonly model: string;

  constructor(
    private readonly ollama: OllamaClient,
    config: ConfigService,
    @Optional() private readonly nouns?: NounGrammarService, // [2026-11-06]: artículo de cada sustantivo al generar
  ) {
    // [Mismo modelo compacto que los borradores de Curriculum y Practice]
    this.model =
      config.get<string>('OLLAMA_CURRICULUM_MODEL') ??
      config.get<string>('OLLAMA_QWEN_MODEL') ??
      'qwen2.5:3b';
  }

  async draft(input: {
    topic: string;
    kind: 'word' | 'phrase';
    count: number;
    exclude: string[];
    languages?: readonly string[];
  }): Promise<{ concepts: DraftConcept[]; model: string }> {
    const what =
      input.kind === 'phrase' ? 'short everyday phrases' : 'common nouns or words';
    // [2026-11-27 · pedido del usuario «categoría ropa → palabras sin sentido; pedí 10 y salieron 6; ruso vacío»]:
    //   (1) pertenencia explícita: cada palabra es un objeto/concepto CONCRETO del tema (no verbos ni adjetivos sueltos) · (2) se piden 3 más de las necesarias
    //   porque el filtro descarta repetidos y alfabetos mezclados (luego `slice(count)`) · (3) ru/zh obligatorios en su alfabeto · (4) emoji Unicode real
    //   [Patrón]: Prompt Template + Over-fetch & Filter | [Principio]: Fail Soft
    const ask = input.count + 3;
    const prompt = [
      `Topic (in Spanish): "${input.topic}". Translate the topic to English in "topic_en", then list ${ask} different ${what} for language learners.`,
      'Every item must be a concrete, everyday item that a textbook chapter about this exact topic would teach (for example, a chapter about a room lists the things found in that room). No verbs, no adjectives, no words only loosely associated. Each item must have a different meaning.',
      `For each one give the equivalent in ALL these languages: ${LANGS.join(', ')}. Never leave a language empty. zh in simplified Chinese characters (no pinyin), ru in Cyrillic letters only (no Latin letters).`,
      input.exclude.length
        ? `Do NOT repeat these meanings: ${input.exclude.slice(0, 60).join(', ')}.`
        : '',
      'Return ONLY JSON: {"topic_en":"...","concepts":[{"emoji":"one emoji","gloss":"meaning in Spanish","terms":{"en":"...","de":"...","fr":"...","pt":"...","ru":"...","zh":"...","es":"..."},"grammar":{"de":"...","fr":"...","pt":"...","es":"...","en":"...","ru":"...","zh":"..."}}]}.',
      // [2026-11-28 · pedido del usuario «10 elementos tardan ~20 min»]: la nota gramatical viene en la MISMA respuesta (antes 7 llamadas extra por tanda a /noun-grammar)
      input.kind === 'word'
        ? '"grammar" is a short note IN SPANISH per language: gender and plural (de, fr, pt, es, ru, e.g. "masculino · pl. die Tische"), "contable · pl. books" or "incontable" (en), measure word with pinyin (zh, e.g. "一本书 (yì běn shū)").'
        : '"grammar" may be {} for phrases.',
      '"emoji" must be ONE real Unicode emoji character that pictures the item, never a :shortcode: or text.',
      'Use the singular base form. Never invent IPA.',
      ...LANGS.map((l) => nounRulePrompt(l)).filter(Boolean),
    ]
      .filter(Boolean)
      .join('\n');
    const res = await this.ollama.generate({
      model: this.model,
      prompt,
      options: { temperature: 0.2, num_predict: 2400, num_ctx: 4096 }, // [2026-10-31]: 0.3 → 0.2, menos deriva fuera del tema
    });
    let raw: unknown;
    try {
      raw = JSON.parse(res.response ?? '{}');
    } catch {
      throw new ServiceUnavailableException(
        'La IA devolvió un borrador inválido. Intenta de nuevo.',
      );
    }
    const list = (raw as { concepts?: unknown }).concepts;
    // [Filtro]: solo objetos con glosa y términos de texto (el LLM puede devolver basura)
    const parsed = (Array.isArray(list) ? list : [])
      .map((x) => x as Partial<DraftConcept>)
      .filter((x) => typeof x.gloss === 'string' && x.terms && typeof x.terms === 'object')
      .map((x) => ({
        kind: (CONCEPT_KINDS as readonly string[]).includes(input.kind) ? input.kind : 'word',
        emoji: realEmoji(x.emoji), // [2026-11-27]: «:shirt:» → vacío (no se guarda texto como emoji)
        gloss: String(x.gloss),
        terms: Object.fromEntries(
          Object.entries(x.terms as Record<string, unknown>)
            .filter(([k, v]) => (LANGS as readonly string[]).includes(k) && typeof v === 'string')
            .map(([k, v]) => [k, String(v)]),
        ),
        // [2026-11-28]: nota gramatical del modelo (texto corto, solo idiomas conocidos) | `Object.fromEntries` (ES2019)
        grammar: Object.fromEntries(
          Object.entries((x.grammar ?? {}) as Record<string, unknown>)
            .filter(([k, v]) => (LANGS as readonly string[]).includes(k) && typeof v === 'string' && v.trim())
            .map(([k, v]) => [k, String(v).trim().slice(0, 160)]),
        ),
      }));
    const concepts = cleanConcepts(parsed, input.exclude).slice(0, input.count);
    await this.fillMissing(concepts); // [2026-11-27]: «no pinta datos en ruso» → segunda pasada solo con los idiomas vacíos
    if (input.kind === 'word' && this.nouns) await this.withArticles(concepts, input.languages);
    return { concepts, model: this.model };
  }

  // [fillMissing · 2026-11-27]: conceptos con idiomas vacíos (el filtro de alfabeto quita p. ej. ruso en letras latinas) → UNA llamada corta que traduce
  //   solo esos huecos a partir del inglés/español · lo que vuelva se valida con el MISMO filtro de alfabeto | fallo → quedan vacíos para el docente
  //   [Patrón]: Second Pass + Filter | [Principio]: Fail Soft
  private async fillMissing(concepts: DraftConcept[]): Promise<void> {
    const gaps = concepts
      .map((c, i) => ({ i, base: c.terms.en || c.terms.es || c.gloss, missing: LANGS.filter((l) => !c.terms[l]?.trim()) }))
      .filter((g) => g.base && g.missing.length);
    if (!gaps.length) return;
    const prompt = [
      'Translate each word into the requested languages. zh in simplified Chinese characters, ru in Cyrillic letters only.',
      ...gaps.map((g, k) => `${k}. "${g.base}" → ${g.missing.join(', ')}`),
      'Return ONLY JSON: {"items":[{"n":0,"terms":{"ru":"..."}}]}.',
    ].join('\n');
    try {
      const res = await this.ollama.generate({ model: this.model, prompt, options: { temperature: 0.1, num_predict: 900, num_ctx: 2048 } });
      const items = (JSON.parse(res.response ?? '{}') as { items?: Array<{ n?: number; terms?: Record<string, unknown> }> }).items ?? [];
      for (const it of items) {
        const g = gaps[Number(it.n)];
        if (!g || !it.terms) continue;
        for (const l of g.missing) {
          const v = it.terms[l];
          if (typeof v === 'string' && v.trim() && (SCRIPT[l] ?? LATIN).test(v)) concepts[g.i]!.terms[l] = v.trim();
        }
      }
    } catch {
      /* Fail Soft: los huecos quedan para el docente */
    }
  }

  // [withArticles · 2026-11-06 · Regla obligatoria]: de/fr/pt/es (+ en a/an) → un lote por idioma con /noun-grammar/batch · ru y zh no llevan artículo | fallo → términos tal cual
  // [Velocidad · 2026-11-28 · «10 elementos tardan ~20 min»]: antes 1 llamada al LLM por idioma y tanda aunque el término ya trajera artículo y nota →
  //   ahora solo los idiomas ELEGIDOS y solo los términos a los que les falta el artículo (de/fr/pt/es) o la nota gramatical | [Principio]: Fail Soft + YAGNI
  private async withArticles(concepts: DraftConcept[], languages?: readonly string[]): Promise<void> {
    const required = new Set(['de', 'fr', 'pt', 'es']); // Artículo obligatorio en sustantivos
    await Promise.all(
      ARTICLE_LANGS.filter((l) => !languages?.length || languages.includes(l)).map(async (lang) => {
        const idx = concepts
          .map((c, i) => {
            const t = c.terms[lang]?.trim();
            const needs = !c.grammar?.[lang] || (required.has(lang) && !/\s|['’]/.test(t ?? '')); // Sin espacio ni apóstrofo → le falta «der »/«l'»
            return t && needs ? i : -1;
          })
          .filter((i) => i >= 0);
        if (!idx.length) return;
        const g = await this.nouns!.many(idx.map((i) => concepts[i]!.terms[lang]!), lang);
        idx.forEach((i, k) => {
          const c = concepts[i]!;
          c.terms[lang] = termWithArticle(lang, c.terms[lang]!, g[k] ?? null);
          const note = grammarNote(lang, g[k] ?? null); // [2026-11-16]: plural, género, contable… (regla obligatoria)
          if (note) (c.grammar ??= {})[lang] = note; // Sin datos fiables → se conserva la nota del modelo
        });
      }),
    );
  }
}
