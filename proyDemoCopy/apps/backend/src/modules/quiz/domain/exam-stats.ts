// [Estadísticas de exámenes · 2026-11-19]: tarjetas de Gestión → Exámenes (convocatorias abiertas, calificados hoy, aprobación global, pendientes orales)
// [Patrón]: Domain Service puro (sin BD; el repositorio solo entrega conteos) | [Principio]: SRP + testeable sin infraestructura | [Paradigma]: Funcional

import { Category } from './value-objects/category.vo';

// [ORAL_CATEGORIES]: habilidades que se evalúan de forma oral/auditiva → «orales»; el resto cuentan como «escritas» | `ReadonlyArray` (TS)
export const ORAL_CATEGORIES: ReadonlyArray<Category> = [Category.SPEAKING, Category.LISTENING, Category.PRONUNCIATION];

// [ExamStatsRaw]: conteos tal como salen de PostgreSQL (`COUNT(*) FILTER`) | `interface` (TS)
export interface ExamStatsRaw {
  open: number; // Quizzes publicados (convocatorias abiertas)
  openOral: number; // … de ellos, orales
  pendingOral: number; // Borradores orales (aún sin revisar/publicar)
  gradedToday: number; // Intentos terminados hoy
  gradedYesterday: number; // Intentos terminados ayer
  passedToday: number; // Intentos de examen aprobados hoy
  examsToday: number; // Intentos de examen (con `passed` calculado) terminados hoy
  passedTotal: number; // Aprobados históricos (sin anulados)
  examsTotal: number; // Intentos de examen históricos con resultado (sin anulados)
}

// [ExamStats]: lo que pinta la interfaz | `null` = sin datos (la UI muestra «—», no un 0 % engañoso)
export interface ExamStats {
  open: number;
  openOral: number;
  openWritten: number;
  gradedToday: number;
  deltaVsYesterday: number | null; // % de variación frente a ayer · null si ayer no hubo ninguno
  passRateToday: number | null;
  passRateGlobal: number | null;
  pendingOral: number;
}

// [pct]: porcentaje con un decimal · denominador 0 → null | `Math.round` (JS)
const pct = (part: number, whole: number): number | null => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : null);

// [toExamStats]: conteos crudos → métricas de la tarjeta | Función pura
export function toExamStats(r: ExamStatsRaw): ExamStats {
  return {
    open: r.open,
    openOral: r.openOral,
    openWritten: r.open - r.openOral,
    gradedToday: r.gradedToday,
    deltaVsYesterday: r.gradedYesterday > 0 ? pct(r.gradedToday - r.gradedYesterday, r.gradedYesterday) : null,
    passRateToday: pct(r.passedToday, r.examsToday),
    passRateGlobal: pct(r.passedTotal, r.examsTotal),
    pendingOral: r.pendingOral,
  };
}
