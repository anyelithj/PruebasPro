// [Test activities-api · 2026-11-22]: columna «Tipo» de Gestión → Actividades — Diálogos lista biblioteca + temas de conversación; Lectura muestra Lectura/Dictado · género
// [Patrón]: Unit Test + Test Double (`jest.mock` de api-client y auth: sin red ni cookies)
import { ACTIVITY_TABS, listActivities } from "@/lib/activities-api";
import { apiFetch } from "@/lib/api-client";

jest.mock("@/lib/api-client", () => ({ apiFetch: jest.fn() }));
jest.mock("@/lib/auth", () => ({ getCurrentAccessToken: jest.fn(async () => "tok") }));
const fetchMock = apiFetch as jest.Mock;

describe("listActivities · tipo", () => {
  beforeEach(() => fetchMock.mockReset());

  it("Diálogos: biblioteca y temas de conversación con su tipo y la ruta de borrado correcta", async () => {
    fetchMock.mockImplementation(async (path: string) =>
      path.startsWith("/dialogues/topics") ? [{ id: "t1", title: "En el aeropuerto" }] : [{ id: "d1", title: "Saludos", levelStatus: "confirmed" }],
    );
    const rows = await listActivities("dialogues", "mine");
    expect(rows.map((r) => [r.title, r.type])).toEqual([["Saludos", "Biblioteca de diálogos"], ["En el aeropuerto", "Tema de conversación"]]);
    const remove = ACTIVITY_TABS.dialogues.remove as (id: string) => string;
    expect(remove(rows[1]!.id)).toBe("/dialogues/topics/t1");
    expect(remove("d1")).toBe("/dialogues/:id");
  });

  it("Lectura: «Dictado · Poema» / «Lectura · Cuento»", async () => {
    fetchMock.mockResolvedValue([{ id: "r1", title: "A", kind: "dictation", genre: "poem" }, { id: "r2", title: "B", kind: "reading", genre: "tale" }]);
    const rows = await listActivities("reading", "mine");
    expect(rows.map((r) => r.type)).toEqual(["Dictado · Poema", "Lectura · Cuento"]);
  });
});
