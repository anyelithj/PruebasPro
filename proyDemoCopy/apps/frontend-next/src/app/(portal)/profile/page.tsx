import { Suspense } from "react";
import { getMyHistory, getMySessionsHistory } from "@/lib/quiz-api";
import { getMyProgress, type MyProgress } from "@/lib/profile-api"; // [2026-11-26 · diseño 36]: indicadores de la BD
import { ProgressClient } from "./ProgressClient";
import { AnalyticsFilters } from "@/components/portal/AnalyticsFilters";
import { parsePeriod, monthsToSince } from "@/lib/period";
import type { MyHistoryItem, ScoreEntry } from "@/types/quiz";
// [Página Progreso /profile]: stats + historial + tendencia | [Patrón]: Container (RSC) + Presentational (Client) | [Principio]: SRP | [Paradigma]: RSC + Server Fetch

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Progreso",
  description: "Historial de quizzes, precisión promedio y análisis de tendencias.",
};

// [Skeleton Suspense]: visible mientras llega el historial | [Patrón]: Suspense Boundary
function ProgressSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-48 rounded bg-muted animate-pulse" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />
        ))}
      </div>
      <div className="h-64 rounded-xl bg-muted animate-pulse" />
    </div>
  );
}

async function ProgressData({ months }: { months?: number }) {
  // [Server fetch]: corre en el server, manda cookies httpOnly al backend | [Principio]: SSOT
  let history: ScoreEntry[] = [];
  let sessions: MyHistoryItem[] = [];
  let error: string | null = null;
  let progress: MyProgress | null = null;
  try {
    // [Paralelo]: historial propio (filtrado por periodo en backend) + sesiones. El leaderboard se excluye: info de otros estudiantes, exclusiva del docente | [Patrón]: Promise.all | [Principio]: Least Privilege
    const [h, ss, pr] = await Promise.all([
      getMyHistory(50, months),
      getMySessionsHistory(50).catch(() => []),
      getMyProgress().catch(() => null), // [2026-11-26]: fail-soft → sin indicadores nuevos, el resto de la página sigue
    ]);
    progress = pr;
    history = h;
    // [Filtro de periodo en cliente]: las sesiones traen startedAt; recortamos a la ventana | [Patrón]: Time Window
    const since = monthsToSince(months);
    sessions = since
      ? ss.filter((s) => new Date(s.startedAt) >= since)
      : ss;
  } catch (err) {
    error = err instanceof Error ? err.message : "No se pudo cargar el historial";
  }

  return (
    <ProgressClient
      history={history}
      sessions={sessions}
      progress={progress}
      error={error}
    />
  );
}

export default async function ProfilePage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await props.searchParams;
  const months = parsePeriod(sp.period);
  return (
    <div className="w-full space-y-5 py-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        {/* [Cabecera · diseño 36]: antetítulo + título + descripción; a la derecha los filtros de periodo (sin cambios) */}
        <div>
          <p className="title-overline text-primary">Métricas y desempeño · Seguimiento académico MCER</p>
          <h1 className="title-page">Mi progreso y rendimiento académico</h1>
          <p className="text-muted-foreground mt-1">
            Evolución de tus exámenes, precisión por destreza y por nivel MCER (A1 a C2), historial y temas a reforzar.
          </p>
        </div>
        <AnalyticsFilters />
      </header>
      <Suspense fallback={<ProgressSkeleton />}>
        <ProgressData months={months} />
      </Suspense>
    </div>
  );
}
