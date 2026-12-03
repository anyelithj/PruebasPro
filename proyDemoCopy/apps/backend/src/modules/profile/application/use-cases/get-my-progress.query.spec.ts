import type { DataSource } from 'typeorm';
import { GetMyProgressQuery } from './get-my-progress.query';
// [GetMyProgressQuery · 2026-11-26]: agregados → indicadores; sin datos no se inventa nada (null / ceros) | Fake DataSource (sin BD)

const fake = (rows: unknown[][]): DataSource => {
  let i = 0;
  return { query: jest.fn(async () => rows[i++] ?? []) } as unknown as DataSource;
};

describe('GetMyProgressQuery', () => {
  it('calcula la diferencia con la media, el léxico y la matriz A1–C2', async () => {
    const q = new GetMyProgressQuery(
      fake([
        [{ mine: '0.9', platform: '0.75' }],
        [{ wpm: '96.4', pauses: '3.26', n: '5' }],
        [{ consolidated: '42', studying: '60' }],
        [{ skill: 'reading', ead: 196, percent: 92.5, band: 'C2', grade: 'A', level: 'C1', status: 'validated' }],
        [{ level: 'A1', courses: '2', hours: '60', hours_done: '60', progress: '100', completed: '2' }],
        [{ certified_level: 'A1' }],
        [{ code: 'streak_30', title: 'Racha de 30 días', unlocked_at: '2026-11-20T10:00:00Z', total: '14' }],
      ]),
    );
    const p = await q.execute('u1');
    expect(p.assimilation).toEqual({ mine: 0.9, platform: 0.75, deltaPct: 20 });
    expect(p.speech).toEqual({ wordsPerMinute: 96, pausesPerAttempt: 3.3, attempts: 5 });
    expect(p.lexical).toEqual({ consolidated: 42, studying: 60 });
    expect(p.levels).toHaveLength(6);
    expect(p.levels[0]).toMatchObject({ level: 'A1', hoursDone: 60, progress: 100, certified: true });
    expect(p.levels[5]).toMatchObject({ level: 'C2', courses: 0 });
    expect(p.badges.total).toBe(14);
  });

  it('sin historial → null y ceros', async () => {
    const p = await new GetMyProgressQuery(fake([[{ mine: null, platform: null }], [{ n: '0' }], [{}], [], [], [], []])).execute('u1');
    expect(p.assimilation).toBeNull();
    expect(p.speech).toBeNull();
    expect(p.badges).toEqual({ total: 0, recent: [] });
  });
});
