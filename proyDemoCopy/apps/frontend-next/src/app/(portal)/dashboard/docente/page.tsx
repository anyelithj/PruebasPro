import Link from "next/link";
import { HumanoidAvatar } from "@/app/(portal)/profile/edit/AvatarCard"; // [2026-11-25]: avatar del alumno en el ranking
import type { Metadata } from "next";
import { CheckCircle2, ClipboardCheck, FileText, Library, Medal, Plus, Users } from "lucide-react";
import { DashboardHero, heroBtn } from "@/components/portal/DashboardHero"; // [2026-11-22]: banner de bienvenida (diseño 45)
import { StatCard, StatGrid } from "@/components/portal/StatCard";
import { Pagination } from "@/components/shared/Pagination"; // [2026-11-22]: MISMO paginador que Gestión
import { listCurriculum } from "@/lib/curriculum-api"; // [2026-11-22]: bandeja de recursos por revisar
import { KIND_LABEL, type CurriculumItem } from "@/types/curriculum";
import { Panel, PanelHead } from "@/components/portal/Panel";
import { Tag } from "@/components/portal/Tag";
import { ChartBars } from "@/components/portal/ChartBars";
import { Donut } from "@/components/portal/Donut";
import { RecItem } from "@/components/portal/RecItem";
import { listQuizzes, getLeaderboard } from "@/lib/quiz-api";
import { categoryLabel, difficultyLabel } from "@/components/portal/quiz-format";
import { displayNameFromEmail, getCurrentUserPayload } from "@/lib/auth";
import { AnalyticsFilters } from "@/components/portal/AnalyticsFilters";
import { parsePeriod } from "@/lib/period";
import type { QuizListItem, LeaderboardEntry, Difficulty } from "@/types/quiz";
import { BRAND } from "@/config/brand";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard Docente",
  description: `Resumen de clases y exámenes activos en ${BRAND.name}.`,
  robots: { index: false, follow: false },
};

// [computeProgressBars]: tendencia accuracy del top leaderboard | [Patrón]: Map | [Principio]: SRP
function computeProgressBars(leaderboard: LeaderboardEntry[]): Array<{ label: string; height: number; value?: number }> {
  if (leaderboard.length === 0) return [];
  return leaderboard.slice(0, 8).map((e, i) => {
    const v = Math.round(e.avgAccuracy * 100);
    return { label: `#${i + 1}`, height: v, value: v };
  });
}

const MEDAL_BG = ["#fbbf24", "#94a3b8", "#cd7f32"];
// [2026-10-23]: icono <Medal> teñido con el color del puesto (antes 🥇🥈🥉)

const DIFFICULTY_TONE: Record<Difficulty, "success" | "amber" | "red"> = {
  easy: "success",
  medium: "amber",
  hard: "red",
};

async function loadData(months?: number) {
  // [Bandeja de revisión · 2026-11-22]: recursos que el docente debe validar antes de publicarse (enviados a revisión o generados por IA)
  const [quizzesRes, lbRes, reviewRes, generatedRes] = await Promise.allSettled([
    listQuizzes({ limit: 100 }),
    getLeaderboard(8, { months }),
    listCurriculum({ status: "review_required", limit: 5 }),
    listCurriculum({ status: "generated", limit: 5 }),
  ]);
  const quizzes: QuizListItem[] = quizzesRes.status === "fulfilled" ? quizzesRes.value.data : [];
  const total = quizzesRes.status === "fulfilled" ? quizzesRes.value.total : 0;
  const leaderboard: LeaderboardEntry[] =
    lbRes.status === "fulfilled" ? lbRes.value.entries : [];
  // [ok]: resultado de una consulta paginada o vacío si falló (fail-soft) | genérico `<T,>` (TSX)
  const ok = <T,>(r: PromiseSettledResult<{ data: T[]; total: number }>) => (r.status === "fulfilled" ? r.value : { data: [] as T[], total: 0 });
  const [review, generated] = [ok<CurriculumItem>(reviewRes), ok<CurriculumItem>(generatedRes)];
  const reviewQueue = { total: review.total + generated.total, items: [...review.data, ...generated.data].slice(0, 5) };
  return { quizzes, total, leaderboard, reviewQueue, apiOk: quizzesRes.status === "fulfilled" };
}

export default async function DocenteDashboardPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await props.searchParams;
  const months = parsePeriod(sp.period);
  const pageRaw = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  const page = Math.max(1, parseInt(pageRaw ?? "1", 10) || 1);
  const { quizzes, total, leaderboard, reviewQueue, apiOk } = await loadData(months);

  // [Paginación "Mis exámenes activos"]: 5 por página | [Patrón]: Client Paging
  const QUIZ_PAGE_SIZE = 5;
  const quizTotalPages = Math.max(1, Math.ceil(quizzes.length / QUIZ_PAGE_SIZE));
  const quizPage = Math.min(page, quizTotalPages);
  const pageQuizzes = quizzes.slice((quizPage - 1) * QUIZ_PAGE_SIZE, quizPage * QUIZ_PAGE_SIZE);
  const userPayload = await getCurrentUserPayload();
  const displayName = userPayload ? displayNameFromEmail(userPayload.email) : "docente";
  const progressBars = computeProgressBars(leaderboard);

  const totalQuestions = quizzes.reduce((s, q) => s + q.questionsCount, 0);
  const avgAccuracy =
    leaderboard.length > 0
      ? Math.round(
          (leaderboard.reduce((s, e) => s + e.avgAccuracy, 0) / leaderboard.length) * 100,
        )
      : 0;
  const totalStudents = leaderboard.length;
  // [Dificultad real · 2026-11-22]: antes el donut tenía porcentajes fijos (45/30/25) → ahora cuenta los exámenes por dificultad | colores de los tokens del tema
  const DIFF: Array<{ key: Difficulty; color: string }> = [
    { key: "easy", color: "var(--tone-success)" },
    { key: "medium", color: "var(--tone-warning)" },
    { key: "hard", color: "var(--tone-danger)" },
  ];
  const diffCount = DIFF.map((d) => ({ ...d, n: quizzes.filter((q) => q.difficulty === d.key).length }));
  let acc = 0;
  const donut = quizzes.length
    ? `conic-gradient(${diffCount
        .map((d) => {
          const from = acc;
          acc += (d.n / quizzes.length) * 100;
          return `${d.color} ${from}% ${acc}%`;
        })
        .join(", ")})`
    : "conic-gradient(var(--muted) 0 100%)";

  return (
    <>
      <DashboardHero
        eyebrow={<>Campus docente · {new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })}</>}
        title={`¡Bienvenido/a, ${displayName}! 👋`}
        actions={
          <>
            <Link href="/quiz/create" className={heroBtn.primary}><Plus aria-hidden className="size-4" /> Crear examen</Link>
            <Link href="/admin/courses" className={heroBtn.ghost}><Library aria-hidden className="size-4" /> Mis cursos</Link>
          </>
        }
        aside={
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Por revisar</p>
            <p className="text-3xl font-extrabold tabular-nums">{reviewQueue.total}</p>
            <p className="text-sm text-white/90">{reviewQueue.total === 1 ? "recurso espera" : "recursos esperan"} tu validación antes de llegar a los estudiantes.</p>
            <Link href="/admin/curriculum?status=review_required" className={`${heroBtn.primary} w-full justify-center`}>Abrir bandeja</Link>
          </div>
        }
      >
        <p>
          {apiOk ? (
            <>Tienes <b>{total}</b> {total === 1 ? "examen publicado" : "exámenes publicados"} y <b>{totalStudents}</b> {totalStudents === 1 ? "estudiante activo" : "estudiantes activos"} en el periodo.</>
          ) : (
            "No pudimos cargar todos los datos ahora mismo."
          )}
        </p>
      </DashboardHero>

      {/* [Filtro de periodo]: afecta leaderboard y KPIs derivados | [Patrón]: Controlled URL State */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Periodo:</span>
        <AnalyticsFilters />
      </div>

      <div className="mb-6">
        <StatGrid label="Resumen docente">
          <StatCard label="Estudiantes activos" value={String(totalStudents)} icon={Users} />
          <StatCard label="Exámenes publicados" value={String(total)} icon={FileText} tone="info" footer={<span>{totalQuestions} preguntas en banco</span>} />
          <StatCard label="Precisión del grupo" value={`${avgAccuracy}`} valueSuffix="%" icon={CheckCircle2} tone="success" />
          <StatCard label="Recursos por revisar" value={String(reviewQueue.total)} icon={ClipboardCheck} tone="warning" />
        </StatGrid>
      </div>

      {/* [Bandeja de revisión · 2026-11-22]: lo prioritario del docente (diseño 45 «Bandeja de calificación prioritaria») → cada fila abre la ficha en Gestión */}
      <Panel className="mb-6">
        <PanelHead title="Bandeja de revisión" subtitle="Recursos enviados a revisión o generados por IA que necesitan tu validación" actions={<Link href="/admin/curriculum?status=review_required" className="btn btn-outline btn-sm">Ver todos</Link>} />
        {reviewQueue.items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border py-6 text-center text-sm text-muted-foreground">Nada pendiente. ¡Bandeja al día!</p>
        ) : (
          <ul className="divide-y divide-border">
            {reviewQueue.items.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{r.topic}</p>
                  <p className="type-meta text-muted-foreground">
                    {KIND_LABEL[r.kind]} · <span className="font-mono">{r.language.toUpperCase()}</span> · {r.level} · {r.reviewStatus === "generated" ? "Generado por IA" : "Enviado a revisión"}
                  </p>
                </div>
                <Link href={`/admin/curriculum/${r.id}`} className="btn btn-primary btn-sm" aria-label={`Revisar: ${r.topic}`}>Revisar</Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-4 mb-6">
        <Panel>
          <PanelHead
            title="Mis exámenes activos"
            actions={
              <Link
                href="/quiz"
                className="btn btn-outline btn-sm"
              >
                Gestionar
              </Link>
            }
          />
          {quizzes.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
              {apiOk
                ? "Aún no has publicado prácticas. Crea una nueva."
                : "API no disponible."}
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2">
              <table className="w-full min-w-[600px] border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    {["Examen", "Competencia", "Preguntas", "Tiempo/preg.", "Nivel MCER"].map((h) => (
                      <th
                        key={h}
                        className="text-left text-[11px] uppercase tracking-wider text-muted-foreground font-semibold px-2.5 py-3"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageQuizzes.map((q) => (
                    <tr key={q.id} className="border-b border-border last:border-0 hover:bg-muted/60">
                      <td className="px-2.5 py-3 text-sm">
                        <b>{q.title}</b>
                      </td>
                      <td className="px-2.5 py-3 text-sm">{categoryLabel(q.category)}</td>
                      <td className="px-2.5 py-3 text-sm">{q.questionsCount}</td>
                      <td className="px-2.5 py-3 text-sm">{q.timePerQuestionSeconds}s</td>
                      <td className="px-2.5 py-3 text-sm">
                        <Tag tone={DIFFICULTY_TONE[q.difficulty]}>
                          {difficultyLabel(q.difficulty)}
                        </Tag>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-4">
            <Pagination page={quizPage} pages={quizTotalPages} total={quizzes.length} size={QUIZ_PAGE_SIZE} noun="exámenes" sizeSelect={false} pathname="/dashboard/docente" query={{ period: typeof sp.period === "string" ? sp.period : undefined }} label="Paginación de exámenes" />
          </div>
        </Panel>

        <Panel>
          <PanelHead title="Top estudiantes" />
          {leaderboard.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              Sin actividad reciente.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {leaderboard.map((e, i) => (
                <RecItem
                  key={e.userId}
                  // [2026-11-25]: con avatar guardado se ve el avatar del alumno; si no, la medalla o el puesto
                  iconNode={e.avatarConfig ? <HumanoidAvatar config={e.avatarConfig} className="h-9 w-6" /> : i < 3 ? <Medal aria-label={`Puesto ${i + 1}`} className="size-4" style={{ color: MEDAL_BG[i] }} /> : String(e.rank)}
                  iconClassName={i < 3 ? "" : "bg-muted text-foreground"}
                  title={e.displayName || `Usuario ${e.userId.slice(0, 6)}`}
                  subtitle={`${Math.round(e.totalPoints)} pts · ${Math.round(e.avgAccuracy * 100)}% precisión · ${e.quizzesCompleted} ${e.quizzesCompleted === 1 ? "examen" : "exámenes"}`}
                />
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-4">
        <Panel>
          <PanelHead title="Rendimiento top estudiantes" actions={<Tag>% precisión</Tag>} />
          <ChartBars
            bars={progressBars}
            yLabel="Precisión promedio (%)"
            xLabel="Estudiantes ordenados de mayor a menor puntaje"
          />
        </Panel>
        <Panel>
          <PanelHead title="Distribución por dificultad" />
          <Donut
            label={String(quizzes.length)}
            gradient={donut}
          />
          <ul className="mt-5 grid grid-cols-2 gap-2 text-xs">
            {diffCount.map((d) => (
              <li key={d.key}>
                <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-sm" style={{ background: d.color }} />
                {difficultyLabel(d.key)}: <b>{d.n}</b>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
