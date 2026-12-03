import { repairExercise } from './ai-draft.queries';
import { validateCurriculumContent } from '../../domain/content/curriculum-content.schema';
import { CurriculumItemKind } from '../../domain/value-objects/curriculum-item-kind.vo';
// [repairExercise · 2026-11-26]: la clave que el LLM da como letra/número/variante se mapea a la opción real → el borrador pasa el esquema (sin 422)

describe('repairExercise', () => {
  it('letra «B» → opción real', () => {
    const d: Record<string, unknown> = { prompt: 'I ___ a student', type: 'multiple_choice', options: ['A) is', 'B) am', 'C) are'], answerKey: 'B' };
    repairExercise(d);
    expect(d.answerKey).toEqual(['am']);
    expect(validateCurriculumContent(CurriculumItemKind.EXERCISE, d).ok).toBe(true);
  });
  it('`answer` + capitalización distinta', () => {
    const d: Record<string, unknown> = { prompt: 'x', type: 'multiple_choice', options: ['Apple', 'Pear'], answer: 'apple.' };
    repairExercise(d);
    expect(d.answerKey).toEqual(['Apple']);
  });
  it('tipo elegido manda: verdadero/falso normalizado', () => {
    const d: Record<string, unknown> = { prompt: 'Paris is in Spain', type: 'multiple_choice', answerKey: ['falso'] };
    repairExercise(d, 'true_false');
    expect(d).toMatchObject({ type: 'true_false', options: ['True', 'False'], answerKey: ['False'] });
  });
  it('fill_blank sin opciones', () => {
    const d: Record<string, unknown> = { prompt: 'She ___ tall', options: ['is'], answerKey: 'is' };
    repairExercise(d, 'fill_blank');
    expect(d.options).toBeUndefined();
    expect(validateCurriculumContent(CurriculumItemKind.EXERCISE, d).ok).toBe(true);
  });
});
