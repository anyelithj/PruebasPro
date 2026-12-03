import { scoreWords, totalPrecision } from "@/components/curriculum/PronunciationLab";
// [Test scoreWords · 2026-11-22]: precisión del laboratorio de grabación (palabras reconocidas / palabras de la frase) | Jest

describe("scoreWords", () => {
  it("marca cada palabra reconocida sin importar signos ni mayúsculas", () => {
    expect(scoreWords("Ten men went to bed.", "ten men went to bad")).toEqual([
      { word: "Ten", ok: true },
      { word: "men", ok: true },
      { word: "went", ok: true },
      { word: "to", ok: true },
      { word: "bed.", ok: false },
    ]);
  });

  it("una palabra oída una vez no cuenta dos veces", () => {
    expect(scoreWords("to to", "to").map((r) => r.ok)).toEqual([true, false]);
  });
});

// [2026-11-24]: precisión total del laboratorio = media de los ejercicios grabados
describe("totalPrecision", () => {
  it("promedia y redondea; sin tomas → null", () => {
    expect(totalPrecision([{ pct: 17 }, { pct: 100 }])).toBe(59);
    expect(totalPrecision([])).toBeNull();
  });
});
