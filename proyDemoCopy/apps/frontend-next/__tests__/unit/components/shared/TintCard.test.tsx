// [Test TintCard · 2026-11-22 · diseño 38]: portada con chips (tipo + idioma) e icono decorativo; cuerpo con nivel, idioma y título; pie con la acción
import { render, screen } from "@testing-library/react";
import { TintCard } from "@/components/shared/TintCard";

describe("TintCard", () => {
  it("pinta chips, nivel, idioma, título y pie; omite chips vacíos", () => {
    const { container } = render(
      <TintCard level="B1" language="en" icon="🎮" chips={["Juego", null]} title="Phrasal verbs" foot={<a href="/x" className="btn btn-primary btn-sm">Jugar</a>}>
        <p>Cuerpo</p>
      </TintCard>,
    );
    expect(screen.getByRole("heading", { name: "Phrasal verbs" })).toBeInTheDocument();
    expect(container.querySelectorAll(".tint-card-chips .tint-chip")).toHaveLength(2); // «Juego» + «EN»
    expect(screen.getByText("B1")).toHaveClass("tint-card-level");
    expect(screen.getByText("Inglés")).toBeInTheDocument();
    expect(container.querySelector(".tint-card-icon")).toHaveAttribute("aria-hidden");
    expect(screen.getByRole("link", { name: "Jugar" }).closest(".tint-card-foot")).not.toBeNull();
  });
});
