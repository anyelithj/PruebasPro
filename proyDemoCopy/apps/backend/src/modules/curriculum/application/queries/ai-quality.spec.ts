import { articleNoun, tableProblem } from './ai-draft.queries';
// [Spec · 2026-11-30]: control de calidad de la IA — pregunta de artículo («Auto») y tablas de la regla gramatical (sin repetir ni negativa falsa)

describe('articleNoun', () => {
  it('detecta el sustantivo de una pregunta de artículo', () => {
    expect(articleNoun({ prompt: "¿Qué artículo se usa con la palabra 'Auto'?", type: 'open_answer', answerKey: ['der', 'die', 'das'] }, 'de')).toBe('Auto');
    expect(articleNoun({ prompt: '___ Auto ist rot.', type: 'multiple_choice', options: ['der', 'die', 'das'], answerKey: ['das'] }, 'de')).toBe('Auto');
  });
  it('ignora ejercicios que no preguntan el artículo', () => {
    expect(articleNoun({ prompt: 'Ich ___ Brot.', type: 'fill_blank', answerKey: ['esse'] }, 'de')).toBeNull();
  });
});

describe('tableProblem', () => {
  const rows = (aff: string, neg: string) => [{ mode: 'affirmative', text: aff }, { mode: 'negative', text: neg }];
  it('rechaza la misma oración en otra tabla y la negativa igual a la afirmativa', () => {
    expect(tableProblem(rows('Ich esse das Essen.', 'Ich esse nicht das Essen.'), ['Ich esse das Essen.'], 'de')).toBe('repeated');
    expect(tableProblem(rows('Ich esse das Essen.', 'Ich esse das Essen.'), [], 'de')).toBe('negative-equal');
    expect(tableProblem(rows('Ich kaufe Brot.', 'Ich kaufe Brot heute.'), [], 'de')).toBe('no-negation');
  });
  it('acepta una tabla bien transformada', () => {
    expect(tableProblem(rows('Ich kaufe das Brot.', 'Ich kaufe das Brot nicht.'), ['Ich esse das Essen.'], 'de')).toBeNull();
  });
});
