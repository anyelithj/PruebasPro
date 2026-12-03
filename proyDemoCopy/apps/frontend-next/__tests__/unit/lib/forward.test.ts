/**
 * @jest-environment node
 */
// [Entorno node]: Request/Response nativos de Node 18+ (jsdom no los trae) — igual que en el servidor de Next.js
// [Test forward()]: lista blanca de la ruta comodín /api/[...path] + cabeceras SSE | [Patrón]: Unit Test con Mock (jest.mock) | [Principio]: KISS
import { forward } from "@/lib/bff/forward";
import { streamToBackend } from "@/lib/stream-proxy";

// `jest.mock` (Jest): sustituye el proxy real → no hay red ni cookies en la prueba
jest.mock("@/lib/stream-proxy", () => ({ streamToBackend: jest.fn() }));
const proxy = streamToBackend as jest.MockedFunction<typeof streamToBackend>;

const req = (method: string, url = "http://localhost/api/x") => new Request(url, { method });

describe("forward (BFF comodín)", () => {
  beforeEach(() => proxy.mockReset());

  it("reenvía un prefijo permitido con su query string", async () => {
    proxy.mockResolvedValue(new Response("{}", { headers: { "content-type": "application/json" } }));
    await forward(req("GET", "http://localhost/api/reports/export/me?x=1"), ["reports", "export", "me"]);
    expect(proxy).toHaveBeenCalledWith(expect.any(Request), "/reports/export/me?x=1");
  });

  // [2026-11-22 · diseño 58.2]: «Guardar preferencias» = PUT /notifications/preferences
  it("reenvía PUT /notifications/preferences", async () => {
    proxy.mockResolvedValue(new Response("{}", { headers: { "content-type": "application/json" } }));
    await forward(req("PUT", "http://localhost/api/notifications/preferences"), ["notifications", "preferences"]);
    expect(proxy).toHaveBeenCalledWith(expect.any(Request), "/notifications/preferences");
  });

  // [2026-11-22]: evaluación por destrezas → PATCH /assessment/scores/:id (validación docente)
  it("reenvía PATCH /assessment/scores/:id", async () => {
    proxy.mockResolvedValue(new Response("{}", { headers: { "content-type": "application/json" } }));
    await forward(req("PATCH", "http://localhost/api/assessment/scores/s1"), ["assessment", "scores", "s1"]);
    expect(proxy).toHaveBeenCalledWith(expect.any(Request), "/assessment/scores/s1");
  });

  // [2026-11-25]: avatar del perfil para Angular → GET /profile/me permitido; PATCH no (va por Server Action)
  it("reenvía GET /profile/me y rechaza PATCH", async () => {
    proxy.mockResolvedValue(new Response("{}", { headers: { "content-type": "application/json" } }));
    await forward(req("GET", "http://localhost/api/profile/me"), ["profile", "me"]);
    expect(proxy).toHaveBeenCalledWith(expect.any(Request), "/profile/me");
    expect((await forward(req("PATCH", "http://localhost/api/profile/me"), ["profile", "me"])).status).not.toBe(200);
  });

  it("404 si el prefijo no está en la lista blanca o el segmento es sospechoso", async () => {
    expect((await forward(req("GET"), ["secret"])).status).toBe(404); // [2026-11-18]: «users» ya está permitido (GET, buscador de «Enviar aviso» · RF-152)
    expect((await forward(req("GET"), ["reports", "export", ".."])).status).toBe(404);
    expect(proxy).not.toHaveBeenCalled();
  });

  it("405 si el método no está permitido", async () => {
    expect((await forward(req("PUT"), ["users"])).status).toBe(405); // [2026-11-22]: notifications ya admite PUT (preferencias) → se prueba con «users» (solo GET)
  });

  it("marca el flujo SSE como no transformable", async () => {
    proxy.mockResolvedValue(new Response("", { headers: { "content-type": "text/event-stream" } }));
    const res = await forward(req("GET"), ["notifications", "stream"]);
    expect(res.headers.get("cache-control")).toBe("no-cache, no-transform");
  });

  // [Sprint 8.16]: juegos, práctica y vocabulario reenviados; el audio de /speech se corta en el BFF si supera 25 MB (413) sin llegar a NestJS
  it("reenvía games, practice y vocabulary; speech solo POST", async () => {
    proxy.mockResolvedValue(new Response("{}", { headers: { "content-type": "application/json" } }));
    await forward(req("POST", "http://localhost/api/games/agent/turn"), ["games", "agent", "turn"]);
    await forward(req("PATCH", "http://localhost/api/practice/activities/a1"), ["practice", "activities", "a1"]);
    await forward(req("DELETE", "http://localhost/api/vocabulary/e1"), ["vocabulary", "e1"]);
    expect(proxy).toHaveBeenCalledTimes(3);
    expect((await forward(req("GET"), ["speech", "transcribe"])).status).toBe(405);
  });

  it("413 si la grabación declara más de 25 MB (= MAX_AUDIO_BYTES) (no se reenvía)", async () => {
    const big = new Request("http://localhost/api/speech/transcribe", { method: "POST", headers: { "content-length": String(26 * 1024 * 1024) } });
    expect((await forward(big, ["speech", "transcribe"])).status).toBe(413);
    expect(proxy).not.toHaveBeenCalled();
  });

  // [Sprint 9.14]: música y diálogos — el audio conserva Range/206 tal cual llega de NestJS y la subida se corta en 20 MB
  it("reenvía music y dialogues conservando el 206 del audio", async () => {
    proxy.mockResolvedValue(new Response("abc", { status: 206, headers: { "content-type": "audio/mpeg", "content-range": "bytes 0-2/10" } }));
    const res = await forward(req("GET", "http://localhost/api/music/songs/s1/audio"), ["music", "songs", "s1", "audio"]);
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 0-2/10");
    await forward(req("POST", "http://localhost/api/dialogues/sessions/d1/turns"), ["dialogues", "sessions", "d1", "turns"]);
    expect(proxy).toHaveBeenCalledTimes(2);
  });

  it("413 si la canción declara más de 100 MB (límite 2026-11-03)", async () => {
    const big = new Request("http://localhost/api/music/songs/s1/audio", { method: "POST", headers: { "content-length": String(101 * 1024 * 1024) } });
    expect((await forward(big, ["music", "songs", "s1", "audio"])).status).toBe(413);
    expect(proxy).not.toHaveBeenCalled();
  });

  // [Sprints 10.2/10.13]: poliglota, gramática y el diccionario («Aprender» va por /vocabulary/words)
  it("reenvía polyglot, grammar y vocabulary/words", async () => {
    proxy.mockResolvedValue(new Response("{}", { headers: { "content-type": "application/json" } }));
    await forward(req("GET", "http://localhost/api/polyglot/table?topic=t1&languages=en,es"), ["polyglot", "table"]);
    await forward(req("POST", "http://localhost/api/grammar/topics/draft"), ["grammar", "topics", "draft"]);
    await forward(req("PATCH", "http://localhost/api/vocabulary/words/w1/status"), ["vocabulary", "words", "w1", "status"]);
    expect(proxy).toHaveBeenNthCalledWith(1, expect.any(Request), "/polyglot/table?topic=t1&languages=en,es");
    expect(proxy).toHaveBeenCalledTimes(3);
  });

  // [2026-11-16 · Libros]: antes faltaba «books» en la lista blanca → 404 y la página de libros quedaba vacía
  it("reenvía books (catálogo, traducción y progreso); DELETE no", async () => {
    proxy.mockResolvedValue(new Response("{}", { headers: { "content-type": "application/json" } }));
    await forward(req("GET", "http://localhost/api/books?language=fr&page=1"), ["books"]);
    await forward(req("POST", "http://localhost/api/books/1/chapters/0/paragraphs/2/translation"), ["books", "1", "chapters", "0", "paragraphs", "2", "translation"]);
    await forward(req("PUT", "http://localhost/api/books/1/progress"), ["books", "1", "progress"]);
    expect(proxy).toHaveBeenNthCalledWith(1, expect.any(Request), "/books?language=fr&page=1");
    expect(proxy).toHaveBeenCalledTimes(3);
    expect((await forward(req("DELETE"), ["books", "1"])).status).toBe(405);
  });
});
