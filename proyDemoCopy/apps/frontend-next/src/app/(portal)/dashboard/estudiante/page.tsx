import Link from "next/link";
import { getMyProfile } from "@/lib/profile-api"; // [2026-11-25]: avatar guardado en la BD
import { HumanoidAvatar } from "@/app/(portal)/profile/edit/AvatarCard"; // [2026-11-25]: MISMO dibujo del perfil
import type { Metadata } from "next";
import { ArrowRight, GraduationCap, Bot, Brain, CheckCircle2, FileText, Mic, PenLine, Trophy } from "lucide-react";
import { DashboardHero, heroBtn } from "@/components/portal/DashboardHero"; // [2026-11-22]: banner de bienvenida (diseño 29)
import { StatCard, StatGrid, Meter } from "@/components/portal/StatCard";
import { Panel, PanelHead } from "@/components/portal/Panel";
import { Tag } from "@/components/portal/Tag";
import { ChartBars } from "@/components/portal/ChartBars";
import { WordOfDay } from "@/components/portal/WordOfDay"; // [2026-11-22]: palabra del día desde el vocabulario aprobado
import { Pagination } from "@/components/shared/Pagination"; // [2026-11-22]: MISMO paginador que Gestión (antes uno propio)
import { listQuizzes, getMyHistory } from "@/lib/quiz-api";
import { listCourses } from "@/lib/courses-api";
import { categoryLabel, totalMinutes } from "@/components/portal/quiz-format";
import { displayNameFromEmail, getCurrentUserPayload } from "@/lib/auth";
import { AnalyticsFilters } from "@/components/portal/AnalyticsFilters";
import { parsePeriod } from "@/lib/period";
import { TintCard } from "@/components/shared/TintCard"; // [2026-11-22 · diseño 38]: tarjeta común de catálogo
import type { ScoreEntry, QuizListItem } from "@/types/quiz";
import type { CourseResponse } from "@/types/courses";
import { BRAND } from "@/config/brand";
// [Dashboard Estudiante · 2026-11-22 · diseño 29]: banner de bienvenida con el paso recomendado · KPIs planos · cursos en progreso (tint-card) · exámenes · ritmo semanal · Tutor IA · palabra del día
// [Datos]: todo de NestJS (exámenes publicados, historial propio, cursos con acceso y su progreso, vocabulario aprobado) → nada quemado
// [Patrón]: Container (RSC) + Aggregator (`Promise.allSettled`) | [Principio]: SRP + DRY (StatCard, Panel, tint-card, Pagination) | [Paradigma]: Declarativo + Funcional

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard Estudiante",
  description: `Resumen de actividad en ${BRAND.name}.`,
  robots: { index: false, follow: false },
};

const WEEK_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const QUIZ_PAGE_SIZE = 5;

// [computeWeeklyBars]: precisión media por día de los últimos 7 días | [Patrón]: Map-Reduce | [Principio]: SRP
function computeWeeklyBars(history: ScoreEntry[]): Array<{ label: string; height: number; value?: number }> {
  const now = new Date();
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(now.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  const bucket: Record<number, { sum: number; n: number }> = {};
  for (const h of history) {
    const d = new Date(h.createdAt);
    if (d < sevenDaysAgo) continue;
    const day = d.getDay();
    bucket[day] ??= { sum: 0, n: 0 }; // `??=` (ES2021): crea el acumulador la primera vez
    bucket[day].sum += h.accuracy * 100;
    bucket[day].n += 1;
  }
  return Array.from({ length: 7 }, (_, i) => {
    const offset = (sevenDaysAgo.getDay() + i) % 7;
    const b = bucket[offset];
    const v = b && b.n > 0 ? Math.round(b.sum / b.n) : 0;
    return { label: WEEK_LABELS[offset], height: v, value: v };
  });
}

async function loadData(months?: number) {
  // `Promise.allSettled` (ES2020): si una fuente falla, el resto del panel se pinta igual
  const [quizzesRes, historyRes, coursesRes] = await Promise.allSettled([listQuizzes({ limit: 100 }), getMyHistory(50, months), listCourses({ limit: 50 })]);
  const quizzes: QuizListItem[] = quizzesRes.status === "fulfilled" ? quizzesRes.value.data : [];
  const history: ScoreEntry[] = historyRes.status === "fulfilled" ? historyRes.value : [];
  // [Cursos en progreso]: con acceso (inscrito o comprado) y sin terminar → el más avanzado primero
  const courses: CourseResponse[] = coursesRes.status === "fulfilled" ? coursesRes.value.data.filter((c) => c.hasAccess && c.progress < 100).sort((a, b) => b.progress - a.progress) : [];
  return { quizzes, history, courses, apiOk: quizzesRes.status === "fulfilled" };
}

export default async function EstudianteDashboardPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await props.searchParams;
  const months = parsePeriod(sp.period);
  const pageRaw = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  // [2026-11-25 · avatar del perfil en la BD]: el encabezado muestra el avatar del alumno (si lo guardó) | `.catch(() => null)`: sin perfil → sin avatar
  const [{ quizzes, history, courses, apiOk }, userPayload, profile] = await Promise.all([loadData(months), getCurrentUserPayload(), getMyProfile().catch(() => null)]);
  const historyByQuiz = new Map(history.map((h) => [h.quizId, h]));
  const displayName = userPayload ? displayNameFromEmail(userPayload.email) : "estudiante";

  const quizPages = Math.max(1, Math.ceil(quizzes.length / QUIZ_PAGE_SIZE));
  const quizPage = Math.min(quizPages, Math.max(1, Number(pageRaw) || 1));
  const pageQuizzes = quizzes.slice((quizPage - 1) * QUIZ_PAGE_SIZE, quizPage * QUIZ_PAGE_SIZE);

  const completed = history.length;
  const pending = Math.max(0, quizzes.length - completed);
  const avg = (f: (h: ScoreEntry) => number) => (history.length ? history.reduce((s, h) => s + f(h), 0) / history.length : 0);
  const avgScore = Math.round(avg((h) => h.points));
  const avgAccuracy = Math.round(avg((h) => h.accuracy) * 100);
  const nextCourse = courses[0];
  const nextQuiz = quizzes.find((q) => !historyByQuiz.has(q.id));
  const weekBars = computeWeeklyBars(history);

  return (
    <>
      <DashboardHero
        eyebrow={<>Campus estudiante · {new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })}</>}
        title={
          <span className="flex items-center gap-3">
            {/* `aria-hidden` dentro de HumanoidAvatar: decorativo (el saludo ya nombra al alumno) */}
            {profile?.avatarConfig && <span className="grid shrink-0 place-items-center rounded-2xl bg-white/15 p-1"><HumanoidAvatar config={profile.avatarConfig} className="h-14 w-9" /></span>}
            ¡Hola, {displayName}! 👋
          </span>
        }
        actions={
          <>
            <Link href="/courses" className={heroBtn.primary}>Explorar cursos <ArrowRight aria-hidden className="size-4" /></Link>
            <a href="/tutor" className={heroBtn.ghost}><Bot aria-hidden className="size-4" /> Tutor IA</a>
          </>
        }
        aside={
          // [Paso recomendado]: el curso más avanzado sin terminar · si no hay, el primer examen pendiente · si no, explorar cursos
          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Paso recomendado</p>
            {nextCourse ? (
              <>
                <p className="font-semibold">{nextCourse.title}</p>
                <Meter label={`Progreso de ${nextCourse.title}`} value={nextCourse.progress} />
                <Link href={`/courses/${nextCourse.id}`} className={`${heroBtn.primary} w-full justify-center`}>Continuar · {nextCourse.progress} %</Link>
              </>
            ) : nextQuiz ? (
              <>
                <p className="font-semibold">{nextQuiz.title}</p>
                <Link href={`/quiz/${nextQuiz.id}/play`} className={`${heroBtn.primary} w-full justify-center`}>Presentar examen</Link>
              </>
            ) : (
              <Link href="/courses" className={`${heroBtn.primary} w-full justify-center`}>Elegir mi primer curso</Link>
            )}
          </div>
        }
      >
        {apiOk ? (
          <p>
            Tienes <b>{pending}</b> {pending === 1 ? "examen pendiente" : "exámenes pendientes"} y <b>{courses.length}</b> {courses.length === 1 ? "curso en progreso" : "cursos en progreso"}.
          </p>
        ) : (
          <p>No pudimos cargar todos tus datos ahora mismo. Inténtalo de nuevo en unos minutos.</p>
        )}
      </DashboardHero>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Periodo:</span>
        <AnalyticsFilters />
      </div>

      <div className="mb-6">
        <StatGrid label="Resumen de mi actividad">
          <StatCard label="Exámenes pendientes" value={String(pending)} icon={FileText} />
          <StatCard label="Completados" value={String(completed)} icon={CheckCircle2} tone="success" />
          <StatCard label="Puntaje promedio" value={String(avgScore)} valueSuffix="pts" icon={Trophy} tone="warning" />
          <StatCard label="Precisión" value={`${avgAccuracy}%`} icon={Brain} tone="info" footer={<Meter label="Precisión media" value={avgAccuracy} />} />
        </StatGrid>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="min-w-0 space-y-4">
          <Panel>
            <PanelHead title="Cursos en progreso" subtitle="Tus cursos inscritos o comprados" actions={<Link href="/courses" className="btn btn-outline btn-sm">Ver todos</Link>} />
            {courses.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">Aún no tienes cursos en progreso.</p>
            ) : (
              // [Tarjetas]: MISMA `tint-card` que el catálogo (cabecera con el color del nivel MCER) | grid auto-fill
              <ul className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
                {courses.slice(0, 4).map((c) => (
                  <li key={c.id}>
                    {/* [Diseño 38 · 2026-11-22]: <TintCard> común (portada con icono, nivel y título en el cuerpo, botón a todo el ancho) */}
                    <TintCard
                      level={c.level}
                      icon={<GraduationCap className="size-8" />}
                      chips={[c.categoryLabel]}
                      title={c.title}
                      foot={<Link href={`/courses/${c.id}`} className="btn btn-primary btn-sm" aria-label={`Continuar ${c.title}`}>Continuar</Link>}
                    >
                      <p className="flex items-center justify-between text-xs font-semibold"><span>Progreso</span><span className="tabular-nums">{c.progress} %</span></p>
                      <Meter label={`Progreso de ${c.title}`} value={c.progress} />
                    </TintCard>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHead title="Mis exámenes" subtitle="Evaluaciones publicadas disponibles" actions={<Link href="/quiz" className="btn btn-outline btn-sm">Ver todos</Link>} />
            {quizzes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                {apiOk ? "Aún no hay exámenes publicados." : "No se pudieron cargar los exámenes."}
              </p>
            ) : (
              <div className="-mx-2 overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      {["Examen", "Competencia", "Estado", "Puntaje", ""].map((h) => (
                        <th key={h || "actions"} scope="col" className="px-2.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageQuizzes.map((q) => {
                      const done = historyByQuiz.get(q.id);
                      return (
                        <tr key={q.id} className="border-b border-border last:border-0 hover:bg-muted/60">
                          <td className="px-2.5 py-3 text-sm">
                            <b>{q.title}</b>
                            <small className="block text-muted-foreground">{q.questionsCount} preguntas · {totalMinutes(q.timePerQuestionSeconds, q.questionsCount)} min</small>
                          </td>
                          <td className="px-2.5 py-3 text-sm">{categoryLabel(q.category)}</td>
                          <td className="px-2.5 py-3 text-sm">{done ? <Tag tone="success">Completado</Tag> : <Tag tone="amber">Pendiente</Tag>}</td>
                          <td className="px-2.5 py-3 text-sm">{done ? <b className={done.accuracy >= 0.8 ? "text-tone-brand" : ""}>{Math.round(done.points)}</b> : "—"}</td>
                          <td className="px-2.5 py-3 text-sm">
                            <div className="flex flex-wrap gap-1.5">
                              <Link href={`/quiz/${q.id}/play`} className="btn btn-primary btn-sm">Practicar</Link>
                              {done && <Link href={`/quiz/${q.id}`} className="btn btn-outline btn-sm">Ver feedback</Link>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-4">
              <Pagination page={quizPage} pages={quizPages} total={quizzes.length} size={QUIZ_PAGE_SIZE} noun="exámenes" sizeSelect={false} pathname="/dashboard/estudiante" query={{ period: typeof sp.period === "string" ? sp.period : undefined }} label="Paginación de exámenes" />
            </div>
          </Panel>

          <Panel>
            <PanelHead title="Ritmo semanal" subtitle="Precisión media de tus exámenes en los últimos 7 días" />
            <ChartBars bars={weekBars} yLabel="Precisión promedio del día (%)" xLabel="Día de la semana" />
          </Panel>
        </div>

        <aside className="min-w-0 space-y-4" aria-label="Herramientas de estudio">
          {/* [Tutor IA]: accesos directos reales (rutas existentes del portal) */}
          <Panel>
            <PanelHead title="Practica con IA" subtitle="Tus herramientas de apoyo" />
            <ul className="space-y-2">
              {[
                { href: "/tutor", icon: Bot, title: "Tutor IA", text: "Pregunta dudas y conversa en el idioma" },
                { href: "/redaccion", icon: PenLine, title: "Corrector de ortografía", text: "Revisa tus textos y aprende de los errores" },
                { href: "/lectura/dictado", icon: Mic, title: "Dictado", text: "Escucha, escribe y compara" },
              ].map(({ href, icon: I, title, text }) => (
                <li key={href}>
                  {/* <a> (no <Link>): son pantallas del remoto Angular (rewrites) → navegación completa */}
                  <a href={href} className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/60">
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-tone-brand-soft text-tone-brand"><I className="size-4" /></span>
                    <span className="min-w-0">
                      <b className="block text-sm">{title}</b>
                      <span className="block truncate text-xs text-muted-foreground">{text}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Panel>
          <WordOfDay />
        </aside>
      </div>
    </>
  );
}
