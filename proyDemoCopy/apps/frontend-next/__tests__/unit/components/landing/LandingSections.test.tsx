// [Test · Landing · 2026-11-20]: diseño docs/aula_de_idiomas…landing_page — 4 pasos y tarjetas de idioma (sin carrusel) con alumnos, buscador en la sección y tema claro/oscuro con botón
import { fireEvent, render, screen } from "@testing-library/react";
import { PreferencesProvider } from "@/components/layout/PreferencesProvider";
import { ThemeToggle } from "@/components/portal/PortalToolbar";
import { getDictionary } from "@aula/shared-i18n";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { LanguagesGrid } from "@/components/landing/LanguagesGrid";
import type { CourseResponse } from "@/types/courses";

jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: jest.fn() }) })); // PreferencesProvider usa el router

const l = getDictionary("es").landing;
const course = (id: string, studentsCount: number) => ({ id, slug: id, title: `Curso ${id}`, category: "A1", icon: "📘", studentsCount }) as CourseResponse;

describe("Landing", () => {
  it("cómo funciona: 4 pasos en orden con su número", () => {
    render(<HowItWorks l={l} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("04")).toBeInTheDocument();
  });
  it("idiomas: total de programas, buscador, sin carrusel y alumnos por idioma", () => {
    render(
      <PreferencesProvider initialLocale="es">
        <LanguagesGrid l={l} locale="es" byGroup={{ EN: { total: 2, courses: [course("a", 3), course("b", 2)] } }} />
      </PreferencesProvider>,
    );
    expect(screen.getByText("Total cátedras: 1 programas completos")).toBeInTheDocument();
    expect(screen.getByRole("search")).toHaveAttribute("action", "/courses");
    expect(screen.queryByRole("link", { name: /Curso a/ })).not.toBeInTheDocument();
    expect(screen.getByText("5 alumnos")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Explorar cursos/ })).toHaveLength(7); // Botón de siempre en los 7 idiomas
  });
  it("tema: botón que alterna claro ↔ oscuro", () => {
    render(
      <PreferencesProvider initialLocale="es">
        <ThemeToggle />
      </PreferencesProvider>,
    );
    const btn = screen.getByRole("button");
    const before = btn.getAttribute("aria-label");
    fireEvent.click(btn);
    expect(btn.getAttribute("aria-label")).not.toBe(before);
    fireEvent.click(btn);
    expect(btn.getAttribute("aria-label")).toBe(before);
  });
});
