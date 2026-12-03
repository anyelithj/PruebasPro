import { structureParts } from "@/components/curriculum/ResourcePreview";
// [Test · 2026-11-23 · diseño 12]: la fórmula antigua (`structure`) se parte en piezas por « + » → toda regla muestra la fórmula por bloques | Jest

describe("structureParts", () => {
  it("parte por « + » y recorta espacios", () => {
    expect(structureParts("a/an + sustantivo singular").map((p) => p.pattern)).toEqual(["a/an", "sustantivo singular"]);
  });
  it("sin «+» → una sola pieza; vacío → ninguna", () => {
    expect(structureParts("the + noun + verb").length).toBe(3);
    expect(structureParts("Subject+verb")).toEqual([{ pattern: "Subject+verb" }]); // «+» sin espacios no parte (p. ej. «V+ing»)
    expect(structureParts(undefined)).toEqual([]);
  });
});
