// [Spec pendingExams · 2026-11-26 · pedido del usuario «la tabla de Gestión no lista todos los exámenes de las tarjetas»]
// Finales sin generar + niveles idioma × MCER sin generar, con los filtros de la tabla (tipo, idioma, búsqueda)
import { pendingExams } from "@/components/quiz/QuizAdminTable";
import type { ExamCatalogItem, QuizListItem } from "@/types/quiz";

const item = (over: Partial<ExamCatalogItem>): ExamCatalogItem => ({ quizId: null, kind: "final", title: "Final", cefrLevel: null, language: "en", courseId: "c1", courseTitle: "Inglés A1 · Gramática", courseSlug: null, questions: 10, timeLimitMinutes: 30, passScore: 70, progress: null, enrolled: false, ...over }) as ExamCatalogItem;

test("finales sin quizId y niveles no generados; los ya generados no salen", () => {
  const catalog = [item({}), item({ quizId: "q1", courseId: "c2" }), item({ kind: "level", quizId: "q2", language: "en", cefrLevel: "A1" })];
  const generated = [{ id: "q3", kind: "level", language: "fr", cefrLevel: "B2" } as unknown as QuizListItem];
  const all = pendingExams(catalog, generated);
  expect(all.filter((p) => p.kind === "final").map((p) => p.key)).toEqual(["final:c1"]);
  expect(all.some((p) => p.key === "level:en:A1")).toBe(false);
  expect(all.some((p) => p.key === "level:fr:B2")).toBe(false);
  expect(all.some((p) => p.key === "level:en:A2")).toBe(true);
});

test("respeta los filtros Tipo, Idioma y búsqueda", () => {
  const rows = pendingExams([item({})], [], { kind: "level", language: "de", search: "c1" });
  expect(rows.map((p) => p.key)).toEqual(["level:de:C1"]);
  expect(pendingExams([item({})], [], { kind: "practice" })).toEqual([]);
});
