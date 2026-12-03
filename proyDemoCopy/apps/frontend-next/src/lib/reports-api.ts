import { apiFetch } from "./api-client";
import { getCurrentAccessToken } from "./auth";
// [reports-api · 2026-11-19]: facade server-side hacia NestJS GET /reports/overview (panel de Reportes, diseño docs/02) | [Patrón]: Facade | [Principio]: SRP + DRY (apiFetch + cookie httpOnly)
// [Solo servidor]: lo usa la página RSC; el navegador nunca ve el JWT

// [DashboardOverview]: espejo de `reports/domain/dashboard-overview.ts` (NestJS) | `null` = sin dato de referencia
export interface DashboardOverview {
  kpis: {
    activeStudents: number;
    studentsGrowth: number | null;
    publishedCourses: number;
    newCoursesMonth: number;
    examsToday: number;
    examsDelta: number | null;
    examsPassRate: number | null;
    revenueMonth: { amount: number; currency: string } | null;
    revenueGrowth: number | null;
  };
  activity: { day: number; quizzes: number; practice: number; hours: number; certificates: number }[]; // [2026-11-23]: + horas de estudio y certificados por día
  levels: { level: string; students: number }[];
  // [2026-11-23 · Dashboard admin]: + estado, idioma principal y nivel MCER (último curso inscrito) · paginado con `usersTotal`
  latestUsers: { id: string; name: string; email: string; role: string; cohort: string | null; lastAccess: string; isActive: boolean; language: string | null; level: string | null }[];
  usersTotal: number;
  languages: string[]; // Grupos de idioma con cursos publicados (EN · FR…)
  highlights: { certificates: number; topCertLevel: string | null; latestCourse: { title: string; level: string; language: string } | null };
  pendingReview: { total: number; items: { id: string; title: string; author: string; level: string; createdAt: string }[] };
}

export const OVERVIEW_WINDOWS = [7, 30, 90] as const; // Ventanas de la gráfica (lista blanca, igual que NestJS)

// [2026-11-23]: `users` opcional → página y tamaño de «Últimos usuarios registrados y activos» (NestJS valida la lista blanca)
export async function getDashboardOverview(days: number, users?: { page: number; size: number }): Promise<DashboardOverview> {
  const qs = new URLSearchParams({ days: String(days), ...(users ? { upage: String(users.page), ulimit: String(users.size) } : {}) }); // `URLSearchParams` (Web API): query codificada
  return apiFetch<DashboardOverview>(`/reports/overview?${qs}`, { bearer: (await getCurrentAccessToken()) ?? undefined, cache: "no-store" });
}
