import { appliedFilters } from "@/components/admin/FilterPanel";
// [Test · 2026-11-19]: chips «Filtros aplicados» de FilterPanel → etiqueta legible y enlace que quita SOLO ese filtro (conserva la pestaña)

describe("appliedFilters", () => {
  const items = appliedFilters({
    clearHref: { pathname: "/admin/users", query: { tab: "examenes" } },
    hidden: { tab: "examenes", language: "fr" },
    search: { value: "dalf", placeholder: "" },
    selects: [
      { name: "status", label: "Estado", value: "published", all: "Todos", options: [{ value: "published", label: "Publicado" }] },
      { name: "difficulty", label: "Nivel", value: undefined, all: "Todos", options: [] },
    ],
  });

  it("solo los filtros con valor, con su texto visible", () => {
    expect(items.map((i) => `${i.label}: ${i.value}`)).toEqual(["Buscar: dalf", "Idioma: Francés", "Estado: Publicado"]);
  });

  it("quitar un chip conserva el resto y la pestaña", () => {
    const href = items.find((i) => i.name === "language")!.href;
    const q = new URL(href, "http://x").searchParams;
    expect(new URL(href, "http://x").pathname).toBe("/admin/users");
    expect([q.get("tab"), q.get("language"), q.get("search"), q.get("status")]).toEqual(["examenes", null, "dalf", "published"]);
  });

  it("sin filtros → sin chips", () => {
    expect(appliedFilters({ clearHref: "/admin/courses" })).toEqual([]);
  });
});
