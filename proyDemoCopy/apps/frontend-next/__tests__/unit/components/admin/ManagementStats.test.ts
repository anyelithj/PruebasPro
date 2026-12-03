// [Test · ManagementStats · 2026-11-20]: resúmenes de las tarjetas KPI de Gestión (funciones puras, sin red) | [Patrón]: AAA
import { activityStats, certificateStats, courseStats, resourceStats } from "@/components/admin/ManagementStats";
import type { CourseResponse } from "@/types/courses";
import type { TopicGroup } from "@/types/curriculum";
import type { ActivityRow } from "@/lib/activities-api";
import type { ExamManageRow, IssuedCertificate } from "@/types/quiz";

const course = (p: Partial<CourseResponse>) => ({ isPublished: true, isFree: true, price: 0, studentsCount: 0, group: "EN", category: "A1", ...p }) as CourseResponse;

describe("ManagementStats", () => {
  it("cursos: publicados, gratis/pago, borradores, alumnos, idiomas y niveles MCER", () => {
    const s = courseStats([course({ studentsCount: 3 }), course({ isFree: false, price: 50, group: "FR", category: "B1" }), course({ isPublished: false, category: "C2" })]);
    expect(s).toEqual({ published: 2, free: 1, paid: 1, drafts: 1, students: 3, languages: 2, levels: 2 });
  });
  it("recursos: totales y tasa de publicación", () => {
    const g = (count: number, approved: number, language = "en") => ({ count, approved, language }) as TopicGroup;
    expect(resourceStats([g(4, 3), g(6, 2, "fr")])).toEqual({ total: 10, approved: 5, pending: 5, topics: 2, languages: 2, rate: 50 });
    expect(resourceStats([]).rate).toBe(0); // Sin datos → 0, nunca NaN
  });
  it("actividades: secciones sin estado no cuentan como borrador", () => {
    const r = (status?: string, language: string | null = "en") => ({ status, language }) as ActivityRow;
    const s = activityStats([[r("published"), r("draft", "fr")], [], [r(undefined, null)]]);
    expect(s).toEqual({ total: 3, published: 1, drafts: 1, sections: 2, languages: 2 });
  });
  it("certificados: vigentes, revocados, sin anclar, exámenes listos y nota media", () => {
    const c = (p: Partial<IssuedCertificate>) => ({ status: "issued", examScore: null, anchorTxHash: "0x1", ...p }) as IssuedCertificate;
    const e = (state: ExamManageRow["state"], passed: number) => ({ state, passed }) as ExamManageRow;
    const s = certificateStats([c({ examScore: 80 }), c({ examScore: 90, anchorTxHash: null }), c({ status: "revoked" })], [e("ready", 4), e("missing", 0)]);
    expect(s).toEqual({ issued: 2, revoked: 1, unanchored: 1, examsReady: 1, examsTotal: 2, passed: 4, avgScore: 85 });
  });
});
