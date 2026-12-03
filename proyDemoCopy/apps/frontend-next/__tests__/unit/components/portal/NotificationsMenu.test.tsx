// [Test NotificationsMenu · RF-152]: campana del topbar — contador inicial, abrir el panel, marcar UNO como leído al pulsarlo (optimista + PATCH al BFF) y «Marcar todas» | [Patrón]: Test Double (fetch y hooks simulados) | [Herramienta]: Jest + Testing Library
import { act, fireEvent, render, screen } from "@testing-library/react";
import { PortalTopbar } from "@/components/portal/PortalTopbar";

// Dependencias del topbar que no prueba esta suite → dobles mínimos
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }), usePathname: () => "/dashboard" }));
jest.mock("@/hooks/useCart", () => ({ useCart: () => ({ items: [], remove: jest.fn(), total: 0, currency: "COP" }) }));
jest.mock("@/hooks/useSSE", () => ({ NOTIFICATIONS_STREAM: "/api/notifications/stream", useSSE: jest.fn() }));
jest.mock("@/components/portal/PortalToolbar", () => ({ LanguageMenu: () => null, ThemeMenu: () => null, TopbarSearch: () => null }));
jest.mock("@/components/portal/MobileNav", () => ({ MobileNavButton: () => null }));
jest.mock("@/components/auth/LogoutButton", () => ({ LogoutButton: () => null }));

const user = { name: "Ana", email: "ana@aula.test", roleLabel: "Administrador", initials: "AN", gradient: "red" };
const inbox = () => ({
  items: [
    { id: "n1", title: "Mantenimiento", body: "Sábado 22:00", isRead: false, createdAt: "2026-11-18T10:00:00Z", payload: null },
    { id: "n2", title: "Pago confirmado", body: "Curso B1", isRead: true, createdAt: "2026-11-17T10:00:00Z", payload: null },
  ],
  unread: 1,
});

let fetchMock: jest.Mock;
beforeEach(() => {
  // `jest.fn` como fetch global: GET devuelve la bandeja; PATCH responde 200 vacío
  // Objeto mínimo con `ok` + `json()` (jsdom no trae `Response`)
  fetchMock = jest.fn(async (_url: string, init?: RequestInit) => ({ ok: true, json: async () => (init?.method === "PATCH" ? {} : inbox()) }));
  global.fetch = fetchMock as never;
});

async function openPanel() {
  render(<PortalTopbar user={user} />);
  const trigger = await screen.findByRole("button", { name: "Notificaciones (1)" }); // El contador entra en el nombre accesible
  await act(async () => fireEvent.click(trigger));
  return trigger;
}

describe("NotificationsMenu (campana)", () => {
  it("muestra el contador sin abrir el menú y lista los avisos al abrir", async () => {
    await openPanel();
    expect(await screen.findByText("Mantenimiento")).toBeInTheDocument();
    expect(screen.getByLabelText("no leída")).toBeInTheDocument(); // Solo n1 lleva el punto azul
  });

  it("pulsar un aviso no leído lo marca leído al instante y llama al BFF", async () => {
    await openPanel();
    await act(async () => fireEvent.click(await screen.findByText("Mantenimiento")));
    expect(fetchMock).toHaveBeenCalledWith("/api/notifications/n1/read", expect.objectContaining({ method: "PATCH" }));
    expect(screen.queryByLabelText("no leída")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Notificaciones" })).toBeInTheDocument(); // Contador a 0
  });

  it("pulsar uno ya leído no llama al servidor", async () => {
    await openPanel();
    await act(async () => fireEvent.click(await screen.findByText("Pago confirmado")));
    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining("/n2/read"), expect.anything());
  });

  it("«Marcar todas como leídas» hace PATCH a /api/notifications", async () => {
    await openPanel();
    await act(async () => fireEvent.click(await screen.findByRole("button", { name: "Marcar todas como leídas" })));
    expect(fetchMock).toHaveBeenCalledWith("/api/notifications", expect.objectContaining({ method: "PATCH" }));
  });

  // [2026-11-22 · diseño 58]: pestañas (Todas · No leídas · categorías presentes) y «Descartar»
  it("pestaña «No leídas» filtra y «Descartar» quita el aviso con DELETE", async () => {
    await openPanel();
    await act(async () => fireEvent.click(await screen.findByRole("button", { name: "No leídas 1" })));
    expect(screen.getByText("Mantenimiento")).toBeInTheDocument();
    expect(screen.queryByText("Pago confirmado")).not.toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Descartar: Mantenimiento" })));
    expect(fetchMock).toHaveBeenCalledWith("/api/notifications/n1", expect.objectContaining({ method: "DELETE" }));
    expect(screen.queryByText("Mantenimiento")).not.toBeInTheDocument();
  });
});
