import { CurriculumItemKind } from '../value-objects/curriculum-item-kind.vo';
import { validateCurriculumContent } from './curriculum-content.schema';
// [Test · Ficha de gramática completa · 2026-11-20]: los bloques nuevos (descriptor, interferencia, fórmula, estructuras, reactivos, IPA/modalidad de ejemplos)
// se CONSERVAN al guardar (antes `z.object` descartaba las claves desconocidas) y las reglas antiguas siguen siendo válidas | [Patrón]: AAA

describe('GRAMMAR_RULE · ficha completa', () => {
  it('conserva los bloques opcionales del diseño', () => {
    const r = validateCurriculumContent(CurriculumItemKind.GRAMMAR_RULE, {
      title: 'Mixed conditionals',
      explanationEs: 'Pasado irreal con resultado presente.',
      descriptor: 'Descriptor #108.4',
      interference: { incorrect: 'If I would have studied…', correct: 'If I had studied…', mnemonic: 'No "would" in the "if" clause' },
      formula: { pattern: 'Past [V3] ➔ Present [V1]', parts: [{ label: 'Prótasis', tense: 'Past Perfect', pattern: 'IF + had + V3' }] },
      forms: { negative: { pattern: "If + hadn't + V3", example: "If we hadn't missed the flight…" } },
      examples: [{ text: 'If she had gone, she would be here.', translationEs: 'Si hubiera ido, estaría aquí.', ipa: 'ɪf ʃiː', mode: 'affirmative', note: 'Lexical focus' }],
      items: [{ type: 'Cloze', prompt: 'If the architect ___ (foresee)…', distractors: ['would foresee'], answer: 'had foreseen' }],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const c = r.content as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- lectura del resultado en el test
    expect(c.descriptor).toBe('Descriptor #108.4');
    expect(c.interference.correct).toBe('If I had studied…');
    expect(c.formula.parts[0].tense).toBe('Past Perfect');
    expect(c.forms.negative.pattern).toBe("If + hadn't + V3");
    expect(c.examples[0]).toMatchObject({ ipa: 'ɪf ʃiː', mode: 'affirmative', note: 'Lexical focus' });
    expect(c.items[0].answer).toBe('had foreseen');
  });

  it('acepta una regla antigua (solo título, explicación y ejemplos)', () => {
    const r = validateCurriculumContent(CurriculumItemKind.GRAMMAR_RULE, { title: 'a / an', explanationEs: 'Según el sonido.', examples: [{ text: 'an hour', translationEs: 'una hora' }] });
    expect(r.ok).toBe(true);
  });

  it('rechaza una modalidad desconocida', () => {
    const r = validateCurriculumContent(CurriculumItemKind.GRAMMAR_RULE, { title: 'x', explanationEs: 'y', examples: [{ text: 'a', translationEs: 'b', mode: 'other' }] });
    expect(r.ok).toBe(false);
  });
});
