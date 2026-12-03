import { draftProblem, typePlan } from './generate-activity-draft.use-case';
// [Spec · 2026-11-30]: ítems incoherentes de la IA de Prácticas (casos reales del registro bfbf9ac8…) se descartan; los buenos pasan

const item = (itemType: 'fill_blank' | 'multiple_choice' | 'drag_order', prompt: string, options: string[], accepted: string[][]) => ({ itemType, prompt, options, accepted });

describe('draftProblem / typePlan', () => {
  it('descarta frases en español cuando se pidió inglés', () => {
    expect(draftProblem(item('fill_blank', 'Dame ___ la llave.', ['a', 'an'], [['a']]), 'en')).toBe('language');
    expect(draftProblem(item('fill_blank', 'Tienes que _______ tu tarea.', [], [['hacer']]), 'en')).toBe('language');
  });
  it('descarta índices como respuesta, marcadores y huecos en «ordenar»', () => {
    expect(draftProblem(item('fill_blank', 'Please __ the book on the table.', ['put', 'take'], [['0']]), 'en')).toBe('index');
    expect(draftProblem(item('fill_blank', '<Igual que antes>, ¿<who> ___ go?', [], [['he']]), 'en')).toBe('placeholder');
    expect(draftProblem(item('drag_order', 'We go to the ___ and the ___.', ['home', 'park'], [['home', 'park']]), 'en')).toBe('blanks');
  });
  it('acepta un hueco bien formado y reparte los tipos', () => {
    expect(draftProblem(item('fill_blank', 'Please ___ the door.', [], [['close']]), 'en')).toBeNull();
    expect(typePlan(['fill_blank', 'multiple_choice', 'drag_order'], 4, 1)).toEqual(['multiple_choice', 'drag_order', 'fill_blank', 'multiple_choice']);
  });
});
