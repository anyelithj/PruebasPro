import { gapAnswerOk, gapHeardOk, lyricGap } from '@features/music/domain/models/music';
// [Spec · Completa la letra · 2026-11-24]: hueco cada 3 versos en la palabra más larga · la respuesta acepta mayúsculas, signos y dictado con más palabras

describe('lyricGap / gapAnswerOk', () => {
  it('solo el 3.º verso de cada grupo lleva hueco, en su palabra más larga', () => {
    expect(lyricGap('Yesterday all my troubles', 0)).toBeNull();
    expect(lyricGap('Yesterday all my troubles', 2)).toMatchObject({ at: 0, answer: 'yesterday' });
    expect(lyricGap('oh oh', 2)).toBeNull(); // sin palabra de 3 letras
  });
  it('acepta la palabra con signos, mayúsculas o dentro de una frase dictada', () => {
    const gap = lyricGap('seemed so far away', 2)!;
    expect(gap.answer).toBe('seemed');
    expect(gapAnswerOk('Seemed!', gap)).toBe(true);
    expect(gapAnswerOk('it seemed so', gap)).toBe(true);
    expect(gapAnswerOk('seem', gap)).toBe(false);
  });
  // [2026-11-29]: dictado → todas las hipótesis del micrófono, sin apóstrofos/tildes y 1 letra de margen en palabras largas
  it('gapHeardOk acepta la palabra en otra hipótesis o con 1 letra de diferencia', () => {
    expect(gapHeardOk(['Spiel', 'will'], { answer: 'will' })).toBe(true);
    expect(gapHeardOk(['ausgehen'], { answer: "ausgeh'n" })).toBe(true);
    expect(gapHeardOk(['standig'], { answer: 'ständig' })).toBe(true);
    expect(gapHeardOk(['Spiel'], { answer: 'will' })).toBe(false);
    expect(gapHeardOk(['Flagge'], { answer: 'flattern' })).toBe(false);
  });
});
