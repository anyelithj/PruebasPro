import { sungWords } from '@shared/ui/organisms/synced-transcript/transcript-line.model';
// [Spec sungWords · 2026-11-22 · karaoke palabra a palabra]: marcas reales de FastAPI cuando existen; si no, reparto por letras | Funcional (sin TestBed)

const words = ['Hello', 'my', 'friend'];

describe('sungWords', () => {
  it('con marcas reales: palabras cuyo inicio ya pasó', () => {
    const timing = [[0, 0.1], [0.6, 0.7], [0.8, 1]] as const; // «my» empieza tarde (pausa del cantante)
    expect(sungWords(words, 0.05, timing)).toBe(1);
    expect(sungWords(words, 0.5, timing)).toBe(1); // El reparto por letras ya habría marcado «my»
    expect(sungWords(words, 0.65, timing)).toBe(2);
  });

  it('sin marcas o desparejadas: reparto por letras; extremos 0 y todas', () => {
    expect(sungWords(words, 0.5, null)).toBe(2);
    expect(sungWords(words, 0.5, [[0, 1]])).toBe(2); // Una marca para tres palabras → se ignora
    expect(sungWords(words, 0, null)).toBe(0);
    expect(sungWords(words, 1, null)).toBe(3);
  });
});
