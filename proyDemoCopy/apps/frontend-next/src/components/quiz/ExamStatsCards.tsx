import { AudioLines, BarChart3, CalendarCheck, ClipboardCheck, FilePenLine, MessageSquareText, PenLine, TrendingDown, TrendingUp } from "lucide-react"; // Iconos SVG (mismo set que el menú)
import { Meter, StatCard, StatGrid } from "@/components/portal/StatCard"; // [Reutilizar]: tarjeta KPI del portal con pie opcional
import { getExamStats } from "@/lib/quiz-api";
import type { ExamStats } from "@/types/quiz";
// [ExamStatsCards · 2026-11-19]: fila de 4 tarjetas de Gestión → Exámenes (diseño docs/03): convocatorias abiertas · calificados hoy · aprobación global · pendientes de revisión oral
// [Datos]: todo sale de NestJS (GET /quiz/exams/stats → COUNT FILTER sobre quizzes y quiz_sessions); nada quemado
// [Patrón]: Container (RSC async) + Presentational (StatCard) | [Principio]: SRP + DRY | [Paradigma]: Declarativo | [A11y]: <section> con nombre, cifras en texto (no solo color)

// [fmt]: número con separador de miles del español | `Intl.NumberFormat` (ECMA-402)
const nf = new Intl.NumberFormat("es");
// [pct]: «88,6 %» o «—» si no hay datos (evita un 0 % falso) | Función pura
const pct = (v: number | null) => (v === null ? "—" : `${nf.format(v)} %`);

export async function ExamStatsCards() {
  // `try/catch`: si NestJS no responde, la tabla de exámenes sigue funcionando (fail-soft) → la fila no se pinta
  let s: ExamStats;
  try {
    s = await getExamStats();
  } catch {
    return null;
  }
  const up = (s.deltaVsYesterday ?? 0) >= 0;
  const Trend = up ? TrendingUp : TrendingDown;
  return (
    // `grid auto-fill` (Tailwind): 4 columnas en escritorio, bajan solas en móvil
    <StatGrid label="Resumen de exámenes">
      <StatCard
        tone="brand" // [2026-11-22]: mismos tonos que Usuarios (diseño 16.1)
        label="Convocatorias abiertas"
        icon={CalendarCheck}
        value={nf.format(s.open)}
        valueSuffix="activas"
        footer={
          <>
            <span className="inline-flex items-center gap-1.5"><AudioLines aria-hidden className="size-4 text-primary" />{nf.format(s.openOral)} orales</span>
            <span className="inline-flex items-center gap-1.5"><PenLine aria-hidden className="size-4 text-primary" />{nf.format(s.openWritten)} escritas</span>
          </>
        }
      />
      <StatCard
        tone="info" // [2026-11-22]: mismos tonos que Usuarios (diseño 16.1)
        label="Exámenes calificados hoy"
        icon={ClipboardCheck}
        value={nf.format(s.gradedToday)}
        valueSuffix="pruebas"
        footer={
          <>
            {/* Sin datos de ayer → no se inventa una variación */}
            {s.deltaVsYesterday !== null && (
              <span className={`inline-flex items-center gap-1 font-semibold ${up ? "text-tone-brand" : "text-tone-danger"}`}>
                <Trend aria-hidden className="size-4" />
                {up ? "+" : ""}{nf.format(s.deltaVsYesterday)} % vs ayer
              </span>
            )}
            <span className="badge">{pct(s.passRateToday)} aptos</span>
          </>
        }
      />
      <StatCard
        tone="success" // [2026-11-22]: mismos tonos que Usuarios (diseño 16.1)
        label="Tasa de aprobación global"
        icon={BarChart3}
        value={pct(s.passRateGlobal)}
        footer={
          <>
            <span>Promedio histórico institucional</span>
            {s.passRateGlobal !== null && <Meter label="Tasa de aprobación global" value={s.passRateGlobal} />}
          </>
        }
      />
      <StatCard
        tone="warning" // [2026-11-22]: mismos tonos que Usuarios (diseño 16.1)
        label="Pendientes de revisión oral"
        icon={MessageSquareText}
        value={nf.format(s.pendingOral)}
        valueSuffix="borradores"
        footer={
          <>
            <span className="inline-flex items-center gap-1.5"><FilePenLine aria-hidden className="size-4 text-primary" />Requieren revisión docente</span>
            {s.pendingOral > 0 && <span className="badge">Prioritario</span>}
          </>
        }
      />
    </StatGrid>
  );
}
