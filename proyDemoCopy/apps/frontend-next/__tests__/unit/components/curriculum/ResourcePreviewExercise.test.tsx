// [Test · ResourcePreview · ejercicio · 2026-11-18]: el estudiante RESUELVE el ejercicio (radios + «Comprobar»); Gestión ve la clave marcada
// `render`/`screen`/`fireEvent` (Testing Library): DOM accesible · `describe`/`it`/`expect` (Jest) | [Patrón]: AAA (Arrange · Act · Assert)
import { fireEvent, render, screen } from "@testing-library/react";
import { ResourcePreview } from "@/components/curriculum/ResourcePreview";

// Opción múltiple con una sola correcta → radios
const mc = { type: "multiple_choice", prompt: "Ich ___ ein Buch kaufen.", options: ["können", "müssen", "wollen"], answerKey: ["wollen"] };

describe("ResourcePreview · ejercicio", () => {
  it("con hideAnswers muestra radios sin la solución y corrige al pulsar «Comprobar»", () => {
    render(<ResourcePreview kind="exercise" content={mc} hideAnswers />);
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.queryByText(/Solución/)).toBeNull(); // La clave no está a la vista
    expect(screen.getByRole("button", { name: "Comprobar" })).toBeDisabled(); // Sin respuesta no se comprueba
    fireEvent.click(screen.getByLabelText("müssen"));
    fireEvent.click(screen.getByRole("button", { name: "Comprobar" }));
    expect(screen.getByRole("status")).toHaveTextContent("✗ Incorrecto");
    expect(screen.getByRole("status")).toHaveTextContent("Solución: wollen");
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    fireEvent.click(screen.getByLabelText("wollen"));
    fireEvent.click(screen.getByRole("button", { name: "Comprobar" }));
    expect(screen.getByRole("status")).toHaveTextContent("✓ ¡Correcto!");
  });

  it("completar: campo de texto que acepta la respuesta sin importar mayúsculas", () => {
    render(<ResourcePreview kind="exercise" content={{ type: "fill_blank", prompt: "I ___ a student.", answerKey: ["am"] }} hideAnswers />);
    fireEvent.change(screen.getByLabelText("Tu respuesta"), { target: { value: " Am. " } });
    fireEvent.click(screen.getByRole("button", { name: "Comprobar" }));
    expect(screen.getByRole("status")).toHaveTextContent("✓ ¡Correcto!");
  });

  it("sin hideAnswers (Gestión) marca la correcta y no hay formulario", () => {
    render(<ResourcePreview kind="exercise" content={mc} />);
    expect(screen.getByText(/✓ wollen/)).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
  });
});
