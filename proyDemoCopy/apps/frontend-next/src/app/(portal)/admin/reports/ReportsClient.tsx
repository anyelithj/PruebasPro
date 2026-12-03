"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, BadgeCheck, CheckCircle2, ClipboardCheck, GraduationCap, Library, Medal, RefreshCw, ScrollText, Terminal, Users, Wallet } from "lucide-react";
import { StatCard } from "@/components/portal/StatCard"; // [Reutilizar]: misma tarjeta KPI que Gestión → Exámenes
import { cefrColor } from "@aula/ui-tokens/cefr-colors"; // [SSOT]: color MCER (insignias y certificados) para la distribución curricular
import type { DashboardOverview } from "@/lib/reports-api";
import type { JobView } from "@/lib/jobs-api";
import type { LeaderboardEntry } from "@/types/quiz";
import { cn } from "@/lib/utils";
// [ReportsClient · 2026-11-19]: panel institucional del diseño docs/02 — KPIs, actividad semanal, distribución MCER, últimos usuarios, contenido pendiente, top 5 y CRON
// [Datos]: todo llega del servidor (NestJS /reports/overview, /score/leaderboard, /admin/jobs); aquí solo se pinta | [Patrón]: Presentational + Composite | [Principio]: SRP + DRY | [Paradigma]: Declarativo
// `"use client"` (Next.js): Recharts necesita el DOM para medir el SVG

export interface ReportsClientProps {
  overview: DashboardOverview | null;
  leaderboard: LeaderboardEntry[];
  jobs: JobView[];
  days: number;
  period?: string;
}

const DAY_LABEL = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]; // Día ISO 1–7 → etiqueta
const DAY_FULL = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const ROLE_LABEL: Record<string, string> = { USER: "Estudiante", TEACHER: "Docente", ADMIN: "Admin" };
const ROLE_TONE: Record<string, string> = { USER: "bg-tone-brand-soft text-tone-brand", TEACHER: "bg-tone-info-soft text-tone-info", ADMIN: "bg-tone-warning-soft text-tone-warning" };
const MEDALS = ["🥇", "🥈", "🥉"];

// `Intl.NumberFormat` / `Intl.RelativeTimeFormat` (ECMA-402): cifras y «hace 12 min» en español sin librerías
const nf = new Intl.NumberFormat("es");
const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
// [ago]: fecha ISO → «hace 2 h» | Función pura
function ago(iso: string): string {
  const mins = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (Math.abs(mins) < 60) return rtf.format(mins, "minute");
  if (Math.abs(mins) < 1440) return rtf.format(Math.round(mins / 60), "hour");
  return rtf.format(Math.round(mins / 1440), "day");
}
// [signed]: «+12,4 %» · null → undefined (la tarjeta no pinta delta) | Función pura
const signed = (v: number | null) => (v === null ? undefined : `${v >= 0 ? "+" : ""}${nf.format(v)} %`);
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

export function ReportsClient({ overview, leaderboard, jobs, days, period }: ReportsClientProps) {
  // [Actividad]: barras por día + media móvil de 3 días (total) | `useMemo` (React): solo se recalcula si cambian los datos
  const activity = useMemo(() => {
    const rows = (overview?.activity ?? []).map((a) => ({ name: DAY_LABEL[a.day - 1], quizzes: a.quizzes, practice: a.practice, total: a.quizzes + a.practice }));
    return rows.map((r, i) => {
      const win = rows.slice(Math.max(0, i - 1), i + 2);
      return { ...r, avg: Math.round((win.reduce((s, w) => s + w.total, 0) / win.length) * 10) / 10 };
    });
  }, [overview]);
  const total = activity.reduce((s, a) => s + a.total, 0);
  const peakIdx = activity.reduce((best, a, i) => (a.total > (activity[best]?.total ?? -1) ? i : best), 0);

  const levels = overview?.levels ?? [];
  const students = levels.reduce((s, l) => s + l.students, 0);
  const k = overview?.kpis;
  // [Enlaces de ventana]: conservan el periodo del filtro | `URLSearchParams` (Web API)
  const windowHref = (d: number) => `?${new URLSearchParams({ ...(period ? { period } : {}), days: String(d) })}`;

  return (
    <div className="space-y-6">
      {/* [KPIs]: 4 tarjetas · `grid auto-fill` → bajan solas en móvil */}
      {k && (
        <section aria-label="Indicadores principales" className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4">
          <StatCard label="Estudiantes activos" icon={GraduationCap} value={nf.format(k.activeStudents)} delta={signed(k.studentsGrowth) && `${signed(k.studentsGrowth)} vs mes anterior`} deltaDir={(k.studentsGrowth ?? 0) >= 0 ? "up" : "down"} />
          <StatCard tone="info" label="Cursos publicados" icon={Library} value={nf.format(k.publishedCourses)} valueSuffix="programas" footer={<span>+{nf.format(k.newCoursesMonth)} nuevos este mes</span>} />
          <StatCard
            tone="success" // [2026-11-25]: tonos de Gestión (brand · info · success · warning)
            label="Exámenes hoy"
            icon={ClipboardCheck}
            value={nf.format(k.examsToday)}
            valueSuffix="eval."
            delta={signed(k.examsDelta) && `${signed(k.examsDelta)} vs ayer`}
            deltaDir={(k.examsDelta ?? 0) >= 0 ? "up" : "down"}
            footer={k.examsPassRate !== null ? <span>{nf.format(k.examsPassRate)} % de éxito</span> : undefined}
          />
          <StatCard
            tone="warning"
            label="Facturación mensual"
            icon={Wallet}
            value={k.revenueMonth ? new Intl.NumberFormat("es", { style: "currency", currency: k.revenueMonth.currency, maximumFractionDigits: 0 }).format(k.revenueMonth.amount) : "—"}
            delta={signed(k.revenueGrowth) && `${signed(k.revenueGrowth)} vs mes anterior`}
            deltaDir={(k.revenueGrowth ?? 0) >= 0 ? "up" : "down"}
            footer={!k.revenueMonth ? <span>Sin pagos cobrados este mes</span> : undefined}
          />
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* [Actividad semanal]: barras (exámenes · prácticas) + línea de media móvil */}
        <section aria-labelledby="act-title" className="surface min-w-0 p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="act-title" className="title-section">Actividad de aprendizaje y pruebas evaluadas</h2>
              <p className="text-sm text-muted-foreground">Intentos de examen y respuestas de práctica por día de la semana</p>
            </div>
            {/* [Ventanas]: enlaces reales (URL compartible) con aria-current */}
            <nav aria-label="Ventana de tiempo" className="flex gap-1 rounded-lg bg-muted p-1">
              {[7, 30, 90].map((d) => (
                <Link key={d} href={windowHref(d)} aria-current={d === days ? "page" : undefined} className={cn("rounded-md px-3 py-1 text-xs font-semibold", d === days ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                  {d} días
                </Link>
              ))}
            </nav>
          </div>
          {total === 0 ? (
            <p className="text-muted-foreground">Sin actividad en los últimos {days} días.</p>
          ) : (
            <>
              <p className="mb-2 text-xs font-semibold text-muted-foreground">
                Pico: <span className="text-foreground">{DAY_FULL[peakIdx]}</span> · {nf.format(activity[peakIdx]!.total)} actividades
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={activity} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip contentStyle={{ fontSize: 12 }} />
                    <Bar dataKey="quizzes" name="Exámenes" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="practice" name="Prácticas" fill="var(--primary)" fillOpacity={0.4} radius={[4, 4, 0, 0]} />
                    <Line dataKey="avg" name="Media móvil" type="monotone" stroke="var(--foreground)" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                Total: <b className="text-foreground">{nf.format(total)}</b> actividades en {days} días
              </p>
            </>
          )}
        </section>

        {/* [Distribución MCER]: dona + lista con % y alumnos (el dato va en texto, no solo en color) */}
        <section aria-labelledby="mcer-title" className="surface min-w-0 p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 id="mcer-title" className="title-section">Distribución curricular MCER</h2>
              <p className="text-sm text-muted-foreground">Alumnos inscritos por nivel del Marco Común Europeo</p>
            </div>
            <span className="badge">{nf.format(students)} alumnos</span>
          </div>
          {students === 0 ? (
            <p className="text-muted-foreground">Aún no hay inscripciones.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <div className="h-40 w-40 shrink-0" aria-hidden>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={levels} dataKey="students" nameKey="level" innerRadius={48} outerRadius={70} stroke="none">
                      {levels.map((l) => (
                        <Cell key={l.level} fill={cefrColor(l.level).color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="min-w-40 flex-1 space-y-1.5 text-sm">
                {levels.map((l) => (
                  <li key={l.level} className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: cefrColor(l.level).color }} aria-hidden />
                    <b className="w-7">{l.level}</b>
                    <span className="flex-1 tabular-nums">{nf.format(Math.round((l.students / students) * 100))} %</span>
                    <span className="tabular-nums text-muted-foreground">({nf.format(l.students)})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* [Últimos usuarios]: tabla semántica con <th scope> */}
        <section aria-labelledby="users-title" className="surface min-w-0 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="users-title" className="title-section inline-flex items-center gap-2"><Users aria-hidden className="size-5 text-primary" />Últimos usuarios activos</h2>
            <Link href="/admin/users" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">Ver todos en Gestión <ArrowRight aria-hidden className="size-4" /></Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2">Usuario</th>
                  <th scope="col" className="px-3 py-2">Rol</th>
                  <th scope="col" className="px-3 py-2">Cohorte / idioma</th>
                  <th scope="col" className="px-3 py-2">Último acceso</th>
                </tr>
              </thead>
              <tbody>
                {(overview?.latestUsers ?? []).map((u) => (
                  <tr key={u.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">
                      <Link href={`/admin/users/${u.id}`} className="flex min-w-0 items-center gap-2 hover:underline">
                        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">{initials(u.name)}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{u.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-2"><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", ROLE_TONE[u.role])}>{ROLE_LABEL[u.role] ?? u.role}</span></td>
                    <td className="px-3 py-2 text-xs">{u.cohort ?? "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground"><time dateTime={u.lastAccess}>{ago(u.lastAccess)}</time></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* [Top 5]: ranking real (score) con barra de precisión */}
        <section aria-labelledby="top-title" className="surface min-w-0 p-5">
          <h2 id="top-title" className="title-section mb-3 inline-flex items-center gap-2"><Medal aria-hidden className="size-5 text-primary" />Top 5 estudiantes más destacados</h2>
          {leaderboard.length === 0 ? (
            <p className="text-muted-foreground">Sin actividad aún.</p>
          ) : (
            <ol className="space-y-2">
              {leaderboard.slice(0, 5).map((e, i) => {
                const acc = Math.round(e.avgAccuracy * 1000) / 10;
                return (
                  <li key={e.userId} className="flex items-center gap-3 rounded-lg bg-muted/40 px-3 py-2">
                    <span aria-hidden className="grid size-8 place-items-center rounded-full bg-card text-sm font-bold">{MEDALS[i] ?? i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{e.displayName || `Usuario ${e.userId.slice(0, 6)}`}</span>
                      <span className="block text-xs text-muted-foreground">{nf.format(e.quizzesCompleted)} quizzes · {nf.format(e.totalPoints)} pts</span>
                    </span>
                    <span className="w-20 text-right">
                      <b className="block text-sm tabular-nums text-primary">{nf.format(acc)} %</b>
                      <span role="progressbar" aria-label={`Precisión de ${e.displayName}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={acc} className="mt-1 block h-1.5 overflow-hidden rounded-full bg-border">
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${acc}%` }} />
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* [Pendiente de revisión]: cursos en borrador → «Revisar» abre su edición */}
        <section aria-labelledby="pending-title" className="surface min-w-0 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="pending-title" className="title-section inline-flex items-center gap-2"><ScrollText aria-hidden className="size-5 text-primary" />Contenido pendiente de revisión</h2>
            <span className="badge">{nf.format(overview?.pendingReview.total ?? 0)} borradores</span>
          </div>
          {!overview?.pendingReview.items.length ? (
            <p className="text-muted-foreground">No hay cursos en borrador.</p>
          ) : (
            <ul className="space-y-2">
              {overview.pendingReview.items.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/40 px-3 py-2.5">
                  <span className="font-mono text-xs font-bold text-primary">{p.level}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.title}</span>
                    <span className="block text-xs text-muted-foreground">Autor: {p.author} · <time dateTime={p.createdAt}>{ago(p.createdAt)}</time></span>
                  </span>
                  <span className="rounded-full bg-tone-warning-soft px-2 py-0.5 text-xs font-semibold text-tone-warning">Borrador</span>
                  <Link href={`/admin/courses/${p.id}/edit`} className="btn btn-primary btn-sm" aria-label={`Revisar: ${p.title}`}>Revisar</Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* [CRON]: últimas ejecuciones de las colas Bull (mismo origen que /admin/jobs) */}
        <section aria-labelledby="cron-title" className="surface min-w-0 p-5">
          <h2 id="cron-title" className="title-section mb-3 inline-flex items-center gap-2"><Terminal aria-hidden className="size-5 text-primary" />Panel de tareas automáticas (CRON)</h2>
          {jobs.length === 0 ? (
            <p className="text-muted-foreground">Sin ejecuciones recientes.</p>
          ) : (
            <ul className="space-y-2">
              {jobs.slice(0, 4).map((j) => {
                const ok = j.status === "completed";
                const failed = j.status === "failed";
                return (
                  <li key={j.id} className="flex items-center gap-3 rounded-lg bg-muted/40 px-3 py-2">
                    {failed ? <RefreshCw aria-hidden className="size-4 text-tone-warning" /> : <CheckCircle2 aria-hidden className="size-4 text-tone-brand" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-xs font-semibold">{j.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {failed ? (j.failedReason ?? "Fallo") : j.finishedOn ? ago(new Date(j.finishedOn).toISOString()) : "En cola"}
                      </span>
                    </span>
                    {/* Estado en texto (no solo color) */}
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", ok ? "bg-tone-brand-soft text-tone-brand" : failed ? "bg-tone-warning-soft text-tone-warning" : "bg-muted text-muted-foreground")}>
                      {ok ? "Éxito" : failed ? "Fallo" : "Pendiente"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/admin/jobs" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            <BadgeCheck aria-hidden className="size-4" /> Ver panel de tareas automáticas <ArrowRight aria-hidden className="size-4" />
          </Link>
        </section>
      </div>
    </div>
  );
}
