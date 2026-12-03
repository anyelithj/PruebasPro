import { apiFetch } from "@/lib/api-client";
import { getFreshAccessToken } from "@/lib/auth";
import { bffMutation, bffQuery } from "@/lib/bff";
// [Route Handler /api/notifications]: campana del topbar → NestJS /notifications/me | [Patrón]: BFF | [Seguridad]: el JWT sale de la cookie httpOnly solo en el servidor

// [bearer]: token de la cookie (undefined si no hay sesión → el backend responde 401)
const bearer = async () => (await getFreshAccessToken()) ?? undefined;

// GET → { items, unread }
export async function GET() {
  return bffQuery(async () => apiFetch("/notifications/me", { bearer: await bearer() }));
}

// [POST · 2026-11-24]: «Crear notificación» (ADMIN) — esta ruta propia tapaba el catch-all [...path] → POST devolvía 405 y Angular mostraba «Ocurrió un error»
export async function POST(request: Request) {
  return bffMutation(request, async (body) => apiFetch("/notifications", { method: "POST", body, bearer: await bearer() }), 201);
}

// PATCH → marca todas como leídas (el cuerpo se ignora; bffMutation exige JSON válido, se envía "{}")
export async function PATCH(request: Request) {
  return bffMutation(request, async () => apiFetch("/notifications/me/read", { method: "PATCH", bearer: await bearer() }));
}
