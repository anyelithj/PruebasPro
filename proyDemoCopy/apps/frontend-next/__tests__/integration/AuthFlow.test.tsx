// [Integration · login · 2026-11-27]: useAuth → POST /api/auth/login → usuario en Redux y navegación al dashboard; credenciales malas → error en Redux
// [Patrón]: Hook Test con store real (makeStore) y fetch simulado | [Principio]: Determinista
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { makeStore } from "@/store";
import { useAuth } from "@/hooks/useAuth";
import { PORTAL_ROUTES } from "@/lib/constants";

const pushMock = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock, refresh: jest.fn(), replace: jest.fn() }) }));

const setup = () => {
  const store = makeStore();
  const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
  return { store, ...renderHook(() => useAuth(), { wrapper }) };
};

describe("Integration · login", () => {
  beforeEach(() => pushMock.mockClear());
  afterEach(() => jest.restoreAllMocks());

  it("credenciales válidas → usuario en Redux y al dashboard", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ user: { id: "u1", email: "ada@test.com", role: "USER" } }) });
    const { result, store } = setup();
    await act(async () => {
      await result.current.login({ email: "ada@test.com", password: "Secret12" });
    });
    expect(global.fetch).toHaveBeenCalledWith("/api/auth/login", expect.objectContaining({ method: "POST" }));
    expect(store.getState().auth.user).toMatchObject({ id: "u1" });
    expect(pushMock).toHaveBeenCalledWith(PORTAL_ROUTES.dashboard);
  });

  it("credenciales inválidas → error y sin navegar", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => ({ message: "Credenciales inválidas" }) });
    const { result, store } = setup();
    let ok: boolean | string = true;
    await act(async () => {
      ok = await result.current.login({ email: "ada@test.com", password: "mala" });
    });
    expect(ok).toBe(false);
    expect(store.getState().auth.error).toBe("Credenciales inválidas");
    expect(pushMock).not.toHaveBeenCalled();
  });
});
