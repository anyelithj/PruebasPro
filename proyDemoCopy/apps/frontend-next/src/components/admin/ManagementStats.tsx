import { Anchor, Award, BookOpenCheck, CheckCircle2, FilePenLine, FolderTree, Gauge, GraduationCap, Languages, Layers, Library, LibraryBig, ShieldCheck, Sparkles, UsersRound } from "lucide-react"; // Iconos SVG (mismo set que el menú)
import { Meter, StatCard, StatGrid } from "@/components/portal/StatCard"; // [Reutilizar]: misma tarjeta KPI que Gestión → Usuarios y Exámenes (diseño docs/03)
import { listCoursesAdmin } from "@/lib/courses-api";
import { listTopicGroups } from "@/lib/curriculum-api";
import { ACTIVITY_TAB_KEYS, ACTIVITY_TABS, listActivities, type ActivityRow } from "@/lib/activities-api";
import { getExamManage, getIssuedCertificates } from "@/lib/quiz-api";
import { CEFR_LEVELS } from "@/lib/constants";
import type { CourseResponse } from "@/types/courses";
import type { TopicGroup } from "@/types/curriculum";
import type { ExamManageRow, IssuedCertificate } from "@/types/quiz";
// [ManagementStats · 2026-11-20]: fila de 4 tarjetas KPI encima de los filtros en Gestión → Cursos, Recursos, Actividades y Certificados
// MISMO diseño que Gestión → Exámenes (docs/03: cifra + sufijo + icono + pie con el desglose) · datos REALES de NestJS, sin filtros (visión global de la sección)
// [Tonos · 2026-11-22]: brand · info · success · warning en cada fila (como Usuarios y diseño 16.1)
// [Patrón]: Container (RSC async) + Presentational (StatCard) + funciones puras de resumen (testeables sin red) | [Principio]: SRP + DRY | [Paradigma]: Funcional + Declarativo
// [Fail-soft]: si la API no responde, la fila no se pinta y la tabla sigue funcionando (`try/catch` → null)

const nf = new Intl.NumberFormat("es"); // `Intl.NumberFormat` (ECMA-402): separador de miles
const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0); // 0–100 con un decimal | Función pura
const distinct = <T,>(xs: readonly T[]) => new Set(xs).size; // `Set` (ES2015): valores distintos
const Priority = ({ n }: { n: number }) => (n > 0 ? <span className="badge">Prioritario</span> : null); // Chip solo si hay pendientes

// ─── Cursos ───────────────────────────────────────────────────────────────
export function courseStats(cs: readonly CourseResponse[]) {
  const published = cs.filter((c) => c.isPublished);
  const free = published.filter((c) => c.isFree || Number(c.price) <= 0).length;
  return {
    published: published.length,
    free,
    paid: published.length - free,
    drafts: cs.length - published.length,
    students: cs.reduce((n, c) => n + (c.studentsCount ?? 0), 0), // `reduce` (ES5): suma de inscritos
    languages: distinct(published.map((c) => c.group)),
    levels: distinct(published.map((c) => c.category).filter((l) => (CEFR_LEVELS as readonly string[]).includes(l))),
  };
}

export async function CourseStatsCards() {
  let cs: CourseResponse[];
  try {
    // ponytail: una página de 100 (tope del DTO) = todos los cursos de hoy; con más de 100, pedir un GET /courses/stats agregado en NestJS
    cs = (await listCoursesAdmin({ limit: 100 })).data;
  } catch {
    return null;
  }
  const s = courseStats(cs);
  return (
    <StatGrid label="Resumen de cursos">
      <StatCard tone="brand" label="Cursos publicados" icon={Library} value={nf.format(s.published)} valueSuffix="activos" footer={<span>{nf.format(s.free)} gratuitos · {nf.format(s.paid)} de pago</span>} />
      <StatCard tone="info" label="Borradores" icon={FilePenLine} value={nf.format(s.drafts)} valueSuffix="por publicar" footer={<><span>Requieren revisión</span><Priority n={s.drafts} /></>} />
      <StatCard tone="success" label="Estudiantes inscritos" icon={UsersRound} value={nf.format(s.students)} valueSuffix="alumnos" footer={<span>En {nf.format(s.languages)} idiomas</span>} />
      <StatCard tone="warning" label="Cobertura MCER" icon={Layers} value={`${s.levels}/${CEFR_LEVELS.length}`} valueSuffix="niveles" footer={<><span>Niveles con cursos</span><Meter label="Cobertura MCER" value={pct(s.levels, CEFR_LEVELS.length)} /></>} />
    </StatGrid>
  );
}

// ─── Recursos ─────────────────────────────────────────────────────────────
export function resourceStats(gs: readonly TopicGroup[]) {
  const total = gs.reduce((n, g) => n + g.count, 0);
  const approved = gs.reduce((n, g) => n + g.approved, 0);
  return { total, approved, pending: total - approved, topics: gs.length, languages: distinct(gs.map((g) => g.language)), rate: pct(approved, total) };
}

export async function ResourceStatsCards() {
  let gs: TopicGroup[];
  try {
    // ponytail: /curriculum/by-topic devuelve como mucho 200 temas; con más, un GET de totales en NestJS
    gs = await listTopicGroups({});
  } catch {
    return null;
  }
  const s = resourceStats(gs);
  return (
    <StatGrid label="Resumen de recursos">
      <StatCard tone="brand" label="Recursos publicados" icon={CheckCircle2} value={nf.format(s.approved)} valueSuffix="fichas" footer={<span>De {nf.format(s.total)} en total</span>} />
      <StatCard tone="info" label="Pendientes de revisión" icon={FilePenLine} value={nf.format(s.pending)} valueSuffix="borradores" footer={<><span>Requieren revisión docente</span><Priority n={s.pending} /></>} />
      <StatCard tone="success" label="Temas" icon={FolderTree} value={nf.format(s.topics)} valueSuffix="temas" footer={<span>En {nf.format(s.languages)} idiomas</span>} />
      <StatCard tone="warning" label="Tasa de publicación" icon={Gauge} value={`${nf.format(s.rate)} %`} footer={<><span>Publicadas / total</span><Meter label="Tasa de publicación" value={s.rate} /></>} />
    </StatGrid>
  );
}

// ─── Actividades ──────────────────────────────────────────────────────────
export function activityStats(byTab: ReadonlyArray<readonly ActivityRow[]>) {
  const rows = byTab.flat(); // `flat` (ES2019): todas las secciones en una lista
  const published = rows.filter((r) => r.status === "published").length;
  return {
    total: rows.length,
    published,
    drafts: rows.filter((r) => r.status && r.status !== "published").length, // Borrador, en revisión o rechazada (secciones sin estado no cuentan)
    sections: byTab.filter((r) => r.length > 0).length,
    languages: distinct(rows.map((r) => r.language).filter(Boolean)),
  };
}

export async function ActivityStatsCards() {
  // `Promise.allSettled` (ES2020): una sección caída no tumba la fila (cuenta como vacía)
  const res = await Promise.allSettled(ACTIVITY_TAB_KEYS.map((tab) => listActivities(tab, "mine")));
  if (res.every((r) => r.status === "rejected")) return null;
  const s = activityStats(res.map((r) => (r.status === "fulfilled" ? r.value : [])));
  return (
    <StatGrid label="Resumen de actividades">
      <StatCard tone="brand" label="Actividades publicadas" icon={Sparkles} value={nf.format(s.published)} valueSuffix="activas" footer={<span>De {nf.format(s.total)} en total</span>} />
      <StatCard tone="info" label="Borradores" icon={FilePenLine} value={nf.format(s.drafts)} valueSuffix="por publicar" footer={<><span>Borrador o en revisión</span><Priority n={s.drafts} /></>} />
      <StatCard tone="success" label="Secciones con contenido" icon={LibraryBig} value={`${s.sections}/${ACTIVITY_TAB_KEYS.length}`} footer={<span>{ACTIVITY_TAB_KEYS.map((k) => ACTIVITY_TABS[k].label).join(" · ")}</span>} />
      <StatCard tone="warning" label="Idiomas cubiertos" icon={Languages} value={nf.format(s.languages)} valueSuffix="idiomas" footer={<span>Con al menos una actividad</span>} />
    </StatGrid>
  );
}

// ─── Certificados ─────────────────────────────────────────────────────────
export function certificateStats(certs: readonly IssuedCertificate[], exams: readonly ExamManageRow[]) {
  const issued = certs.filter((c) => c.status === "issued");
  const scores = issued.map((c) => c.examScore).filter((n): n is number => typeof n === "number");
  return {
    issued: issued.length,
    revoked: certs.length - issued.length,
    unanchored: issued.filter((c) => !c.anchorTxHash).length, // Sin hash de Sepolia todavía
    examsReady: exams.filter((e) => e.state === "ready").length,
    examsTotal: exams.length,
    passed: exams.reduce((n, e) => n + e.passed, 0),
    avgScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
  };
}

export async function CertificateStatsCards() {
  const [certs, exams] = await Promise.allSettled([getIssuedCertificates({}), getExamManage()]);
  if (certs.status === "rejected" && exams.status === "rejected") return null;
  const s = certificateStats(certs.status === "fulfilled" ? certs.value : [], exams.status === "fulfilled" ? exams.value : []);
  return (
    <StatGrid label="Resumen de certificados">
      <StatCard tone="brand" label="Certificados emitidos" icon={Award} value={nf.format(s.issued)} valueSuffix="vigentes" footer={<span>{nf.format(s.revoked)} revocados</span>} />
      <StatCard tone="info" label="Pendientes de anclaje" icon={Anchor} value={nf.format(s.unanchored)} valueSuffix="en cola" footer={<><span>Huella en Sepolia</span><Priority n={s.unanchored} /></>} />
      <StatCard tone="success" label="Exámenes finales listos" icon={BookOpenCheck} value={`${s.examsReady}/${s.examsTotal}`} valueSuffix="cursos" footer={<><span>Con examen generado</span><Meter label="Exámenes finales listos" value={pct(s.examsReady, s.examsTotal)} /></>} />
      <StatCard tone="warning" label="Alumnos aprobados" icon={GraduationCap} value={nf.format(s.passed)} valueSuffix="aptos" footer={<span className="inline-flex items-center gap-1.5"><ShieldCheck aria-hidden className="size-4 text-primary" />Nota media: {s.avgScore === null ? "—" : `${s.avgScore} %`}</span>} />
    </StatGrid>
  );
}
