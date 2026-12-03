// [Test RowActions · iconos + tooltip + modal de edición · 2026-11-18]: Gestión muestra Ver · Editar · Publicar · Eliminar como iconos con su texto al pasar el ratón,
// y «Editar» abre el formulario del registro en una ventana modal (iframe en modo incrustado) que se cierra sola al salir de la página de edición
// [Patrón]: Component Test (React Testing Library) + Mocks del proveedor de textos y del router | [Principio]: se prueban roles y nombres accesibles, no la implementación
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RowActions } from "@/components/admin/RowActions";

const refresh = jest.fn();
jest.mock("@/components/layout/PreferencesProvider", () => ({
  usePreferences: () => ({ t: { common: { deleted: "Eliminado" }, management: { row: { view: "Ver", edit: "Editar", delete: "Eliminar", cancel: "Cancelar", deleting: "Eliminando…", deleteConfirm: "¿Eliminar «{title}»?", publish: "Publicar", unpublish: "Despublicar", published: "", unpublished: "" } } } }),
}));
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: jest.fn() }) }));
jest.mock("@/components/shared/Toaster", () => ({ toast: jest.fn() }));

const ok = async () => ({ ok: true as const });

describe("RowActions · iconos con tooltip", () => {
  it("cada acción es un icono con nombre accesible «Acción: registro» (sin texto visible)", () => {
    render(<RowActions title="Curso A1" viewHref="/courses/1" editHref="/admin/courses/1/edit" publish={{ isPublished: false, toggle: ok }} onDelete={ok} deleteTitle="Eliminar curso" />);
    for (const name of ["Ver: Curso A1", "Editar: Curso A1", "Publicar: Curso A1", "Eliminar: Curso A1"]) {
      const el = screen.getByRole(name.startsWith("Ver") || name.startsWith("Editar") ? "link" : "button", { name }) // [2026-11-23]: «Editar» vuelve a ser enlace (sin modal);
      expect(el.querySelector("svg")).not.toBeNull(); // Icono SVG (lucide)
    }
  });

  it("al enfocar un icono aparece su texto en un tooltip (role=tooltip)", async () => {
    render(<RowActions title="Curso A1" onDelete={ok} deleteTitle="Eliminar curso" />);
    act(() => screen.getByRole("button", { name: "Eliminar: Curso A1" }).focus()); // Radix abre el tooltip con el foco (teclado)
    expect((await screen.findByRole("tooltip")).textContent).toContain("Eliminar");
  });

  it("«Publicar» bloqueado: queda deshabilitado (el motivo va en el tooltip al pasar el ratón)", () => {
    render(<RowActions title="Curso A1" publish={{ isPublished: false, toggle: ok, blocked: "Crea primero el examen final" }} deleteTitle="" />);
    act(() => screen.getByRole("button", { name: "Publicar: Curso A1" }).parentElement!.focus());
    // El botón está deshabilitado → el motivo llega por el tooltip del contenedor
    expect(screen.getByRole("button", { name: "Publicar: Curso A1" })).toBeDisabled();
  });
});

describe("RowActions · «Editar» (página por defecto; modal con editInModal)", () => {
  it("abre un diálogo con el formulario (iframe) del registro y se cierra con history.back del iframe", async () => {
    render(<RowActions title="Ana Ruiz" editHref="/admin/users/7/edit" editInModal deleteTitle="" />);
    fireEvent.click(screen.getByRole("button", { name: "Editar: Ana Ruiz" }));
    const dialog = await screen.findByRole("dialog", { name: "Editar: Ana Ruiz" });
    expect(dialog.querySelector("iframe")?.getAttribute("src")).toBe("/admin/users/7/edit");
    // «Cancelar» dentro del iframe = history.back() → el script del layout envía este mensaje al padre
    act(() => window.dispatchEvent(new MessageEvent("message", { data: "aula:edit-close", origin: window.location.origin })));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(refresh).toHaveBeenCalled(); // La lista se actualiza con lo guardado
  });

  it("ignora mensajes de otro origen", async () => {
    render(<RowActions title="Ana Ruiz" editHref="/admin/users/7/edit" editInModal deleteTitle="" />);
    fireEvent.click(screen.getByRole("button", { name: "Editar: Ana Ruiz" }));
    await screen.findByRole("dialog");
    act(() => window.dispatchEvent(new MessageEvent("message", { data: "aula:edit-close", origin: "https://evil.test" })));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("por defecto (2026-11-23): «Editar» es un enlace a la página de edición (sin modal)", () => {
    render(<RowActions title="Ana Ruiz" editHref="/admin/users/7/edit" deleteTitle="" />);
    expect(screen.getByRole("link", { name: "Editar: Ana Ruiz" })).toHaveAttribute("href", "/admin/users/7/edit");
  });
});
