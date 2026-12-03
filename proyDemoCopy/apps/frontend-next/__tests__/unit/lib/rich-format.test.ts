import { applyRichFormat, plainText } from "@/lib/rich-format";
// [Spec · RTE · 2026-11-30]: negrita sobre la selección, listas por línea (sin acumular marcas) y vista de una línea

describe("applyRichFormat / plainText", () => {
  it("pone negrita a la selección y la deja seleccionada", () => {
    expect(applyRichFormat("hola mundo", 5, 10, "bold")).toEqual({ text: "hola **mundo**", start: 7, end: 12 });
  });
  it("convierte las líneas tocadas en lista numerada sin duplicar marcas", () => {
    expect(applyRichFormat("- uno\ndos", 0, 8, "number").text).toBe("1. uno\n2. dos");
  });
  it("plainText quita las marcas de Markdown", () => {
    expect(plainText("## Aviso\n- **Lunes** cerrado")).toBe("Aviso · Lunes cerrado");
  });
});
