import Link from "next/link";
import { QuizActions } from "./QuizActions";
import { DifficultyBadge } from "./DifficultyBadge";
import type { QuizListItem } from "@/types/quiz";
import { categoryLabel } from "@/lib/categories";
import { LANGUAGES, LEVEL_OPTIONS, languageLabel } from "@/lib/languages"; // [2026-10-27]: columna Idioma (las pestañas de idioma filtran esta tabla)
import type { ExamCatalogItem } from "@/types/quiz";
import { EXAM_KINDS } from "./QuizFilters";

// [PendingExam · 2026-11-26 · pedido del usuario «la tabla de Gestión no lista todos los exámenes de las tarjetas»]: examen que el catálogo de /quiz ofrece
//   pero que aún no existe en la BD (final de curso sin generar · nivel idioma × MCER sin generar) → fila «Sin generar» con su enlace de creación
export interface PendingExam { key: string; title: string; language: string; kind: "final" | "level"; href: string }

// [pendingExams]: MISMAS reglas que las tarjetas de /quiz (finales del catálogo sin quizId + nivel por idioma × MCER) menos lo ya generado
// [Patrón]: Specification (filtros de la tabla) | [Principio]: DRY + SSOT (catálogo de NestJS) | Función pura
export function pendingExams(catalog: ReadonlyArray<ExamCatalogItem>, generated: ReadonlyArray<QuizListItem>, f: { kind?: string; language?: string; search?: string } = {}): PendingExam[] {
  const levelDone = new Set([...catalog.filter((e) => e.kind === "level" && e.quizId), ...generated.filter((q) => q.kind === "level")].map((e) => `${e.language}:${e.cefrLevel}`)); // `Set` (ES2015)
  const finals: PendingExam[] = catalog
    .filter((e) => e.kind === "final" && !e.quizId && e.courseId)
    .map((e) => ({ key: `final:${e.courseId}`, title: `Final de curso · ${e.courseTitle ?? e.title}`, language: e.language, kind: "final", href: `/quiz/create?curso=${e.courseId}` }));
  const levels: PendingExam[] = LANGUAGES.flatMap((l) =>
    LEVEL_OPTIONS.filter((lv) => !levelDone.has(`${l.value}:${lv.value}`)).map((lv) => ({ key: `level:${l.value}:${lv.value}`, title: `Examen de nivel · ${l.label} ${lv.value}`, language: l.value, kind: "level" as const, href: `/evaluacion/gestion` })), // [2026-11-26]: el examen de nivel = convocatoria con las 4 destrezas → se configura con sus consignas
  );
  const q = f.search?.trim().toLowerCase();
  return [...finals, ...levels].filter((p) => (!f.kind || f.kind === p.kind) && (!f.language || f.language === p.language) && (!q || p.title.toLowerCase().includes(q)));
}

const kindLabel = (k?: string) => EXAM_KINDS.find((x) => x.value === (k ?? "practice"))?.label ?? "Práctica";

export function QuizAdminTable({ quizzes, pending = [] }: { quizzes: QuizListItem[]; pending?: ReadonlyArray<PendingExam> }) {
  return (
    <div className="rounded-xl border bg-card overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left border-b">
            <th className="py-3 px-4 font-semibold">Título</th>
            <th className="py-3 px-4 font-semibold">Tipo</th>
            <th className="py-3 px-4 font-semibold">Idioma</th>
            <th className="py-3 px-4 font-semibold">Categoría</th>
            <th className="py-3 px-4 font-semibold">Dificultad</th>
            <th className="py-3 px-4 font-semibold">Preguntas</th>
            <th className="py-3 px-4 font-semibold">Tiempo/preg</th>
            <th className="py-3 px-4 font-semibold">Estado</th>
            <th className="py-3 px-4 font-semibold">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {quizzes.length === 0 && pending.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-8 text-center text-muted-foreground">
                No hay exámenes registrados. Usa &quot;+ Crear examen&quot; arriba.
              </td>
            </tr>
          ) : (
            quizzes.map((q) => (
              <tr key={q.id} className="border-b last:border-0 hover:bg-muted/40">
                <td className="py-2 px-4 font-medium">
                  {/* [2026-10-31]: el título y «Ver» abren el detalle (borrador + preguntas) */}
                  <Link href={`/quiz/${q.id}`} className="text-primary hover:underline">{q.title}</Link>
                </td>
                <td className="py-2 px-4 whitespace-nowrap">{kindLabel(q.kind)}{q.cefrLevel ? ` · ${q.cefrLevel}` : ""}</td>
                <td className="py-2 px-4 whitespace-nowrap text-muted-foreground">{languageLabel(q.language)}</td>
                <td className="py-2 px-4 text-muted-foreground">
                  {categoryLabel(q.category)}
                </td>
                <td className="py-2 px-4">
                  <DifficultyBadge difficulty={q.difficulty} />
                </td>
                <td className="py-2 px-4 text-muted-foreground">{q.questionsCount ?? 0}</td>
                <td className="py-2 px-4 text-muted-foreground">{q.timePerQuestionSeconds}s</td>
                <td className="py-2 px-4">
                  {q.isPublished ? (
                    <span className="inline-flex items-center rounded-full bg-tone-brand-soft px-2.5 py-0.5 text-xs font-semibold text-tone-brand">
                      Publicado
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-tone-warning-soft px-2.5 py-0.5 text-xs font-semibold text-tone-warning">
                      Borrador
                    </span>
                  )}
                </td>
                <td className="py-2 px-4">
                  <QuizActions quizId={q.id} title={q.title} isPublished={q.isPublished} viewHref={`/quiz/${q.id}`} />
                </td>
              </tr>
            ))
          )}
          {/* [2026-11-26]: exámenes del catálogo aún sin generar (los mismos de las tarjetas) → «Generar» abre su creación (final) o lo genera la IA (nivel) */}
          {pending.map((p) => (
            <tr key={p.key} className="border-b last:border-0 hover:bg-muted/40">
              <td className="py-2 px-4 font-medium">{p.title}</td>
              <td className="py-2 px-4 whitespace-nowrap">{kindLabel(p.kind)}</td>
              <td className="py-2 px-4 whitespace-nowrap text-muted-foreground">{languageLabel(p.language)}</td>
              <td className="py-2 px-4 text-muted-foreground">—</td>
              <td className="py-2 px-4 text-muted-foreground">—</td>
              <td className="py-2 px-4 text-muted-foreground">—</td>
              <td className="py-2 px-4 text-muted-foreground">—</td>
              <td className="py-2 px-4"><span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">Sin generar</span></td>
              <td className="py-2 px-4">{/* `<a>` (no Link): /evaluacion es el remoto Angular (rewrite) → navegación completa */}
                <a href={p.href} className="btn btn-outline btn-sm" aria-label={`${p.kind === "level" ? "Configurar consignas" : "Generar"}: ${p.title}`}>{p.kind === "level" ? "Configurar" : "Generar"}</a></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
