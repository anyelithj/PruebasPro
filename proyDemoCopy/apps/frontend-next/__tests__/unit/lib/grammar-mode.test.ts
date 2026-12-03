import { formulaTone } from "@/components/curriculum/ResourcePreview";
import { grammarModeOf, tableExamples } from "@/types/curriculum";
// [Spec grammarModeOf · 2026-11-23]: modalidad guardada o deducida de la oración (tabla «Corpus fonológico» de la regla gramatical)

describe("grammarModeOf", () => {
  it.each([
    ["I have a dog.", "affirmative"],
    ["Do you have a dog?", "interrogative"],
    ["She isn't an engineer.", "negative"],
    ["I do not like music.", "negative"],
    ["Я не знаю.", "negative"],
    ["Ich habe keinen Hund.", "negative"],
    ["我不喜欢。", "negative"],
    ["a European country", "affirmative"],
    ["Nothing is known.", "affirmative"], // «no» dentro de otra palabra no cuenta
  ])("%s → %s", (text, mode) => expect(grammarModeOf({ text })).toBe(mode));

  it("respeta la modalidad guardada por el docente", () => expect(grammarModeOf({ text: "Had I known…", mode: "inversion" })).toBe("inversion"));
});

// [Spec tableExamples · 2026-11-24]: 6 filas repartidas entre afirmativa, negativa e interrogativa (por turnos)
describe("tableExamples", () => {
  const ex = (text: string) => ({ text });
  it("reparte por turnos A · N · I hasta 6", () => {
    const list = ["A1.", "A2.", "A3.", "I don't 1.", "I don't 2.", "Q1?", "Q2?", "Q3?"].map(ex);
    expect(tableExamples(list).map((e) => e.text)).toEqual(["A1.", "I don't 1.", "Q1?", "A2.", "I don't 2.", "Q2?"]);
  });
  it("si falta una modalidad, completan las demás", () => {
    expect(tableExamples(["A1.", "A2.", "A3.", "A4.", "Q1?"].map(ex)).map((e) => e.text)).toEqual(["A1.", "Q1?", "A2.", "A3.", "A4."]);
  });
});

// [Spec formulaTone · 2026-11-24]: colores de la Cartilla por pieza de la fórmula
describe("formulaTone", () => {
  it.each([
    ["Sujeto", "text-tone-info"],
    ["verbo auxiliar (do/does)", "text-tone-warning"],
    ["not", "text-tone-danger"],
    ["verbo principal en forma base", "text-tone-success"],
    ["complemento (opcional)", "text-muted-foreground"],
    ["?", "text-tone-brand"],
  ])("%s → %s", (piece, tone) => expect(formulaTone(piece)).toBe(tone));
});
