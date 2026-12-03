// [DraftEditor · Poliglota · 2026-11-27]: filas en parejas — «Tipo» como botones de opción (no un select más) y cada idioma con su campo
// [Patrón]: Component Test (jsdom) | [Principio]: Determinista
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DraftEditor } from "@/components/activities/DraftEditor";
import { ACTIVITY_KINDS } from "@/lib/activity-kinds";

jest.mock("@/components/curriculum/ContentEditor", () => ({ VisualAid: () => <div data-testid="visual" /> })); // El selector de emoji no es parte de esta prueba

describe("DraftEditor · Poliglota (pairs)", () => {
  it("«Tipo» es un grupo de radios y cambia la fila; idiomas como campos de texto; imagen al lado", () => {
    const onChange = jest.fn();
    render(<DraftEditor strategy={ACTIVITY_KINDS.polyglot} entries={[{ kind: "word", en: "shirt", ru: "рубашка" }]} onChange={onChange} meta={{ languages: "en,ru" }} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Frase" }));
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ kind: "phrase" })]);
    expect(screen.getByDisplayValue("рубашка")).toBeInTheDocument();
    expect(screen.getByTestId("visual")).toBeInTheDocument();
  });

  it("el Tipo dice «Vocabulario» (como la Categoría)", () => {
    render(<DraftEditor strategy={ACTIVITY_KINDS.polyglot} entries={[{ kind: "word" }]} onChange={jest.fn()} meta={{ languages: "en,es" }} />);
    expect(screen.getByRole("radio", { name: "Vocabulario" })).toBeChecked();
  });

  // [2026-11-27 · «icono refrescar junto a eliminar»]: la IA reemplaza la fila conservando su clave; sin propuesta → aviso accesible
  it("«Regenerar con IA» reemplaza la fila; si la IA no propone nada, avisa", async () => {
    const onChange = jest.fn();
    const onRegenerate = jest.fn().mockResolvedValueOnce({ kind: "word", en: "shoe", es: "zapato" }).mockResolvedValueOnce(null);
    render(<DraftEditor strategy={ACTIVITY_KINDS.polyglot} entries={[{ kind: "word", en: "shirt", _uid: "u1" }]} onChange={onChange} meta={{ languages: "en,es" }} onRegenerate={onRegenerate} />);
    fireEvent.click(screen.getByRole("button", { name: /Regenerar con IA/ }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith([{ kind: "word", en: "shoe", es: "zapato", _uid: "u1" }]));
    fireEvent.click(screen.getByRole("button", { name: /Regenerar con IA/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no pudo proponer");
  });
});
