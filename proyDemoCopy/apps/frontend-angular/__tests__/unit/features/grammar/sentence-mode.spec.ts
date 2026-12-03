import { formulaParts, sentenceMode } from '@features/grammar/domain/models/grammar';
// [sentenceMode · 2026-11-23]: la modalidad del corpus sale de la oración (nunca «Uso»/«Nota»)

describe('sentenceMode', () => {
  it('interrogativa, negativa y afirmativa', () => {
    expect(sentenceMode('Are you listening?')).toBe('interrogative');
    expect(sentenceMode("I'm not working today.")).toBe('negative');
    expect(sentenceMode("It isn't raining.")).toBe('negative');
    expect(sentenceMode("I'm reading a book right now.")).toBe('formula');
    expect(sentenceMode('I know the answer.')).toBe('formula'); // «know» no es «no»
  });
});

describe('formulaParts', () => {
  it('parte la fórmula por «+»', () => {
    expect(formulaParts('Sujeto + am / is / are + verbo con -ing')).toEqual(['Sujeto', 'am / is / are', 'verbo con -ing']);
  });
});
