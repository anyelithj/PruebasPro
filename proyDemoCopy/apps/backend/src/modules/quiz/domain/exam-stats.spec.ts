import { toExamStats } from './exam-stats';
// [Test · 2026-11-19]: métricas de las tarjetas de Gestión → Exámenes | Jest

describe('toExamStats', () => {
  const base = { open: 18, openOral: 6, pendingOral: 9, gradedToday: 342, gradedYesterday: 300, passedToday: 316, examsToday: 342, passedTotal: 886, examsTotal: 1000 };

  it('reparte orales/escritas y calcula porcentajes con un decimal', () => {
    expect(toExamStats(base)).toEqual({ open: 18, openOral: 6, openWritten: 12, gradedToday: 342, deltaVsYesterday: 14, passRateToday: 92.4, passRateGlobal: 88.6, pendingOral: 9 });
  });

  it('sin datos de referencia devuelve null (no 0 % engañoso)', () => {
    const s = toExamStats({ ...base, gradedYesterday: 0, examsToday: 0, examsTotal: 0 });
    expect([s.deltaVsYesterday, s.passRateToday, s.passRateGlobal]).toEqual([null, null, null]);
  });
});
