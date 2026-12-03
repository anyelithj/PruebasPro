import { articulation } from "@/lib/ipa-articulation";
// [ipa-articulation · 2026-11-22]: rasgos del AFI → instrucciones de boca, lengua, labios y cuerdas vocales

describe("articulation", () => {
  it("vocal media abierta anterior /e/ → boca medio cerrada, lengua adelantada, labios estirados", () => {
    const a = articulation("e")!;
    expect(a.kind).toBe("vocal");
    expect(a.rows.find((r) => r.part === "Lengua")?.text).toMatch(/Adelantada/);
    expect(a.rows.find((r) => r.part === "Labios")?.text).toMatch(/Estirados/);
  });
  it("vocal larga y redondeada /uː/", () => {
    const a = articulation("uː")!;
    expect(a.label).toMatch(/redondeada.*larga/);
    expect(a.rows.find((r) => r.part === "Duración")?.text).toMatch(/Larga/);
  });
  it("vocal nasal francesa /ɑ̃/", () => expect(articulation("ɑ̃")!.label).toMatch(/nasal/));
  it("diptongo /aɪ/", () => expect(articulation("aɪ")!.kind).toBe("diptongo"));
  it("consonante /θ/ sorda dental", () => {
    const a = articulation("θ")!;
    expect(a.label).toBe("Consonante fricativa dental sorda");
    expect(a.rows.find((r) => r.part === "Cuerdas vocales")?.text).toMatch(/No vibran/);
  });
  it("africada /dʒ/ sonora", () => expect(articulation("dʒ")!.label).toBe("Consonante africada postalveolar sonora"));
  it("símbolo desconocido → null", () => expect(articulation("☃")).toBeNull());
});
