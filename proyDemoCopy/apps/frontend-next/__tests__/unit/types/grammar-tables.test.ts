import { exampleTables, expandAnswers, VISIBLE_TABLES, type GrammarExample } from "@/types/curriculum";
import { CARD_PAGE_SIZE, paginateCards } from "@/components/shared/Pagination";
// [2026-11-25]: tablas de la regla gramatical (7 tipos de oración por tabla, en orden canónico) y paginación de catálogos de tarjetas | Jest

const row = (set: number, mode: GrammarExample["mode"], text = `${set}-${mode}`): GrammarExample => ({ text, translationEs: "t", mode, set });

describe("exampleTables", () => {
  it("agrupa por tabla y ordena afirmativa → negativa → interrogativa → respuestas", () => {
    const tables = exampleTables([row(1, "long_no"), row(1, "affirmative"), row(1, "short_yes"), row(1, "interrogative"), row(1, "negative"), row(1, "short_no"), row(1, "long_yes"), row(2, "affirmative")])!;
    expect(tables).toHaveLength(2);
    expect(tables[0].map((e) => e.mode)).toEqual(["affirmative", "negative", "interrogative", "short_yes", "short_no", "long_yes", "long_no"]);
  });
  it("sin `set` (reglas antiguas) → null", () => {
    expect(exampleTables([{ text: "I am", translationEs: "Soy" }])).toBeNull();
  });
  it("muestra 6 tablas en la página", () => {
    expect(VISIBLE_TABLES).toBe(6);
  });
});

describe("paginateCards", () => {
  it("12 tarjetas por página y página fuera de rango → la última", () => {
    const rows = Array.from({ length: 30 }, (_, i) => i);
    expect(CARD_PAGE_SIZE).toBe(12);
    expect(paginateCards(rows, "2").rows).toEqual(rows.slice(12, 24));
    expect(paginateCards(rows, "9")).toMatchObject({ page: 3, pages: 3, total: 30 });
  });
});

describe("expandAnswers", () => {
  it("pregunta antigua con respuestas → filas corta/larga positiva o negativa en la misma tabla", () => {
    const rows = expandAnswers([{ text: "Do you play?", translationEs: "¿Juegas?", mode: "interrogative", set: 2, shortAnswer: "No, I don't.", longAnswer: "Yes, I play soccer." }]);
    expect(rows.map((r) => r.mode)).toEqual(["interrogative", "short_no", "long_yes"]);
    expect(rows.every((r) => r.set === 2)).toBe(true);
    expect(rows[0].shortAnswer).toBeUndefined();
  });
});
