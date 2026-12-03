// [Spec level-sitting · 2026-11-26 · RF-154/155/159/161]: reglas puras de la convocatoria de nivel (sin BD)
import { canStart, gradeClosed, isLate, sittingOutcome } from './level-sitting';
import type { Anchors } from './ead-scale';

const A: Anchors = { A1: 100, A2: 120, B1: 140, B2: 160, C1: 180, C2: 200 };

describe('level-sitting', () => {
  it('corrige por clave (las que faltan cuentan como fallo)', () => {
    const qs = [0, 1, 2, 0].map((answer) => ({ prompt: 'q', options: ['a', 'b', 'c'], answer }));
    expect(gradeClosed(qs, [0, 1, 0, null])).toBe(50);
    expect(gradeClosed([], [])).toBe(0);
  });

  it('rechaza la entrega fuera de tiempo pasado el margen', () => {
    const s = { taskId: 't', startedAt: '2026-11-26T10:00:00Z' };
    expect(isLate(s, 20, new Date('2026-11-26T10:20:20Z'))).toBe(false);
    expect(isLate(s, 20, new Date('2026-11-26T10:21:00Z'))).toBe(true);
  });

  it('máximo 3 convocatorias cada 30 días', () => {
    const now = new Date('2026-11-26T00:00:00Z');
    const d = (s: string) => new Date(s);
    expect(canStart([d('2026-11-01'), d('2026-11-10')], now).ok).toBe(true);
    const r = canStart([d('2026-11-01'), d('2026-11-10'), d('2026-11-20')], now);
    expect(r.ok).toBe(false);
    expect(r.next?.toISOString().slice(0, 10)).toBe('2026-12-01');
    expect(canStart([d('2026-10-01'), d('2026-11-10'), d('2026-11-20')], now).ok).toBe(true);
  });

  it('nivel = destreza más baja; una provisional nunca certifica', () => {
    const v = (skill: 'reading' | 'listening' | 'writing' | 'speaking', ead: number, status: 'validated' | 'provisional' = 'validated') => ({ skill, ead, status });
    const ok = sittingOutcome([v('reading', 196), v('writing', 191), v('listening', 188), v('speaking', 198)], 'C1', A);
    expect(ok).toMatchObject({ status: 'certified', certified: 'C1', globalEad: 193.25, weakest: 'listening' });
    const low = sittingOutcome([v('reading', 196), v('writing', 191), v('listening', 158), v('speaking', 198)], 'C1', A);
    expect(low).toMatchObject({ status: 'not_certified', certified: 'B1', weakest: 'listening' });
    expect(sittingOutcome([v('reading', 196), v('writing', 191, 'provisional'), v('listening', 188), v('speaking', 198)], 'C1', A).status).toBe('pending_review');
    expect(sittingOutcome([v('reading', 196)], 'C1', A).status).toBe('in_progress');
  });
});
