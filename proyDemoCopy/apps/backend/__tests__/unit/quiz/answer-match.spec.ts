// [2026-11-27 · examen por destrezas]: corrección local de completar, listening, dictado y speaking
import { isCorrectLocal, wordOverlap } from '../../../src/modules/quiz/domain/answer-match';
import { QuestionType } from '../../../src/modules/quiz/domain/entities/question.entity';

describe('answer-match', () => {
  it('completar el espacio: sin tildes ni mayúsculas y con variantes «|»', () => {
    expect(isCorrectLocal(QuestionType.FILL_BLANK, "don't|do not", 'Do not')).toBe(true);
    expect(isCorrectLocal(QuestionType.FILL_BLANK, 'está', 'ESTA')).toBe(true);
    expect(isCorrectLocal(QuestionType.FILL_BLANK, 'went', 'go')).toBe(false);
  });
  it('dictado y speaking toleran un 20 % de palabras', () => {
    expect(wordOverlap('Could you tell me where the station is', 'could you tell me where station is')).toBeGreaterThanOrEqual(0.8);
    expect(isCorrectLocal(QuestionType.SPEAKING, 'Could you tell me where the station is', 'could you tell me where the station is?')).toBe(true);
    expect(isCorrectLocal(QuestionType.DICTATION, 'Could you tell me where the station is', 'where is it')).toBe(false);
  });
  it('opción múltiple sigue siendo coincidencia exacta', () => {
    expect(isCorrectLocal(QuestionType.MULTIPLE_CHOICE, 'Paris', ' paris ')).toBe(true);
  });
});
