import { getDictionary } from "@aula/shared-i18n";
import { seniority } from "@/app/(portal)/profile/edit/ProfileOverview";
// [Test seniority · 2026-11-22 · diseño 1.1]: «Antigüedad» = años y meses desde el alta (un mes en curso no cuenta) | Jest

const p = getDictionary("es").profile;
const now = new Date(2026, 10, 22); // 22-nov-2026

describe("seniority", () => {
  it("años y meses", () => expect(seniority(new Date(2024, 4, 3), p, now)).toBe("2 año(s) · 6 mes(es)"));
  it("solo años exactos", () => expect(seniority(new Date(2025, 10, 1), p, now)).toBe("1 año(s)"));
  it("recién creada → 0 meses", () => expect(seniority(new Date(2026, 10, 20), p, now)).toBe("0 mes(es)"));
});
