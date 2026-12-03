// [Panel de Reportes · 2026-11-19]: forma del resumen institucional (diseño docs/02) + reglas puras de cálculo
// [Patrón]: Read Model (CQRS ligero) + funciones puras | [Principio]: SRP (la consulta cuenta, el dominio calcula) | [Paradigma]: Funcional

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const; // Orden MCER

// [DashboardOverview]: lo que pinta la pantalla · `null` = sin dato de referencia (la UI muestra «—»)
export interface DashboardOverview {
  kpis: {
    activeStudents: number;
    studentsGrowth: number | null; // % frente a los que había al empezar el mes
    publishedCourses: number;
    newCoursesMonth: number;
    examsToday: number;
    examsDelta: number | null; // % frente a ayer
    examsPassRate: number | null; // % de aprobados hoy
    revenueMonth: { amount: number; currency: string } | null; // Importe en unidades (no céntimos) de la moneda principal
    revenueGrowth: number | null; // % frente al mes anterior
  };
  // [2026-11-23 · Dashboard admin «Actividad del Campus» (diseño 2_dashboard)]: + horas de estudio (duración de sesiones) y certificados emitidos por día
  activity: {
    day: number;
    quizzes: number;
    practice: number;
    hours: number;
    certificates: number;
  }[]; // day: 1 = lunes … 7 = domingo (ISO)
  levels: { level: string; students: number }[]; // Alumnos distintos inscritos por nivel MCER del curso
  // [2026-11-23]: + estado, idioma principal (grupo del último curso inscrito) y nivel MCER (nivel de ese curso) · paginado con `usersTotal`
  latestUsers: {
    id: string;
    name: string;
    email: string;
    role: string;
    cohort: string | null;
    lastAccess: string;
    isActive: boolean;
    language: string | null;
    level: string | null;
  }[];
  usersTotal: number; // Total de cuentas (para «Mostrando N de M usuarios»)
  languages: string[]; // Idiomas con cursos publicados («Idiomas monitoreados»), códigos EN · FR…
  highlights: {
    certificates: number;
    topCertLevel: string | null;
    latestCourse: { title: string; level: string; language: string } | null;
  };
  pendingReview: {
    total: number;
    items: {
      id: string;
      title: string;
      author: string;
      level: string;
      createdAt: string;
    }[];
  };
}

// [growth]: variación porcentual con un decimal · base 0 → null (no se inventa un +100 %) | Función pura
export const growth = (current: number, previous: number): number | null =>
  previous > 0
    ? Math.round(((current - previous) / previous) * 1000) / 10
    : null;

// [toWeekdays]: filas por día ISO (1–7) que trae PostgreSQL → siempre 7 entradas, rellenando con 0 | Función pura
// `Number(... ?? 0)`: COUNT/SUM llegan como texto o faltan → número; horas con 1 decimal (`Math.round`)
export function toWeekdays(
  rows: ReadonlyArray<{
    day: number;
    quizzes: number;
    practice: number;
    hours?: number | string;
    certificates?: number | string;
  }>,
): DashboardOverview['activity'] {
  const byDay = new Map(rows.map((r) => [Number(r.day), r]));
  return [1, 2, 3, 4, 5, 6, 7].map((day) => {
    const r = byDay.get(day);
    return {
      day,
      quizzes: Number(r?.quizzes ?? 0),
      practice: Number(r?.practice ?? 0),
      hours: Math.round(Number(r?.hours ?? 0) * 10) / 10,
      certificates: Number(r?.certificates ?? 0),
    };
  });
}

// [toLevels]: rellena los 6 niveles MCER en orden (los que no tienen alumnos salen con 0) | Función pura
export function toLevels(
  rows: ReadonlyArray<{ level: string; students: number }>,
): DashboardOverview['levels'] {
  const byLevel = new Map(rows.map((r) => [r.level, Number(r.students)]));
  return CEFR_LEVELS.map((level) => ({
    level,
    students: byLevel.get(level) ?? 0,
  }));
}
