import type { Metadata } from "next";
import { getLeaderboard } from "@/lib/quiz-api";
import { listJobs } from "@/lib/jobs-api"; // [2026-11-19]: panel de tareas automáticas (CRON) del diseño 02
import { getDashboardOverview, OVERVIEW_WINDOWS } from "@/lib/reports-api"; // [2026-11-19]: KPIs, actividad, MCER, usuarios y pendientes desde NestJS
import { ReportsClient } from "./ReportsClient";
import { AnalyticsFilters } from "@/components/portal/AnalyticsFilters";
import { parsePeriod } from "@/lib/period";
import { AngularElements } from "@/components/shared/AngularElements"; // [Sprint 6.4]: <aula-exportar> del remoto Angular
// [Página Admin Reportes]: panel institucional (diseño docs/02_dashboard) — todo renderizado desde la BD | [Patrón]: Container (RSC) + Presentational (Client) + Aggregator | [Principio]: SRP
// [2026-11-19]: el contenido cambia al diseño 02 (KPIs, actividad semanal, distribución MCER, últimos usuarios, pendientes, top 5 y CRON); el navbar y el menú lateral no se tocan

export const metadata: Metadata = {
  title: "Reportes",
  description: "Reportes agregados del sistema (ADMIN).",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminReportsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await props.searchParams;
  const months = parsePeriod(sp.period);
  // [Ventana de actividad]: ?days=7|30|90 (lista blanca) · cualquier otro valor → 7
  const days = OVERVIEW_WINDOWS.find((w) => String(w) === sp.days) ?? 7;

  // [Server-side fetch paralelo]: `Promise.allSettled` (ES2020) → si una fuente falla, las demás se pintan igual | [Patrón]: Aggregator
  const [overviewRes, leaderboardRes, jobsRes] = await Promise.allSettled([
    getDashboardOverview(days),
    getLeaderboard(5, { months }),
    listJobs(),
  ]);

  const errors: string[] = [];
  const why = (r: PromiseRejectedResult) => (r.reason instanceof Error ? r.reason.message : "error");
  if (overviewRes.status === "rejected") errors.push(`Resumen: ${why(overviewRes)}`);
  if (leaderboardRes.status === "rejected") errors.push(`Ranking: ${why(leaderboardRes)}`);
  if (jobsRes.status === "rejected") errors.push(`Tareas automáticas: ${why(jobsRes)}`);

  return (
    <div className="w-full space-y-5 py-4">
      <header>
        <h1 className="title-page">Reportes</h1>
        <p className="mt-1 text-muted-foreground">
          Métricas institucionales en tiempo real, rendimiento curricular MCER y operaciones pedagógicas activas.
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        {/* [2026-10-19]: periodo + Filtrar y formato + Exportar en UNA barra alineada al centro (todos los controles miden 40 px) */}
        <div className="flex flex-wrap items-center gap-3">
          <AnalyticsFilters />
          {/* [Angular Element]: exporta a PDF, Excel o Word el mismo periodo filtrado; el aviso «listo» llega a la campana por SSE */}
          <aula-exportar period-months={months ?? 0} />
        </div>
        <AngularElements />
      </div>

      {errors.length > 0 && (
        <div role="alert" className="rounded-lg border border-tone-warning-line bg-tone-warning-soft px-4 py-3 text-sm">
          <p className="mb-1 font-semibold">Algunos reportes no se cargaron:</p>
          <ul className="list-inside list-disc">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <ReportsClient
        overview={overviewRes.status === "fulfilled" ? overviewRes.value : null}
        leaderboard={leaderboardRes.status === "fulfilled" ? leaderboardRes.value.entries : []}
        jobs={jobsRes.status === "fulfilled" ? jobsRes.value.recent : []}
        days={days}
        period={typeof sp.period === "string" ? sp.period : undefined}
      />
    </div>
  );
}
