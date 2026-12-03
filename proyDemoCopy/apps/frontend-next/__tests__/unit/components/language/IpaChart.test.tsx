// [Test IpaChart · 2026-11-27]: el alfabeto de Recursos › Pronunciación usa el MISMO diseño de tarjetas en francés que en inglés
// (antes el francés salía como tarjeta genérica) | [Patrón]: Component Test | [Principio]: Determinista (datos de config/ipa-chart)
import { render, screen } from "@testing-library/react";
import { IpaChart } from "@/components/language/IpaChart";

jest.mock("@/components/curriculum/SpeakButton", () => ({ SpeakButton: () => null })); // El audio no es parte de esta prueba

describe("IpaChart", () => {
  it("francés: título del idioma y la tarjeta /ɑ̃/ abre su ficha de fonema", () => {
    render(<IpaChart language="fr" />);
    expect(screen.getByRole("heading", { name: "Alfabeto fonético del francés (IPA)" })).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Ver el sonido \/ɑ̃\/ \(temps\)/ });
    expect(link.getAttribute("href")).toBe(`/resources/fonema?${new URLSearchParams({ language: "fr", p: "ɑ̃" })}`);
  });

  it("inglés sigue siendo el predeterminado", () => {
    render(<IpaChart />);
    expect(screen.getByRole("heading", { name: "Alfabeto fonético del inglés (IPA)" })).toBeInTheDocument();
  });
});
