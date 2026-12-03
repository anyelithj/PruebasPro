// [Test · Pricing · 2026-11-20]: tres planes del diseño (Comunidad · PRO destacado · Cátedra) y lo NO incluido anunciado en texto (no solo el tachado)
import { render, screen } from "@testing-library/react";
import { getDictionary } from "@aula/shared-i18n";
import { Pricing } from "@/components/landing/Pricing";

describe("Pricing", () => {
  it("pinta los 3 planes con precio, CTA y exclusiones accesibles", () => {
    render(<Pricing l={getDictionary("es").landing} />);
    for (const name of ["Plan Comunidad", "Plan Académico PRO", "Plan Cátedra"]) expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    expect(screen.getByText("$49.000 COP")).toBeInTheDocument();
    expect(screen.getByText("Recomendado Cátedra")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Comenzar gratis" })).toHaveAttribute("href", "/register?plan=free");
    expect(screen.getAllByText("No incluido:", { exact: false })).toHaveLength(2);
  });
});
