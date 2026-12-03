import { Library, Lock, NotebookPen, Timer, Award, GraduationCap, Medal } from "lucide-react";
import { CARD_SIZES, Pagination, paginateCards } from "@/components/shared/Pagination"; // [2026-11-25]: paginador común
import type { ReactNode } from "react";
import { TintCard } from "@/components/shared/TintCard"; // [2026-11-22 · diseño 38]: tarjeta común de catálogo
import { RememberReturn } from "@/components/shared/RememberReturn"; // [2026-10-23 · 4.º pase]: el «Volver» de los formularios regresa a esta pestaña/filtros
import type { Metadata } from "next";
import Link from "next/link";
import { listQuizzes, getMySessionsHistory, getExamCatalog } from "@/lib/quiz-api";
import type { ExamCatalogItem } from "@/types/quiz";
import { LANGUAGES, LEVEL_OPTIONS, languageLabel, isLanguage } from "@/lib/languages";
import { totalMinutes } from "@/components/portal/quiz-format";
import { FilterPanel } from "@/components/admin/FilterPanel"; // [2026-11-26]: MISMO panel de filtros que Cursos, Recursos y Actividades
import { LanguageChips } from "@/components/shared/LanguageChips"; // [2026-11-26 · pedido del usuario]: idiomas como pills (Todos · EN Inglés · FR Francés…)

export const metadata: Metadata = {
  title: "Exámenes",
  description: "Exámenes finales de curso, de nivel y de práctica.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface SearchParams {
  page?: string;
  q?: string; // [2026-11-09]: búsqueda por título / curso
  language?: string;
  level?: string;
  kind?: string; // final | nivel | practica (vacío = todos)
  size?: string; // [2026-11-25]: tarjetas por página (CARD_SIZES)
}

// [KINDS · 2026-11-09]: el mismo texto sirve de opción del filtro y de etiqueta de la tarjeta
const KINDS = { final: "Final de curso", nivel: "Examen Nivel", practica: "Práctica" } as const;
type Kind = keyof typeof KINDS;
// [KIND_ICON · 2026-11-18]: icono de cada clase de examen en la cabecera teñida | `Record<Kind, ReactNode>` (TS): uno por clase, sin olvidar ninguno | [Patrón]: Lookup Table (elementos JSX constantes)
const KIND_ICON: Record<Kind, ReactNode> = { final: <GraduationCap className="size-6" />, nivel: <Medal className="size-6" />, practica: <NotebookPen className="size-6" /> };

// [ExamItem · 2026-11-09]: forma común de las tres clases de examen → una sola tarjeta para todas
interface ExamItem {
  key: string;
  kind: Kind;
  title: string;
  language: string | null;
  level: string | null;
  questions: number;
  minutes: number;
  certificate: boolean;
  locked: boolean;
  lockText?: string;
  progress?: number | null;
  status?: string; // «✓ Aprobado», «Completado · 80 %»…
  href: string;
  cta: string;
}

const fromCatalog = (e: ExamCatalogItem): ExamItem => ({
  key: e.quizId ?? `final:${e.courseId}`,
  kind: "final",
  title: e.courseTitle ?? e.title,
  language: e.language,
  level: e.cefrLevel,
  questions: e.questions,
  minutes: e.timeLimitMinutes,
  certificate: true,
  locked: e.locked,
  lockText: e.enrolled ? `Termina el curso al 100 % para desbloquearlo (vas en ${e.progress ?? 0} %).` : "Inscríbete en el curso y termínalo al 100 % para desbloquearlo.",
  progress: e.enrolled ? e.progress : null,
  status: e.passed ? "✓ Aprobado" : undefined,
  href: e.locked ? `/courses/${e.courseId}` : `/quiz/examen/curso/${e.courseId}`,
  cta: e.locked ? "Ir al curso" : e.passed ? "Ver resultado" : "Iniciar examen", // [2026-11-18]: mismo texto en los tres tipos
});

export default async function QuizListPage(props: { searchParams: Promise<SearchParams> }) {
  const sp = await props.searchParams;
  const language = isLanguage(sp.language) ? sp.language : "";
  const level = LEVEL_OPTIONS.some((l) => l.value === sp.level) ? sp.level! : "";
  const kind = (sp.kind && sp.kind in KINDS ? sp.kind : "") as Kind | "";
  const q = (sp.q ?? "").trim();

  // ponytail: práctica limitada a 50 (tope del backend); paginar en servidor si algún día hay más
  const [catalog, practice, sessions] = await Promise.all([
    getExamCatalog().catch(() => [] as ExamCatalogItem[]),
    listQuizzes({ limit: 50, language: language || undefined, search: q || undefined }).catch(() => null),
    getMySessionsHistory(100).catch(() => []),
  ]);

  const best: Record<string, number> = {};
  for (const s of sessions) if (s.status === "completed") best[s.quizId] = Math.max(best[s.quizId] ?? 0, Math.round(s.accuracy * 100));

  // [Nivel]: uno por idioma × nivel MCER (la IA lo genera al abrirlo); si ya existe, su estado sale del catálogo
  const levelDone = new Map(catalog.filter((e) => e.kind === "level").map((e) => [`${e.language}:${e.cefrLevel}`, e]));
  const levelItems: ExamItem[] = LANGUAGES.flatMap((l) =>
    LEVEL_OPTIONS.map((lv): ExamItem => {
      const e = levelDone.get(`${l.value}:${lv.value}`);
      return {
        key: `level:${l.value}:${lv.value}`,
        kind: "nivel",
        title: `Examen de nivel · ${l.label} ${lv.value}`,
        language: l.value,
        level: lv.value,
        questions: e?.questions ?? catalog[0]?.questions ?? 20,
        minutes: e?.timeLimitMinutes ?? 0,
        certificate: true,
        locked: false,
        status: e?.passed ? "✓ Aprobado" : undefined,
        href: `/evaluacion?language=${l.value}&level=${lv.value}`, // [2026-11-26 · RF-154]: convocatoria única con las 4 destrezas (Angular /evaluacion)
        cta: e?.passed ? "Ver resultado" : "Iniciar examen", // [2026-11-18]: «Presentar examen» → «Iniciar examen»
      };
    }),
  );
  const practiceItems: ExamItem[] = (practice?.data ?? []).map((p) => ({
    key: p.id,
    kind: "practica",
    title: p.title,
    language: p.language ?? null,
    level: null,
    questions: p.questionsCount,
    minutes: totalMinutes(p.timePerQuestionSeconds, p.questionsCount || 1),
    certificate: false,
    locked: false,
    status: best[p.id] !== undefined ? `Completado · ${best[p.id]} %` : undefined,
    href: `/quiz/${p.id}/play`, // [Fix 2026-11-11]: practicar = presentar el examen; /quiz/:id es la vista de Gestión (borrador · editar · publicar)
    cta: "Iniciar examen", // [2026-11-18]: siempre «Iniciar examen» (el «Completado · n %» ya lo dice la insignia)
  }));

  const needle = q.toLowerCase();
  const items = [...catalog.filter((e) => e.kind === "final").map(fromCatalog), ...levelItems, ...practiceItems].filter(
    (i) =>
      (!kind || i.kind === kind) &&
      (!language || i.language === language) &&
      (!level || i.level === level) &&
      (!needle || i.title.toLowerCase().includes(needle)),
  );
  // [2026-11-25]: 12/24/48 tarjetas por página (paginateCards, ?size=) → mismo paginador de Gestión
  const pg = paginateCards(items, sp.page, sp.size);
  const { page, pages } = pg;
  const shown = pg.rows;

  return (
    <div className="w-full space-y-5 py-4">
      <RememberReturn memo="exams" />
      <header>
        <h1 className="title-page">Exámenes</h1>
        <p className="mt-1 text-muted-foreground">
          Los exámenes <b>Final de curso</b> y <b>Examen Nivel</b> dan certificado; los de <b>Práctica</b> son para entrenar. {items.length} {items.length === 1 ? "examen" : "exámenes"}.
        </p>
      </header>

      {/* [2026-11-26 · pedido del usuario «¿para qué la sección Evaluación de destrezas?»]: sin enlace aparte → las tarjetas «Examen Nivel» abren la convocatoria de las 4 destrezas */}

      {/* [Filtros · 2026-11-26 · pedido del usuario]: FilterPanel común (Buscar · Tipo · Nivel · Filtrar/Limpiar) + idiomas como pills a todo el ancho
          · `hidden.language`: el idioma lo eligen las pills (enlaces que conservan el resto de filtros) | formulario GET → la URL guarda los filtros y funciona sin JS */}
      <FilterPanel
        label="Filtros de exámenes"
        clearHref="/quiz"
        hidden={{ language: language || undefined, size: sp.size }}
        search={{ name: "q", value: q, placeholder: "Título del examen o del curso" }}
        selects={[
          { name: "kind", label: "Tipo", value: kind, all: "Todos", options: (Object.keys(KINDS) as Kind[]).map((k) => ({ value: k, label: KINDS[k] })) },
          { name: "level", label: "Nivel", value: level, all: "Todos", options: LEVEL_OPTIONS.map((l) => ({ value: l.value, label: l.label })) },
        ]}
        chips={
          <LanguageChips
            fill
            active={language || undefined}
            hrefFor={(l) => ({ pathname: "/quiz", query: Object.fromEntries(Object.entries({ q, kind, level, language: l, size: sp.size }).filter(([, v]) => v)) as Record<string, string> })}
            allLabel="Todos"
            label="Idioma"
          />
        }
      />

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-3">
          <Library aria-hidden className="mx-auto size-10 text-tone-brand" />
          <h2 className="title-section">No hay exámenes con estos filtros</h2>
          <p className="text-muted-foreground">Prueba con otra búsqueda, idioma o tipo.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((i) => (
            // [Tarjeta teñida · 2026-11-18]: diseño ÚNICO de catálogo (tint-card, globals.css) → cabecera-diploma con el color del nivel (como Certificados), icono del tipo, cuerpo con datos y pie con la acción
            // [Diseño 38 · 2026-11-22]: <TintCard> común → portada con el icono del tipo y chips encima; nivel, idioma y título en el cuerpo; botón a todo el ancho
            <TintCard
              key={i.key}
              className={i.locked ? "opacity-80" : ""}
              level={i.level}
              language={i.language}
              icon={KIND_ICON[i.kind]}
              chips={[KINDS[i.kind], i.locked ? <><Lock aria-hidden className="size-3" /> Bloqueado</> : null]}
              title={i.title}
              foot={<Link href={i.href} className="btn btn-primary btn-sm">{i.cta}</Link>}
            >
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* [2026-11-18]: insignias en el tono de marca (sin verde) → mismo aspecto que Recursos y Actividades */}
                  {i.certificate && <span className="badge bg-tone-brand-soft text-tone-brand"><Award aria-hidden className="inline size-3.5" /> Certificado</span>}
                  {i.status && <span className="badge bg-tone-brand-soft text-tone-brand">{i.status}</span>}
                </div>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span><NotebookPen aria-hidden className="inline size-4 align-[-0.125em]" /> {i.questions} preguntas</span>
                  {i.minutes > 0 && <span><Timer aria-hidden className="inline size-4 align-[-0.125em]" /> {i.minutes} min</span>}
                </p>
                {i.locked && (
                  <>
                    <p className="text-sm">{i.lockText}</p>
                    {i.progress != null && (
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={i.progress} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del curso">
                        <div className="h-full bg-[var(--lvl)]" style={{ width: `${i.progress}%` }} />
                      </div>
                    )}
                  </>
                )}
            </TintCard>
          ))}
        </div>
      )}

      {/* [Paginación · 2026-11-25 · pedido del usuario]: MISMO paginador de las tablas de Gestión («Mostrar [12 ▾] de N exámenes registrados · Anterior · Siguiente») */}
      <Pagination page={page} pages={pages} total={pg.total} size={pg.size} pathname="/quiz" query={{ ...sp }} noun="exámenes registrados" sizes={CARD_SIZES} always />
    </div>
  );
}
