// [Test sentenceParts · 2026-11-25]: fórmula por colores de la Cartilla a partir de las oraciones de la BD
import { formulaPieces, sentenceParts } from "@/lib/sentence-parts";
import { exampleTables } from "@/types/curriculum";

const roles = (t: string) => sentenceParts(t, "en")!.filter((p) => p.role !== "punct").map((p) => `${p.text}:${p.role}`);

describe("sentenceParts", () => {
  it("afirmativa: sujeto + auxiliares + verbo -ing + complemento", () => {
    expect(roles("I have been studying for two hours.")).toEqual(["I:subject", "have:aux", "been:aux", "studying:verb", "for:adverb", "two:other", "hours:other"]);
  });
  it("negativa con contracción: hasn't → has + n't", () => {
    expect(roles("She hasn't been working.")).toEqual(["She:subject", "has:aux", "n't:neg", "been:aux", "working:verb"]);
  });
  it("pregunta con wh y auxiliar al inicio", () => {
    expect(roles("How long have you been waiting?")).toEqual(["How:wh", "long:wh", "have:aux", "you:subject", "been:aux", "waiting:verb"]);
  });
  it("grupo nominal como sujeto", () => {
    expect(roles("The street is wet.").slice(0, 3)).toEqual(["The:subject", "street:subject", "is:aux"]);
  });
  it("idioma sin heurística (ruso) → null", () => {
    expect(sentenceParts("Я учу русский.", "ru")).toBeNull();
  });
  // [2026-11-30]: alemán, francés y español también se colorean (antes solo inglés → «no pinta las fórmulas»)
  it("alemán: sujeto + verbo + negación; pregunta sin auxiliar", () => {
    const de = (t: string) => sentenceParts(t, "de")!.filter((p) => p.role !== "punct").map((p) => `${p.text}:${p.role}`);
    expect(de("Ich esse heute nicht das Brot.")).toEqual(["Ich:subject", "esse:verb", "heute:adverb", "nicht:neg", "das:other", "Brot:other"]);
    expect(de("Isst du das Brot?").slice(0, 2)).toEqual(["Isst:verb", "du:subject"]);
  });
  it("español sin sujeto y francés con elisión", () => {
    expect(sentenceParts("No como carne.", "es")!.map((p) => p.role)).toEqual(["neg", "verb", "other", "punct"]);
    expect(sentenceParts("Je n'aime pas le café.", "fr")!.slice(0, 4).map((p) => `${p.text}:${p.role}`)).toEqual(["Je:subject", "n':neg", "aime:verb", "pas:neg"]);
  });
});

describe("formulaPieces", () => {
  it("une el complemento y conserva el «?»", () => {
    const f = formulaPieces(sentenceParts("Have you been playing soccer?", "en")!);
    expect(f.map((p) => p.label)).toEqual(["verbo auxiliar", "Pronombre sujeto", "verbo auxiliar", "verbo principal en -ing", "complemento", "?"]);
  });
});

// [exampleTables · 2026-11-25]: N tablas por `set`; reglas antiguas sin `set` → null (tabla única)
describe("exampleTables", () => {
  it("agrupa por set en orden y deja los sin número al final", () => {
    const t = exampleTables([{ set: 2, text: "c" }, { set: 1, text: "a" }, { set: 1, text: "b" }, { text: "z" }] as { set?: number; text: string }[]);
    expect(t!.map((g) => g.map((e) => e.text))).toEqual([["a", "b"], ["c"], ["z"]]);
  });
  it("sin set → null", () => {
    expect(exampleTables([{ text: "a" }] as { set?: number; text: string }[])).toBeNull();
  });
});
