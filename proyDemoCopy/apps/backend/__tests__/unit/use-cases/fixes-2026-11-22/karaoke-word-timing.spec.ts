import { SyncSongLinesUseCase } from '../../../../src/modules/music/application/use-cases/sync-song-lines.use-case';
// [Spec Karaoke palabra a palabra · 2026-11-22]: «Proponer tiempos» guarda las marcas por palabra (fracciones de la línea) y cambiar el texto las borra
// [Patrón]: Test Doubles (acceso, repositorio, audio y Alignment en memoria) | Jest

const line = (id: string, position: number, text: string) => ({ id, position, text, startS: null, endS: null, wordTiming: null as [number, number][] | null, reviewed: false });

function build(words: [number, number][] | null) {
  const rows = [line('l1', 0, 'Hello my friend'), line('l2', 1, 'Bye')];
  const saved: unknown[] = [];
  const uc = new SyncSongLinesUseCase(
    { editable: () => Promise.resolve({ language: 'en' }) } as never,
    {
      find: () => Promise.resolve(rows),
      findBy: () => Promise.resolve(rows),
      save: (x: unknown) => Promise.resolve((saved.push(x), x)),
    } as never,
    { buffer: () => Promise.resolve({ audio: Buffer.from('a'), mime: 'audio/mpeg' }) } as never,
    {
      align: () =>
        Promise.resolve({
          lines: [
            { index: 0, start: 1, end: 3, confidence: 1, words },
            { index: 1, start: 3, end: 4, confidence: 0, words: null },
          ],
        }),
    } as never,
  );
  return { uc, rows, saved };
}

describe('Karaoke: marcas por palabra', () => {
  it('propose guarda word_timing de las líneas que lo traen (sin tocar sus tiempos)', async () => {
    const { uc, rows, saved } = build([[0, 0.3], [0.3, 0.5], [0.5, 1]]);
    const res = await uc.propose({ id: 'u', role: 'ADMIN' } as never, 's1', 't');
    expect(rows[0].wordTiming).toEqual([[0, 0.3], [0.3, 0.5], [0.5, 1]]);
    expect(rows[0].startS).toBeNull(); // Los tiempos de línea siguen siendo solo una propuesta
    expect(rows[1].wordTiming).toBeNull();
    expect(saved).toHaveLength(1);
    expect(res.proposed).toBe(true);
  });

  it('cambiar el texto de la línea borra sus marcas por palabra', async () => {
    const { uc, rows } = build(null);
    rows[0].wordTiming = [[0, 1]];
    await uc.execute({ id: 'u', role: 'ADMIN' } as never, 's1', [{ id: 'l1', text: 'Hello friend' }]);
    expect(rows[0].wordTiming).toBeNull();
  });
});
