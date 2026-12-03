"use client"; // [Next.js]: Client Component → pestañas con estado (`useState`) y Recharts necesita el DOM para medir el SVG
import { useId, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BadgeCheck, Library } from "lucide-react";
import { languageLabel } from "@/lib/languages";
import { cn } from "@/lib/utils";
import type { DashboardOverview } from "@/lib/reports-api";
// [CampusActivity · 2026-11-23 · diseño docs/interfaces/2_dashboard.html «Actividad del Campus»]: curva semanal con pestañas Horas de estudio · Exámenes · Certificaciones,
// picos marcados, eje de días con los picos resaltados, «Idiomas monitoreados» y dos destacados — TODO desde NestJS /reports/overview (nada quemado)
// [Patrón]: Presentational + Strategy (la pestaña elige la métrica) | [Principio]: SRP + DRY (mismo read model que Reportes) | [Paradigma]: Declarativo
// [A11y]: pestañas con role="tab"/aria-selected; el valor del pico va en texto (no solo en la curva)

type Metric = "hours" | "quizzes" | "certificates";
// [METRICS]: pestaña → etiqueta y unidad | `as const` (TS): tupla de solo lectura | [Patrón]: Lookup table
const METRICS = [
  { key: "hours", label: "Horas de estudio", unit: "h" },
  { key: "quizzes", label: "Exámenes", unit: "exámenes" },
  { key: "certificates", label: "Certificaciones", unit: "certificados" },
] as const;
const DAY_FULL = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const nf = new Intl.NumberFormat("es"); // `Intl.NumberFormat` (ECMA-402): miles y decimales en español

// [isoWeek]: número de semana ISO-8601 (el jueves decide el año) | `Date.UTC` evita saltos por horario de verano | Función pura
function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
}

export function CampusActivity({ activity, languages, highlights }: Pick<DashboardOverview, "activity" | "languages" | "highlights">) {
  const [metric, setMetric] = useState<Metric>("hours");
  const gradId = useId(); // `useId` (React 18): id único del degradado SVG (dos gráficas en la página no chocan)
  const m = METRICS.find((x) => x.key === metric)!;
  const rows = activity.map((a) => ({ name: DAY_FULL[a.day - 1]!.slice(0, 3), value: a[metric] }));
  // [Picos]: los 2 días con más valor (> 0) → punto marcado + día resaltado en el eje (como el diseño) | `toSorted` no: `slice().sort` para compatibilidad ES2019
  const peaks = rows.map((r, i) => ({ i, v: r.value })).filter((p) => p.v > 0).sort((a, b) => b.v - a.v).slice(0, 2).map((p) => p.i);
  const total = rows.reduce((s, r) => s + r.value, 0);

  return (
    <section aria-labelledby="campus-title" className="surface flex min-w-0 flex-col gap-4 p-5 lg:col-span-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="campus-title" className="title-section">Actividad del Campus</h2>
            <span className="badge bg-primary/10 text-primary">Semana {isoWeek(new Date())}</span>
          </div>
          <p className="text-sm text-muted-foreground">Intensidad horaria y participación en evaluaciones durante la semana en curso</p>
        </div>
        {/* [Pestañas]: mismo estilo segmentado que el resto del portal (bg-muted + tarjeta activa) */}
        <div role="tablist" aria-label="Métrica de actividad" className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
          {METRICS.map((x) => (
            <button
              key={x.key}
              type="button"
              role="tab"
              aria-selected={x.key === metric}
              onClick={() => setMetric(x.key)}
              className={cn("rounded-md px-3 py-1 text-xs font-semibold", x.key === metric ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {total === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Sin {m.label.toLowerCase()} registradas esta semana.</p>
      ) : (
        <>
          {/* [Picos en texto]: «Miércoles: 820 h · Sábado (pico): 940 h» */}
          <p className="text-xs font-semibold text-muted-foreground">
            {peaks
              .slice()
              .sort((a, b) => a - b)
              .map((i) => `${DAY_FULL[i]}${i === peaks[0] ? " (pico)" : ""}: ${nf.format(rows[i]!.value)} ${m.unit}`)
              .join(" · ")}
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  {/* Degradado del área con el token de marca (`var(--primary)`) → respeta los temas */}
                  <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" opacity={0.4} vertical={false} />
                <XAxis dataKey="name" hide />
                <YAxis allowDecimals={metric === "hours"} tick={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ fontSize: 12 }} formatter={(v) => [`${nf.format(Number(v))} ${m.unit}`, m.label]} />
                <Area type="monotone" dataKey="value" stroke="var(--primary)" strokeWidth={3} fill={`url(#${gradId})`} />
                {peaks.map((i) => (
                  <ReferenceDot key={i} x={rows[i]!.name} y={rows[i]!.value} r={5} fill="var(--card)" stroke="var(--primary)" strokeWidth={3} />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
      {/* [Eje de días]: picos resaltados (texto + fondo, no solo color) */}
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
        {DAY_FULL.map((d, i) => (
          <span key={d} className={cn("truncate rounded-md px-1 py-0.5", peaks.includes(i) && "bg-primary/10 font-bold text-primary")}>
            <span className="sm:hidden">{d.slice(0, 3)}</span>
            <span className="hidden sm:inline">{d}</span>
          </span>
        ))}
      </div>

      {/* [Idiomas monitoreados]: grupos con cursos publicados en BD */}
      {languages.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="text-xs font-semibold text-muted-foreground">Idiomas monitoreados:</span>
          {languages.map((g) => (
            <span key={g} className="badge">
              <b>{g}</b> {languageLabel(g.toLowerCase())}
            </span>
          ))}
        </div>
      )}

      {/* [Destacados]: certificados de la semana + último curso publicado */}
      <ul className="grid gap-3 sm:grid-cols-2">
        <li className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><BadgeCheck aria-hidden className="size-5" /></span>
          <span className="min-w-0">
            <b className="block truncate text-sm">{nf.format(highlights.certificates)} {highlights.certificates === 1 ? "certificado emitido" : "certificados emitidos"}</b>
            <span className="text-xs text-muted-foreground">{highlights.topCertLevel ? `Nivel más certificado: ${highlights.topCertLevel}` : "En los últimos 7 días"}</span>
          </span>
        </li>
        {highlights.latestCourse && (
          <li className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Library aria-hidden className="size-5" /></span>
            <span className="min-w-0">
              <b className="block truncate text-sm">Nuevo curso publicado: {highlights.latestCourse.title}</b>
              <span className="text-xs text-muted-foreground">{languageLabel(highlights.latestCourse.language.toLowerCase())} · {highlights.latestCourse.level}</span>
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}
