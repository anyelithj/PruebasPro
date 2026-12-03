"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AudioLines, Award, BookOpen, CheckCircle2, CircleDashed, Gauge, Hourglass, Lightbulb, Lock, Medal, Sparkles, Target, TrendingUp, Trophy, Zap } from "lucide-react"; // [2026-11-25 · diseño 36]: iconos decorativos (cada dato lleva su texto)
import { Meter, StatCard as KpiCard } from "@/components/portal/StatCard"; // [Reutilizar]: MISMA tarjeta KPI que Dashboard y Gestión (icono + tono)
import type {
  Difficulty,
  MyHistoryItem,
  ScoreEntry,
} from "@/types/quiz";
import { categoryLabel } from "@/lib/categories";
import type { MyProgress } from "@/lib/profile-api"; // [2026-11-26 · diseño 36]: indicadores calculados en NestJS
import { DIFFICULTY_LABEL_ES } from "@/lib/constants";
// [ProgressClient]: visualiza historial + tendencia + stats + distribución por materia + habilidades + recomendaciones | [Patron]: Presentational | [Principio]: SRP | [Paradigma]: Funcional + Reactivo
// [Sin leaderboard]: el ranking expone datos de otros estudiantes; ahora es exclusivo del docente | [Principio]: Least Privilege
// [Diseño 36 · 2026-11-25 · pedido del usuario «implementa 36_progreso_kpis_tendencia_y_distribución_por_nivel sin quitar los elementos que tiene»]:
//   KPIs con icono (StatCard) → «Curva evolutiva» (área + media móvil + 3 indicadores) → «Competencias por destreza» (barras + radar) y «Matriz de niveles MCER»
//   → distribución, historial y «Recomendación predictiva IA» | TODO sale del historial y las sesiones del alumno (BD): ningún dato inventado
// [Patrón]: Presentational + Derived State (useMemo) | [Principio]: SRP + DRY (KpiCard/Meter compartidos) | [Paradigma]: Funcional + Reactivo

export interface ProgressClientProps {
  history: ScoreEntry[];
  // [sessions]: historial detallado con categoría/dificultad para agregados reales por materia | [Principio]: SSOT
  sessions: MyHistoryItem[];
  progress?: MyProgress | null; // [2026-11-26]: asimilación, ritmo oral, léxico, destrezas EAD, matriz A1–C2 e insignias (null = no disponible)
  error: string | null;
}

// [SKILL_META · 2026-11-26 · diseño 36 «Competencias por destreza canónica»]: destreza de la BD → nombre y qué evalúa | [Patrón]: Lookup Table
const SKILL_META: Readonly<Record<string, { label: string; hint: string }>> = {
  reading: { label: "Comprensión de lectura (Reading)", hint: "Literal, inferencial, vocabulario en contexto y uso" },
  listening: { label: "Comprensión oral (Listening)", hint: "Audio sin transcripción, máx. 2 reproducciones" },
  speaking: { label: "Producción oral (Speaking)", hint: "Fluidez, pronunciación, gramática e interacción" },
  writing: { label: "Expresión escrita (Writing)", hint: "Gramática, coherencia, cohesión y cumplimiento de la tarea" },
};
// [levelState]: estado de la banda MCER en TEXTO + icono (no solo color) | Función pura
const levelState = (l: MyProgress["levels"][number]) =>
  l.certified ? (["Certificado", "text-tone-success", Medal] as const)
  : l.courses === 0 ? (["Sin cursos", "text-muted-foreground", Lock] as const)
  : l.progress >= 100 ? (["Dominado", "text-tone-success", CheckCircle2] as const)
  : l.progress >= 85 ? (["Fase final", "text-tone-info", CircleDashed] as const)
  : (["En curso", "text-tone-warning", CircleDashed] as const);

// [Delegado al SSOT]: etiqueta + banda MCER/CEFR | [Principio]: DRY + SSOT
const DIFFICULTY_LABEL: Readonly<Record<Difficulty, string>> = DIFFICULTY_LABEL_ES;

// [Agrega precisión por clave]: promedio ponderado por preguntas | [Patrón]: Group-Aggregate | [Principio]: SRP
function aggregateAccuracy<K extends string>(
  sessions: MyHistoryItem[],
  keyOf: (s: MyHistoryItem) => K,
): Array<{ key: K; accuracy: number; correct: number; total: number }> {
  const map = new Map<K, { correct: number; total: number }>();
  for (const s of sessions) {
    const k = keyOf(s);
    const acc = map.get(k) ?? { correct: 0, total: 0 };
    acc.correct += s.correctCount;
    acc.total += s.totalQuestions;
    map.set(k, acc);
  }
  return [...map.entries()].map(([key, v]) => ({
    key,
    accuracy: v.total > 0 ? v.correct / v.total : 0,
    correct: v.correct,
    total: v.total,
  }));
}

// [Stats agregadas]: pura derivación del historial | [Principio]: SRP
function computeStats(history: ScoreEntry[]) {
  if (history.length === 0) {
    return {
      totalQuizzes: 0,
      totalPoints: 0,
      avgAccuracy: 0,
      bestAccuracy: 0,
    };
  }
  const totalPoints = history.reduce((sum, h) => sum + h.points, 0);
  const avgAccuracy =
    history.reduce((sum, h) => sum + h.accuracy, 0) / history.length;
  const bestAccuracy = Math.max(...history.map((h) => h.accuracy));
  return {
    totalQuizzes: history.length,
    totalPoints,
    avgAccuracy,
    bestAccuracy,
  };
}

export function ProgressClient({ history, sessions, progress = null, error }: ProgressClientProps) {
  const stats = useMemo(() => computeStats(history), [history]);

  // [Paginación historial]: 5 filas/página en cliente | [Patrón]: Client Paging
  const HIST_PAGE_SIZE = 5;
  const [histPage, setHistPage] = useState(1);
  const histTotalPages = Math.max(1, Math.ceil(history.length / HIST_PAGE_SIZE));
  const histRows = history.slice(
    (histPage - 1) * HIST_PAGE_SIZE,
    histPage * HIST_PAGE_SIZE,
  );

  // [Distribución por materia]: precisión real por categoría del quiz | [Patrón]: Group-Aggregate
  const byCategory = useMemo(
    () =>
      aggregateAccuracy(sessions, (s) => s.quizCategory)
        .sort((a, b) => b.accuracy - a.accuracy),
    [sessions],
  );

  // [Habilidades por dificultad]: precisión real por nivel de dificultad (proxy de habilidad cognitiva con datos reales) | [Patrón]: Group-Aggregate
  const byDifficulty = useMemo(() => {
    const order: Difficulty[] = ["easy", "medium", "hard"];
    const agg = aggregateAccuracy(sessions, (s) => s.quizDifficulty);
    return order
      .map((d) => agg.find((a) => a.key === d))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [sessions]);

  // [Precisión global real]: para el donut de materias | [Patrón]: Derived
  const overallAccuracy = useMemo(() => {
    const total = sessions.reduce((s, x) => s + x.totalQuestions, 0);
    const correct = sessions.reduce((s, x) => s + x.correctCount, 0);
    return total > 0 ? correct / total : 0;
  }, [sessions]);

  // [Recomendaciones IA]: derivadas de las materias con menor precisión real | [Patrón]: Heuristic-from-data
  const recommendations = useMemo(() => {
    return [...byCategory]
      .filter((c) => c.accuracy < 0.85)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 3)
      .map((c) => ({
        category: c.key,
        accuracy: c.accuracy,
        label: categoryLabel(c.key),
      }));
  }, [byCategory]);

  // [Tendencia]: últimos 20 puntos en orden cronológico | [Patrón]: Map-Transform
  const trend = useMemo(() => {
    return [...history]
      .reverse()
      .slice(-20)
      .map((h, idx, arr) => ({
        idx: idx + 1,
        accuracy: Math.round(h.accuracy * 100),
        // [Media móvil · 2026-11-25 · diseño 36 «curva evolutiva»]: promedio de los últimos 3 exámenes (suaviza la curva) | `slice` + `reduce` (ES5)
        avg: Math.round((arr.slice(Math.max(0, idx - 2), idx + 1).reduce((a, x) => a + x.accuracy, 0) / Math.min(idx + 1, 3)) * 100),
        points: h.points,
        date: new Date(h.createdAt).toLocaleDateString("es-ES", {
          day: "2-digit",
          month: "short",
        }),
      }));
  }, [history]);
  // [insights · diseño 36]: tres indicadores bajo la curva, derivados del historial (variación, preguntas acertadas, exámenes ≥ 70 %)
  const insights = useMemo(() => {
    const first = trend[0]?.accuracy ?? 0;
    const last = trend[trend.length - 1]?.accuracy ?? 0;
    const correct = history.reduce((n, h) => n + h.correctCount, 0);
    const passed = history.filter((h) => h.accuracy >= 0.7).length;
    return { delta: last - first, correct, passed };
  }, [trend, history]);

  // [Distribución por accuracy bucket]: <40, 40-70, >70 | [Patrón]: Bucketing
  const distribution = useMemo(() => {
    const buckets = { low: 0, mid: 0, high: 0 };
    for (const h of history) {
      if (h.accuracy < 0.4) buckets.low += 1;
      else if (h.accuracy < 0.7) buckets.mid += 1;
      else buckets.high += 1;
    }
    return [
      { range: "< 40%", quizzes: buckets.low, fill: "#ef4444" },
      { range: "40 – 70%", quizzes: buckets.mid, fill: "#f59e0b" },
      { range: "≥ 70%", quizzes: buckets.high, fill: "#a855f7" },
    ];
  }, [history]);

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive"
      >
        {error}
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="w-full space-y-5 py-4">
        <section className="rounded-xl border bg-card p-8 text-center space-y-3">
          <h2 className="title-section">Aún no hay historial</h2>
          <p className="text-muted-foreground">
            Completa el primer quiz para empezar a ver el progreso.
          </p>
          <Link
            href="/quiz"
            className="btn btn-primary"
          >
            Ir a Exámenes
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5 py-4">
      {/* [KPIs · diseño 36]: MISMA tarjeta que Dashboard y Gestión (icono en cuadro tintado, tonos brand · info · success · warning) */}
      <section aria-label="Indicadores de progreso" className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4">
        <KpiCard tone="brand" label="Exámenes resueltos" icon={Target} value={stats.totalQuizzes.toString()} footer={<span>{sessions.length} sesiones en el periodo</span>} />
        <KpiCard tone="info" label="Puntos totales" icon={Trophy} value={stats.totalPoints.toLocaleString("es-ES")} valueSuffix="pts" />
        <KpiCard tone="success" label="Precisión promedio" icon={Gauge} value={`${Math.round(stats.avgAccuracy * 100)}%`} footer={<Meter label="Precisión promedio" value={Math.round(stats.avgAccuracy * 100)} />} />
        <KpiCard tone="warning" label="Mejor precisión" icon={Award} value={`${Math.round(stats.bestAccuracy * 100)}%`} footer={<Meter label="Mejor precisión" value={Math.round(stats.bestAccuracy * 100)} />} />
      </section>

      {/* [Indicadores destacados · 2026-11-26 · diseño 36]: asimilación (vs media de la plataforma), ritmo oral y léxico consolidado — de la BD, sin cifras inventadas */}
      {progress && (
        <section aria-label="Indicadores destacados" className="grid gap-3 md:grid-cols-3">
          <div className="surface flex items-center gap-3 p-4">
            <Zap aria-hidden className="size-6 shrink-0 text-primary" />
            <div>
              <p className="title-overline text-muted-foreground">Velocidad de asimilación</p>
              <p className="text-sm font-semibold">{progress.assimilation ? `${progress.assimilation.deltaPct >= 0 ? "+" : ""}${progress.assimilation.deltaPct} % ${progress.assimilation.deltaPct >= 0 ? "por encima" : "por debajo"} de la media de la plataforma` : "Aún sin exámenes para comparar"}</p>
            </div>
          </div>
          <div className="surface flex items-center gap-3 p-4">
            <AudioLines aria-hidden className="size-6 shrink-0 text-primary" />
            <div>
              <p className="title-overline text-muted-foreground">Estabilidad prosódica</p>
              <p className="text-sm font-semibold">{progress.speech ? `Ritmo de ${progress.speech.wordsPerMinute} palabras/min · ${progress.speech.pausesPerAttempt} pausas por intento (${progress.speech.attempts} intentos)` : "Aún sin prácticas habladas"}</p>
            </div>
          </div>
          <div className="surface flex items-center gap-3 p-4">
            <CheckCircle2 aria-hidden className="size-6 shrink-0 text-primary" />
            <div>
              <p className="title-overline text-muted-foreground">Precisión léxica</p>
              <p className="text-sm font-semibold">{progress.lexical.consolidated.toLocaleString("es-ES")} vocablos consolidados de {progress.lexical.studying.toLocaleString("es-ES")} en estudio</p>
            </div>
          </div>
        </section>
      )}

      {/* [Curva evolutiva · diseño 36]: área con la precisión de cada examen + línea de media móvil (3) | leyenda en texto (no solo color) */}
      <section aria-labelledby="trend-h" className="surface space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="trend-h" className="title-section">Curva evolutiva de rendimiento</h2>
            <p className="type-meta text-muted-foreground">
              Eje X: fecha de cada examen resuelto · Eje Y: precisión (% de aciertos). Últimos {trend.length} exámenes.
            </p>
          </div>
          <ul className="flex flex-wrap gap-3 text-xs font-semibold" aria-label="Leyenda">
            <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-primary" /> Mi precisión</li>
            <li className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 border-t-2 border-dashed border-muted-foreground" /> Media móvil (3)</li>
          </ul>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 10, right: 16, left: 8, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} label={{ value: "Fecha del examen", position: "insideBottom", offset: -12, fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} label={{ value: "Precisión (%)", angle: -90, position: "insideLeft", fontSize: 11 }} />
              <Tooltip formatter={(value, name) => [`${value as number}%`, name === "avg" ? "Media móvil" : "Precisión"]} contentStyle={{ fontSize: 12 }} />
              {/* Relleno plano del color de marca (sin degradado) · `fillOpacity` 0.12 */}
              <Area type="monotone" dataKey="accuracy" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.12} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="avg" stroke="var(--muted-foreground)" strokeDasharray="5 4" strokeWidth={1.5} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {/* [Indicadores · diseño 36]: tres datos derivados del historial bajo la curva */}
        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
            <TrendingUp aria-hidden className="size-5 shrink-0 text-primary" />
            <div><dt className="title-overline text-muted-foreground">Variación del periodo</dt><dd className="text-sm font-semibold">{insights.delta >= 0 ? "+" : ""}{insights.delta} puntos de precisión</dd></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
            <CheckCircle2 aria-hidden className="size-5 shrink-0 text-primary" />
            <div><dt className="title-overline text-muted-foreground">Preguntas acertadas</dt><dd className="text-sm font-semibold">{insights.correct.toLocaleString("es-ES")} respuestas correctas</dd></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
            <Award aria-hidden className="size-5 shrink-0 text-primary" />
            <div><dt className="title-overline text-muted-foreground">Exámenes aprobados</dt><dd className="text-sm font-semibold">{insights.passed} de {stats.totalQuizzes} con ≥ 70 %</dd></div>
          </div>
        </dl>
      </section>

      {/* [Competencias + Matriz MCER · diseño 36]: dos columnas en escritorio | datos REALES de las sesiones (categoría y dificultad del examen) */}
      <section className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="surface p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="title-section">Competencias por destreza</h2>
              <p className="type-meta text-muted-foreground">Precisión por categoría de los exámenes resueltos.</p>
            </div>
            <span className="badge bg-tone-brand-soft text-tone-brand">Promedio {Math.round(overallAccuracy * 100)} %</span>
          </div>
          {/* [Destrezas canónicas · 2026-11-26 · diseño 36]: última nota EAD de cada destreza del examen de nivel (skill_scores) | barra = EAD / 210 */}
          {progress && progress.skills.length > 0 && (
            <ul aria-label="Competencias por destreza canónica" className="mb-5 grid gap-3 sm:grid-cols-2">
              {progress.skills.map((k) => (
                <li key={k.skill} className="rounded-xl border border-border p-3">
                  <p className="mb-1 flex justify-between gap-2 text-sm"><b>{SKILL_META[k.skill]?.label ?? k.skill}</b><span className="font-bold tabular-nums text-primary">{k.percent != null ? `${k.percent}%` : "—"}</span></p>
                  <Meter label={SKILL_META[k.skill]?.label ?? k.skill} value={Math.round(((k.ead ?? 0) / 210) * 100)} />
                  <p className="mt-0.5 type-meta text-muted-foreground">{k.ead != null ? `EAD ${k.ead}/210 · ${k.band ?? "—"}` : "Sin nota"} · {k.status === "validated" ? "validada" : "pendiente de revisión docente"} · {SKILL_META[k.skill]?.hint ?? ""}</p>
                </li>
              ))}
            </ul>
          )}
          {byCategory.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">Aún no hay datos suficientes.</p>
          ) : (
            <div className="grid items-center gap-5 md:grid-cols-[minmax(0,14rem)_1fr]">
              {/* Radar solo con 3+ destrezas (con menos no forma figura) | `role="img"` + aria-label: el detalle accesible está en las barras */}
              {byCategory.length >= 3 ? (
                <div className="h-56 w-full" role="img" aria-label="Radar de competencias por destreza">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={byCategory.map((c) => ({ k: categoryLabel(c.key), v: Math.round(c.accuracy * 100) }))} outerRadius="70%">
                      <PolarGrid />
                      <PolarAngleAxis dataKey="k" tick={{ fontSize: 10 }} />
                      <Radar dataKey="v" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.2} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              ) : <span className="hidden md:block" />}
              <ul className="flex flex-col gap-3">
                {byCategory.map((c) => {
                  const pct = Math.round(c.accuracy * 100);
                  return (
                    <li key={c.key}>
                      <p className="mb-1 flex justify-between text-sm"><b>{categoryLabel(c.key)}</b><span className="font-bold tabular-nums text-primary">{pct}%</span></p>
                      <Meter label={categoryLabel(c.key)} value={pct} />
                      <p className="mt-0.5 type-meta text-muted-foreground">{c.correct}/{c.total} preguntas correctas</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* [Matriz de niveles MCER · diseño 36]: una fila por banda (A1–A2 · B1–B2 · C1–C2) con su estado en TEXTO + icono (no solo color) */}
        <div className="surface p-5">
          <h2 className="title-section">Matriz de niveles MCER</h2>
          <p className="mb-4 type-meta text-muted-foreground">Precisión real según el nivel de dificultad de los exámenes resueltos.</p>
          <ol className="space-y-2">
            {(["easy", "medium", "hard"] as Difficulty[]).map((d) => {
              const row = byDifficulty.find((x) => x.key === d);
              const pct = row ? Math.round(row.accuracy * 100) : null;
              const [state, cls, Icon] = pct === null ? ["Sin exámenes", "text-muted-foreground", Lock] as const : pct >= 85 ? ["Dominado", "text-tone-success", CheckCircle2] as const : ["En curso", "text-tone-warning", CircleDashed] as const;
              return (
                <li key={d} className={`flex items-center gap-3 rounded-xl border border-border p-3 ${pct === null ? "opacity-70" : ""}`}>
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-tone-brand-soft text-xs font-extrabold text-tone-brand">{d === "easy" ? "A" : d === "medium" ? "B" : "C"}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{DIFFICULTY_LABEL[d]}</p>
                    <p className="type-meta text-muted-foreground">{row ? `${row.correct}/${row.total} preguntas correctas` : "Aún sin exámenes de esta banda"}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1 text-xs font-bold ${cls}`}><Icon aria-hidden className="size-4" /> {pct !== null ? `${pct}% · ` : ""}{state}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* [Matriz CEFR A1–C2 + insignias · 2026-11-26 · diseño 36]: horas de sus cursos por nivel, % y estado (texto + icono) · logros recientes y horas acreditadas */}
      {progress && (
        <section className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="surface p-5">
            <h2 className="title-section">Matriz de niveles CEFR</h2>
            <p className="mb-4 type-meta text-muted-foreground">Progreso acumulado de tus cursos por nivel y niveles certificados con el examen de las 4 destrezas.</p>
            <ol className="space-y-2">
              {progress.levels.map((l) => {
                const [state, cls, Icon] = levelState(l);
                return (
                  <li key={l.level} className={`flex items-center gap-3 rounded-xl border border-border p-3 ${l.courses === 0 && !l.certified ? "opacity-70" : ""}`}>
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-tone-brand-soft text-xs font-extrabold text-tone-brand">{l.level}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{l.courses ? `${l.hoursDone} de ${l.hours} h lectivas completadas` : "Aún sin cursos de este nivel"}</p>
                      <p className="type-meta text-muted-foreground">{l.courses ? `${l.completed} de ${l.courses} cursos terminados` : "—"}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-xs font-bold ${cls}`}><Icon aria-hidden className="size-4" /> {l.courses ? `${l.progress}% · ` : ""}{state}</span>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="surface space-y-4 p-5">
            <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
              <Hourglass aria-hidden className="size-6 shrink-0 text-primary" />
              <div>
                <p className="text-lg font-extrabold">{progress.levels.reduce((n, l) => n + l.hoursDone, 0)} horas lectivas acreditadas</p>
                <p className="type-meta text-muted-foreground">De {progress.levels.reduce((n, l) => n + l.hours, 0)} h de tus cursos · {progress.levels.reduce((n, l) => n + l.completed, 0)} cursos completados</p>
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="title-section">Insignias y validaciones recientes</h2>
                <span className="badge bg-muted text-muted-foreground">{progress.badges.total} en total</span>
              </div>
              {progress.badges.recent.length === 0 ? (
                <p className="type-meta text-muted-foreground">Aún no tienes insignias: completa exámenes, rachas y cursos para ganarlas.</p>
              ) : (
                <ul className="space-y-2">
                  {progress.badges.recent.map((b) => (
                    <li key={b.code} className="flex items-center gap-3 rounded-xl border border-border p-3">
                      <Award aria-hidden className="size-5 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1 font-semibold">{b.title}</span>
                      <time className="type-meta text-muted-foreground" dateTime={b.unlockedAt}>{new Date(b.unlockedAt).toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}</time>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {/* [Distribución accuracy]: bucketing global | [Patrón]: Bar Chart */}
      <section className="surface space-y-3 p-5">
        <h2 className="title-section">Distribución por rango de precisión</h2>
        <p className="type-meta text-muted-foreground">
          Eje X: rango de precisión · Eje Y: cantidad de quizzes que caen en cada rango.
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={distribution} margin={{ top: 10, right: 16, left: 8, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis
                dataKey="range"
                tick={{ fontSize: 12 }}
                label={{ value: "Rango de precisión", position: "insideBottom", offset: -12, fontSize: 11 }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12 }}
                label={{ value: "N.º de quizzes", angle: -90, position: "insideLeft", fontSize: 11 }}
              />
              <Tooltip contentStyle={{ fontSize: 12 }} formatter={(v) => [`${v as number}`, "Quizzes"]} />
              <Bar dataKey="quizzes" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* [Historial reciente]: tabla simple | [Patrón]: Composite */}
      <section className="surface p-5">
        <h2 className="title-section mb-3">Historial reciente</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b">
                <th className="py-2 pr-3 font-semibold">Fecha</th>
                <th className="py-2 pr-3 font-semibold">Aciertos</th>
                <th className="py-2 pr-3 font-semibold">Precisión</th>
                <th className="py-2 pr-3 font-semibold">Puntos</th>
              </tr>
            </thead>
            <tbody>
              {histRows.map((h) => (
                <tr key={h.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="py-2 pr-3">
                    {new Date(h.createdAt).toLocaleDateString("es-ES", {
                      year: "numeric",
                      month: "short",
                      day: "2-digit",
                    })}
                  </td>
                  <td className="py-2 pr-3">
                    {h.correctCount} / {h.totalQuestions}
                  </td>
                  <td className="py-2 pr-3 font-semibold">
                    {Math.round(h.accuracy * 100)}%
                  </td>
                  <td className="py-2 pr-3">{h.points.toLocaleString("es-ES")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* [Paginación]: 5 registros por página; visible siempre que haya datos | [Patrón]: Pager */}
        {history.length > 0 && (
          <nav className="mt-3 flex items-center justify-center gap-1.5" aria-label="Paginación historial">
            {Array.from({ length: histTotalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setHistPage(p)}
                aria-current={p === histPage ? "page" : undefined}
                className={
                  p === histPage
                    ? "min-w-8 px-2.5 py-1 rounded-lg bg-primary text-primary-foreground text-sm font-semibold"
                    : "min-w-8 px-2.5 py-1 rounded-lg border border-border bg-card text-sm hover:border-primary"
                }
              >
                {p}
              </button>
            ))}
          </nav>
        )}
      </section>

      {/* [Recomendación por destreza · 2026-11-26 · diseño 36]: la destreza con menor EAD → reforzarla y reevaluarla en el examen de nivel */}
      {(() => {
        const weak = progress?.skills.filter((k) => k.ead != null).sort((a, b) => (a.ead ?? 0) - (b.ead ?? 0))[0];
        return weak ? (
          <section className="surface flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <p className="mb-1 flex items-center gap-1.5 title-overline text-primary"><BookOpen aria-hidden className="size-4" /> Recomendación predictiva IA</p>
              <p className="font-semibold">Reforzar: {SKILL_META[weak.skill]?.label ?? weak.skill} (nivel {weak.level})</p>
              <p className="type-meta text-muted-foreground">Es tu destreza con menor puntuación (EAD {weak.ead}/210). Practica actividades de esta destreza y vuelve a evaluarla.</p>
            </div>
            <a href={`/evaluacion?level=${encodeURIComponent(weak.level)}`} className="btn btn-outline btn-sm shrink-0">Ir al examen de nivel</a>
          </section>
        ) : null;
      })()}

      {/* [Recomendaciones IA personalizadas]: derivadas de las materias con menor precisión real | [Patrón]: Data-Driven Recommendation */}
      {recommendations.length > 0 && (
        <section className="surface p-5">
          <p className="mb-1 flex items-center gap-1.5 title-overline text-primary"><Sparkles aria-hidden className="size-4" /> Recomendación predictiva IA</p>
          <h2 className="title-section mb-3 flex items-center gap-2"><Lightbulb aria-hidden className="size-5 text-primary" /> Recomendaciones IA personalizadas</h2>
          <div className="flex flex-col gap-3">
            {recommendations.map((r) => (
              <div
                key={r.category}
                className="flex items-center justify-between gap-3 rounded-lg border p-3"
              >
                <div>
                  <b className="text-sm">Refuerza {r.label}</b>
                  <p className="type-meta text-muted-foreground">
                    Precisión actual {Math.round(r.accuracy * 100)}% — practica más
                    prácticas de esta competencia para mejorar.
                  </p>
                </div>
                <Link
                  href={`/quiz?category=${r.category}`}
                  className="btn btn-outline btn-sm shrink-0"
                >
                  Ver exámenes
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
