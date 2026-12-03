// [Test · Ficha de gramática completa · 2026-11-20]: diseño docs/12 — foco pedagógico, fórmula en dos partes, estructuras, corpus con modalidad y reactivos
// Una regla antigua (sin bloques nuevos) no pinta bloques vacíos | `render`/`screen` (Testing Library) | [Patrón]: AAA
import { render, screen } from "@testing-library/react";
import { ResourcePreview } from "@/components/curriculum/ResourcePreview";

const full = {
  title: "Mixed conditionals",
  explanationEs: "Pasado irreal con resultado presente.",
  descriptor: "Descriptor #108.4",
  interference: { incorrect: "If I would have studied medicine…", correct: "If I had studied medicine…", mnemonic: "No would in the if clause" },
  formula: { pattern: "Past [V3] ➔ Present [V1]", parts: [{ label: "Prótasis", tense: "Past Perfect", pattern: "IF + had + V3" }, { label: "Apódosis", pattern: "would + V1" }] },
  forms: { negative: { pattern: "If + hadn't + V3", example: "If we hadn't missed the flight…", reality: "We are stuck." } },
  examples: [{ text: "If he hadn't lost it, he wouldn't be here.", translationEs: "Si no lo hubiera perdido…", ipa: "ɪf hiː", mode: "negative", note: "Reducción" }],
  items: [{ type: "Cloze", difficulty: "C1.1", prompt: "If the architect ___ (foresee)…", distractors: ["would foresee"], answer: "had foreseen" }],
};

describe("GrammarRuleSheet", () => {
  it("pinta todos los bloques del diseño con los datos guardados", () => {
    render(<ResourcePreview kind="grammar_rule" content={full} level="C1" />);
    expect(screen.getByText(/Competencia operativa CEFR \/ MCER C1/)).toBeInTheDocument();
    expect(screen.getByText("Descriptor #108.4")).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Foco pedagógico crítico" })).toHaveTextContent("Error");
    expect(screen.queryByText("IF + had + V3")).toBeNull(); // [2026-11-26 · pedido del usuario]: sin el bloque «Fórmula canónica maestra»
    expect(screen.getByRole("region", { name: "Estructura negativa" })).toHaveTextContent("Realidad actual: We are stuck.");
    expect(screen.getByRole("table")).toHaveTextContent("Negativa");
    expect(screen.getByText("/ɪf hiː/")).toBeInTheDocument();
    expect(screen.getByText("Clave: had foreseen")).toBeInTheDocument();
  });

  it("regla antigua: afirmativa desde la fórmula y sin bloques vacíos", () => {
    render(<ResourcePreview kind="grammar_rule" content={{ title: "a / an", explanationEs: "Según el sonido.", structure: "a + consonante", examples: [{ text: "a book", translationEs: "un libro", ipa: "ə bʊk" }] }} />);
    expect(screen.getByRole("region", { name: "Estructura afirmativa" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Foco pedagógico crítico" })).toBeNull();
    expect(screen.queryByText(/reactivos LMS/)).toBeNull();
  });
});
