import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BarChart3, FileText, GraduationCap, Info, Settings2, TrendingUp, UserPlus, Users } from "lucide-react";
import { DashboardHero, heroBtn } from "@/components/portal/DashboardHero"; // [2026-11-22]: banner de bienvenida común a los tres dashboards
import { StatCard } from "@/components/portal/StatCard";
import { getLeaderboard, getUserStats, listQuizzes } from "@/lib/quiz-api";
import { CampusActivity } from "@/components/portal/CampusActivity"; // [2026-11-23 · diseño 2_dashboard]: «Actividad del Campus»
import { RowActions } from "@/components/admin/RowActions"; // [Reutilizar]: Ver · Editar como iconos con tooltip (igual que Gestión)
import { Pagination, pageSize } from "@/components/shared/Pagination"; // [Reutilizar]: «Mostrar [10 ▾] de N usuarios» + Anterior/Siguiente
import { cardLevelColor } from "@aula/ui-tokens/cefr-colors"; // [SSOT]: color MCER de las tarjetas (sin verde)
import { LEVEL_OPTIONS, languageLabel } from "@/lib/languages";
import { getDashboardOverview } from "@/lib/reports-api";
import { AnalyticsFilters } from "@/components/portal/AnalyticsFilters";
import { parsePeriod } from "@/lib/period";
import { displayNameFromEmail, getCurrentUserPayload } from "@/lib/auth";
import { BRAND } from "@/config/brand";
// [Dashboard Admin · 2026-11-23]: banner de bienvenida (encabezado) + el panel ORIGINAL (4 KPIs y usuarios recientes)
// [Corrección 2026-11-23]: se retira el ReportsClient que duplicaba la pantalla de Reportes (pedido del usuario: «déjelo como estaba dejando el encabezado»)
// [2026-11-23 · diseño docs/interfaces/2_dashboard.html]: «Actividad del Campus» + «Distribución MCER» + «Últimos usuarios registrados y activos» (paginada con select de tamaño)
// — datos de NestJS /reports/overview (nada quemado); el encabezado, el periodo y los 4 KPIs se quedan como estaban
// [Patrón]: Container (RSC) + Aggregator (`Promise.allSettled`) | [Principio]: SRP | [Paradigma]: Declarativo (RSC)

export const metadata: Metadata = {
  title: "Dashboard Administrador",
  description: `Supervisión general de la plataforma ${BRAND.name}.`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic"; // `dynamic` (Next.js): datos por petición, sin caché estática

const nf = new Intl.NumberFormat("es"); // `Intl.NumberFormat` (ECMA-402): separador de miles en español

// [Mapas de rol]: etiqueta y tono del `Tag` | `Record<K, V>` (TS): diccionario tipado | [Patrón]: Lookup table
const ROLE_LABEL: Record<string, string> = { USER: "Estudiante", TEACHER: "Docente", ADMIN: "Administrador" };
const ROLE_TONE: Record<string, string> = { USER: "bg-tone-brand-soft text-tone-brand", TEACHER: "bg-tone-info-soft text-tone-info", ADMIN: "bg-tone-warning-soft text-tone-warning" }; // Mismos tonos que Reportes
// [MCER]: nombre del nivel desde el SSOT de niveles («B1 · Intermedio») | `Map` (ES2015): búsqueda O(1)
const LEVEL_NAME = new Map(LEVEL_OPTIONS.map((l) => [l.value as string, l.label]));
const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" }); // `Intl.RelativeTimeFormat` (ECMA-402): «hace 5 minutos»
// [ago]: fecha ISO → tiempo relativo | Función pura
function ago(iso: string): string {
  const mins = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (Math.abs(mins) < 60) return rtf.format(mins, "minute");
  if (Math.abs(mins) < 1440) return rtf.format(Math.round(mins / 60), "hour");
  return rtf.format(Math.round(mins / 1440), "day");
}
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

export default async function AdminDashboardPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await props.searchParams; // `await` (Next.js 16): searchParams es una Promise
  const months = parsePeriod(sp.period);
  // [Paginación de usuarios]: ?page= y ?size= (lista blanca PAGE_SIZES) | `Number(...) || 1`: texto inválido → página 1
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const size = pageSize(one(sp.size));
  const page = Math.max(1, Number(one(sp.page)) || 1);

  // `Promise.allSettled` (ES2020): una fuente caída no tumba el panel | [Patrón]: Aggregator
  const [[statsRes, quizzesRes, leaderboardRes, overviewRes], user] = await Promise.all([
    Promise.allSettled([getUserStats(), listQuizzes({ limit: 100 }), getLeaderboard(20, { months }), getDashboardOverview(7, { page, size })] as const),
    getCurrentUserPayload(),
  ]);
  const stats = statsRes.status === "fulfilled" ? statsRes.value : null;
  const quizzes = quizzesRes.status === "fulfilled" ? quizzesRes.value.data : [];
  const leaderboard = leaderboardRes.status === "fulfilled" ? leaderboardRes.value.entries : [];
  const overview = overviewRes.status === "fulfilled" ? overviewRes.value : null;
  const pendingReview = overview?.pendingReview.total ?? 0; // Cursos en borrador por revisar
  // [Distribución MCER]: % por nivel (C2 → A1 como el diseño) + concentración B1–C1 calculada | `reduce` (ES5)
  const levels = [...(overview?.levels ?? [])].reverse();
  const enrolled = levels.reduce((s, l) => s + l.students, 0);
  const pct = (n: number) => (enrolled ? Math.round((n / enrolled) * 100) : 0);
  const midHigh = pct(levels.filter((l) => ["B1", "B2", "C1"].includes(l.level)).reduce((s, l) => s + l.students, 0));
  const usersTotal = overview?.usersTotal ?? 0;
  const pages = Math.max(1, Math.ceil(usersTotal / size));
  const totalSessions = leaderboard.reduce((s, e) => s + e.quizzesCompleted, 0); // `reduce` (ES5): suma de sesiones del periodo

  return (
    <>
      {/* [Encabezado]: se conserva tal cual (fecha, bienvenida, cuentas por rol, accesos y «Pendiente de revisión») */}
      <DashboardHero
        eyebrow={<>Panel de administración · {new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })}</>}
        title={`¡Bienvenido/a, ${user ? displayNameFromEmail(user.email) : "administrador"}!`}
        actions={
          <>
            <Link href="/admin/users/new" className={heroBtn.primary}><UserPlus aria-hidden className="size-4" /> Crear usuario</Link>
            <Link href="/admin/users" className={heroBtn.ghost}><Settings2 aria-hidden className="size-4" /> Ir a Gestión</Link>
            <Link href="/admin/reports" className={heroBtn.ghost}><BarChart3 aria-hidden className="size-4" /> Reportes</Link>
          </>
        }
        aside={
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Pendiente de revisión</p>
            <p className="text-3xl font-extrabold tabular-nums">{nf.format(pendingReview)}</p>
            <p className="text-sm text-white/90">{pendingReview === 1 ? "curso en borrador espera" : "cursos en borrador esperan"} revisión antes de publicarse.</p>
            <Link href="/admin/courses" className={`${heroBtn.primary} w-full justify-center`}>Revisar cursos</Link>
          </div>
        }
      >
        {stats ? (
          <p>
            La plataforma tiene <b>{nf.format(stats.total)}</b> cuentas: <b>{nf.format(stats.byRole.USER ?? 0)}</b> estudiantes, <b>{nf.format(stats.byRole.TEACHER ?? 0)}</b> docentes y <b>{nf.format(stats.byRole.ADMIN ?? 0)}</b> administradores.
          </p>
        ) : (
          <p>Supervisión general de la plataforma {BRAND.name}.</p>
        )}
      </DashboardHero>

      {/* [Filtro de periodo]: afecta leaderboard y sesiones jugadas | [Patrón]: Controlled URL State */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Periodo:</span>
        <AnalyticsFilters />
      </div>

      <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* [2026-11-25 · pedido del usuario]: tonos brand · info · success · warning, como las tarjetas KPI de Gestión (ManagementStats) */}
        <StatCard label="Estudiantes" value={nf.format(stats?.byRole.USER ?? 0)} icon={Users} />
        <StatCard tone="info" label="Docentes" value={nf.format(stats?.byRole.TEACHER ?? 0)} icon={GraduationCap} />
        <StatCard tone="success" label="Exámenes publicados" value={nf.format(quizzes.length)} icon={FileText} />
        <StatCard tone="warning" label="Sesiones jugadas" value={nf.format(totalSessions)} icon={TrendingUp} />
      </div>

      {overview && (
        <>
          {/* [Sección 2 · diseño 2_dashboard]: 8 columnas actividad + 4 columnas MCER (apiladas en móvil) */}
          <div className="mb-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <CampusActivity activity={overview.activity} languages={overview.languages} highlights={overview.highlights} />

            {/* [Distribución MCER]: barra segmentada + desglose por nivel con % y alumnos (el dato va en texto, no solo en color) */}
            <section aria-labelledby="mcer-title" className="surface flex min-w-0 flex-col gap-4 p-5 lg:col-span-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 id="mcer-title" className="title-section">Distribución MCER</h2>
                  <span className="badge">{nf.format(enrolled)} Total</span>
                </div>
                <p className="text-sm text-muted-foreground">Segmentación de la cohorte matriculada según competencia estandarizada europea.</p>
              </div>
              {enrolled === 0 ? (
                <p className="text-sm text-muted-foreground">Aún no hay alumnos inscritos en cursos.</p>
              ) : (
                <>
                  <div>
                    {/* Barra segmentada A1 → C2 · `title` (HTML) muestra nivel y % al pasar el ratón; el desglose de abajo da el mismo dato accesible */}
                    <div aria-hidden className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                      {[...levels].reverse().map((l) => (
                        <span key={l.level} title={`${l.level}: ${pct(l.students)} %`} style={{ width: `${pct(l.students)}%`, backgroundColor: cardLevelColor(l.level).color }} />
                      ))}
                    </div>
                    <div className="mt-1 flex justify-between text-[11px] text-muted-foreground"><span>Nivel inicial (A1)</span><span>Nivel maestría (C2)</span></div>
                  </div>
                  <ul className="flex flex-col gap-3">
                    {levels.map((l) => (
                      <li key={l.level} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="flex items-center gap-2 font-semibold">
                            <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: cardLevelColor(l.level).color }} />
                            {LEVEL_NAME.get(l.level) ?? l.level}
                          </span>
                          <span className="whitespace-nowrap"><b>{pct(l.students)} %</b> <span className="text-xs text-muted-foreground">· {nf.format(l.students)} alumnos</span></span>
                        </div>
                        <div aria-hidden className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full" style={{ width: `${pct(l.students)}%`, backgroundColor: cardLevelColor(l.level).color }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-auto flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                    <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
                    <span>El <b className="text-foreground">{midHigh} %</b> de los participantes se concentra en niveles intermedios-altos (B1 a C1).</span>
                  </p>
                </>
              )}
            </section>
          </div>

          {/* [Sección 3 · diseño 2_dashboard]: últimos usuarios con idioma, nivel, estado y último acceso reales · paginación con select de tamaño */}
          <section aria-labelledby="users-title" className="surface p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="users-title" className="title-section">Últimos usuarios registrados y activos</h2>
                <p className="text-sm text-muted-foreground">Monitoreo de acceso en tiempo real y asignación de nivel MCER según plan lectivo.</p>
              </div>
              <Link href="/admin/users" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">Ver todos los usuarios <ArrowRight aria-hidden className="size-4" /></Link>
            </div>
            <div className="-mx-2 overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse">
                <thead>
                  <tr className="bg-muted/60">
                    {["Usuario", "Rol", "Idioma principal", "Nivel MCER", "Estado", "Último acceso", "Acciones"].map((h, i) => (
                      <th key={h} scope="col" className={`px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground ${i === 6 ? "text-right" : "text-left"}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {overview.latestUsers.length === 0 ? (
                    <tr><td colSpan={7} className="py-6 text-center text-sm text-muted-foreground">No hay usuarios registrados todavía.</td></tr>
                  ) : (
                    overview.latestUsers.map((u) => (
                      <tr key={u.id} className="h-14 border-b border-border last:border-0 hover:bg-muted/60">
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-3">
                            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">{initials(u.name)}</span>
                            <span className="min-w-0">
                              <b className="block truncate text-sm">{u.name}</b>
                              <small className="block truncate text-muted-foreground">{u.email}</small>
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2"><span className={`badge ${ROLE_TONE[u.role] ?? ""}`}>{ROLE_LABEL[u.role] ?? u.role}</span></td>
                        <td className="px-3 py-2 text-sm">{u.language ? <span className="badge"><b>{u.language}</b> {languageLabel(u.language.toLowerCase())}</span> : <span className="text-muted-foreground">—</span>}</td>
                        <td className="px-3 py-2 text-sm">{u.level ? <span className="badge font-bold">{u.level}</span> : <span className="text-muted-foreground">—</span>}</td>
                        <td className="px-3 py-2 text-sm">
                          {/* Estado: punto + texto (no solo color) */}
                          <span className={`inline-flex items-center gap-1.5 font-medium ${u.isActive ? "text-primary" : "text-muted-foreground"}`}>
                            <span aria-hidden className={`size-2 rounded-full ${u.isActive ? "bg-primary" : "bg-muted-foreground"}`} /> {u.isActive ? "Activo" : "Inactivo"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-sm text-muted-foreground"><time dateTime={u.lastAccess}>{ago(u.lastAccess)}</time></td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex"><RowActions icons title={u.name} deleteTitle="" viewHref={`/admin/users/${u.id}`} editHref={`/admin/users/${u.id}/edit`} /></div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-4 border-t border-border pt-4">
              {/* [Pagination] (compartido): «Mostrar [10 ▾] de N usuarios» (select) + Anterior · números · Siguiente; conserva ?period= */}
              <Pagination page={Math.min(page, pages)} pages={pages} pathname="/dashboard/admin" query={{ period: one(sp.period), size: one(sp.size) }} total={usersTotal} size={size} noun="usuarios" label="Paginación de usuarios" />
            </div>
          </section>
        </>
      )}
    </>
  );
}
