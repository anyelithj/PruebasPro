// [Spec grammarGaps · 2026-11-25]: qué bloques le faltan a una regla gramatical generada (se piden después en llamadas cortas)
import { GRAMMAR_MODES, grammarGaps } from './ai-draft.queries';

const table = (n: number) => GRAMMAR_MODES.map((mode) => ({ text: `${n} ${mode}`, translationEs: 't', mode, set: n }));
const forms = { pattern: 'S + V', example: 'I go.', descriptionEs: 'x', reality: 'y' };

describe('grammarGaps', () => {
  it('regla vacía → falta todo y las tablas pedidas', () => {
    expect(grammarGaps({}, 2)).toEqual({ about: true, reading: true, forms: true, formula: true, tables: [1, 2] });
  });
  it('regla completa → sin huecos', () => {
    const text = 'One. Two. Three. Four. Five. Six. Seven.'.repeat(12);
    const c = { whatIsEs: 'a', howToUseEs: 'b', whenToUseEs: 'c', reading: { text }, forms: { affirmative: forms, negative: forms, interrogative: forms }, examples: [...table(1), ...table(2)], formula: { pattern: 'S ➔ V', parts: [{ pattern: 'Subject + had' }, { pattern: 'would + V1' }] } };
    expect(grammarGaps(c, 2)).toEqual({ about: false, reading: false, forms: false, formula: false, tables: [] });
  });
  it('lectura corta y tabla incompleta', () => {
    // [2026-11-27]: tabla con solo 2 modalidades básicas (sin interrogativa) sigue incompleta; con las 3 básicas ya cuenta (CORE_MODES)
    const g = grammarGaps({ reading: { text: 'I put my bag in the backpack. My shoes are on the closet.' }, examples: table(1).slice(0, 2).map((e) => ({ ...e, set: 1 })) }, 1);
    expect(g.reading).toBe(true);
    expect(g.tables).toEqual([1]);
  });
});

describe('grammarGaps · tablas con las 3 modalidades básicas (2026-11-27)', () => {
  it('afirmativa + negativa + interrogativa bastan', () => {
    expect(grammarGaps({ examples: table(1).slice(0, 3) }, 1).tables).toEqual([]);
  });
});

describe('grammarGaps · fórmula canónica maestra (2026-11-27)', () => {
  it('un solo bloque o sin patrón → falta la fórmula', () => {
    expect(grammarGaps({ formula: { pattern: 'A ➔ B', parts: [{ pattern: 'x' }] } }, 0).formula).toBe(true);
    expect(grammarGaps({ formula: { parts: [{ pattern: 'x' }, { pattern: 'y' }] } }, 0).formula).toBe(true);
  });
});
