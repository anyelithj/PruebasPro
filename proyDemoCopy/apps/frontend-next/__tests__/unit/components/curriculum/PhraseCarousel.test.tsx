import { fireEvent, render, screen } from "@testing-library/react";
import { PhraseCarousel } from "@/components/curriculum/PhraseCarousel";
// [PhraseCarousel · 2026-11-22]: una frase a la vez; flechas circulares
jest.mock("@/components/language/IpaTextHost", () => ({ IpaTextHost: () => null }));

const phrases = [
  { id: "1", text: "Nice to meet you.", translationEs: "Encantado de conocerte." },
  { id: "2", text: "Where are you from?", translationEs: "¿De dónde eres?" },
];

describe("PhraseCarousel", () => {
  it("muestra la primera frase y avanza / retrocede en círculo", () => {
    render(<PhraseCarousel phrases={phrases} language="en" />);
    expect(screen.getByText("Nice to meet you.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Frase siguiente" }));
    expect(screen.getByText("Where are you from?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Frase siguiente" }));
    expect(screen.getByText("Nice to meet you.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Frase anterior" }));
    expect(screen.getByText("¿De dónde eres?")).toBeInTheDocument();
  });
});
