import { growth, toLevels, toWeekdays } from './dashboard-overview';
// [Test · 2026-11-19]: reglas puras del panel de Reportes | Jest

describe('dashboard-overview', () => {
  it('growth: un decimal y null sin base', () => {
    expect(growth(342, 300)).toBe(14);
    expect(growth(5, 0)).toBeNull();
  });

  it('toWeekdays: siempre lunes→domingo con ceros', () => {
    // [2026-11-23]: + horas (texto de PostgreSQL → 1 decimal) y certificados
    const w = toWeekdays([
      { day: 4, quizzes: 3, practice: 2, hours: '1.26', certificates: '2' },
    ]);
    expect(w).toHaveLength(7);
    expect(w[3]).toEqual({
      day: 4,
      quizzes: 3,
      practice: 2,
      hours: 1.3,
      certificates: 2,
    });
    expect(w[0]).toEqual({
      day: 1,
      quizzes: 0,
      practice: 0,
      hours: 0,
      certificates: 0,
    });
  });

  it('toLevels: los 6 niveles MCER en orden', () => {
    expect(
      toLevels([{ level: 'B1', students: 7 }]).map(
        (l) => `${l.level}:${l.students}`,
      ),
    ).toEqual(['A1:0', 'A2:0', 'B1:7', 'B2:0', 'C1:0', 'C2:0']);
  });
});
