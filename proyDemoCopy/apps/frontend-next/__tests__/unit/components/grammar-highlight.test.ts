import { highlightSegments, keyTerms } from "@/components/curriculum/ResourcePreview";
import type { GrammarRuleContent } from "@/types/curriculum";
// [2026-11-26]: términos de la regla resaltados en la lectura (fórmula ∩ ejemplos) y «**…**» de la IA

describe("keyTerms / highlightSegments", () => {
  const rule = { title: "Shall", structure: "Sujeto + shall + verbo", explanationEs: "x", examples: [{ text: "You shall come to the party tonight.", translationEs: "Vendrás" }] } as unknown as GrammarRuleContent;
  it("toma solo las palabras de la fórmula que aparecen en los ejemplos", () => {
    expect(keyTerms(rule)).toEqual(["shall"]);
  });
  it("marca la palabra completa sin importar mayúsculas", () => {
    expect(highlightSegments("Shall we go? I shall.", ["shall"]).filter((s) => s.hit).map((s) => s.text)).toEqual(["Shall", "shall"]);
  });
  it("respeta los **…** de la IA", () => {
    expect(highlightSegments("You **have to** speak", [])).toEqual([{ text: "You ", hit: false }, { text: "have to", hit: true }, { text: " speak", hit: false }]);
  });
});

// [2026-11-27]: las palabras del título entre paréntesis se resaltan aunque no haya tablas (corpus = lectura)
describe("keyTerms · palabras nombradas en el título", () => {
  it("«(do, does, did)» + lectura sin tablas", () => {
    const rule = { title: "Los verbos auxiliares (do, does, did)", explanationEs: "x", examples: [], reading: { text: "She does her homework. Did you do it?" } } as unknown as GrammarRuleContent;
    expect(keyTerms(rule).sort()).toEqual(["did", "do", "does"]);
  });
});
