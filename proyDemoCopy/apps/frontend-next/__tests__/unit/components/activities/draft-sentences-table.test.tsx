import { fireEvent, render, screen } from "@testing-library/react";
import { DraftSentencesTable } from "@/components/reading/DraftSentencesTable";
// [Test DraftSentencesTable · 2026-11-22]: la tabla es el ÚNICO editor del texto de Lectura/Dictado → añadir frase, eliminar párrafo y aviso del mínimo del dictado
// [Patrón]: Testing Library (consultas por rol y nombre accesible, como un usuario) | Jest

const P1 = "One. Two. Three.";
const P2 = "Four. Five.";

// [2026-11-23]: cada frase consulta IPA y traducción (POST /api/vocabulary/lookup) → `fetch` simulado (jsdom no lo trae)
const lookup = { data: { result: { ipa: "wʌn", ipa_uk: "wʌn", translation: { translation: "Uno." } } } };
beforeEach(() => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(lookup) })) as unknown as typeof fetch;
});

describe("DraftSentencesTable", () => {
  it("muestra la IPA y la traducción de la frase al generar (sin esperar a crear)", async () => {
    render(<DraftSentencesTable paragraphs={["One."]} language="en" onChange={() => undefined} />);
    expect(await screen.findByText("/wʌn/")).toBeInTheDocument();
    expect(screen.getByText("Uno.")).toBeInTheDocument();
  });

  it("muestra cada párrafo con su conteo y avisa lo que falta para el dictado", () => {
    render(<DraftSentencesTable paragraphs={[P1, P2]} language="en" minSentences={5} onChange={() => undefined} />);
    expect(screen.getByRole("heading", { name: /Párrafo 1 · 3 frases configuradas/ })).toBeInTheDocument(); // [2026-11-24]: mismo diseño que el editor (h3 por párrafo)
    expect(screen.getByText("Faltan 2 para el dictado")).toBeInTheDocument();
    expect(screen.getByText("Faltan 3 para el dictado")).toBeInTheDocument();
  });

  it("«Eliminar: párrafo 2» quita el párrafo entero", () => {
    const onChange = jest.fn();
    render(<DraftSentencesTable paragraphs={[P1, P2]} language="en" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar: párrafo 2" }));
    expect(onChange).toHaveBeenCalledWith([P1]);
  });

  it("«Añadir frase» agrega la frase al final de su párrafo", () => {
    const onChange = jest.fn();
    render(<DraftSentencesTable paragraphs={[P1, P2]} language="en" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Añadir frase: párrafo 2" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Frase 2.3" }), { target: { value: "Six." } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar: frase 2.3" }));
    expect(onChange).toHaveBeenCalledWith([P1, "Four. Five. Six."]);
  });
});
