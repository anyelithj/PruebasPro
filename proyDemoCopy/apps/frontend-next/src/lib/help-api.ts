import { apiFetch } from "./api-client";
import { getCurrentAccessToken } from "./auth";
// [help-api · 2026-11-22]: cliente de servidor de NestJS Help (FAQ) para Gestión → Soporte y Guía | [Patrón]: Gateway (API client) | [Principio]: SRP + SSOT (los datos vienen de la tabla faqs)
// [Seguridad]: el Bearer sale de la cookie httpOnly en el servidor (nunca llega al navegador); NestJS vuelve a exigir @Roles(ADMIN) al escribir

export * from "./help-faq"; // Re-exporta constantes y tipos (client-safe) para no romper importadores de servidor
import type { FaqInput, FaqRow, FaqStatus } from "./help-faq";

const auth = async () => ({ bearer: (await getCurrentAccessToken()) ?? undefined });
const enc = encodeURIComponent; // `encodeURIComponent` (JS): id seguro en la ruta

// [Queries]: listado de Gestión (publicadas + archivadas) | ponytail: el detalle se busca en la lista (decenas de FAQ); con miles, GET /help/faqs/manage/:id
export const listManagedFaqs = async () => apiFetch<FaqRow[]>("/help/faqs/manage", await auth());
export const getManagedFaq = async (id: string) => (await listManagedFaqs()).find((f) => f.id === id) ?? null;

// [Commands]: crear, editar, publicar/archivar y eliminar
export const createFaq = async (input: FaqInput) => apiFetch<FaqRow>("/help/faqs", { method: "POST", body: input, ...(await auth()) });
export const updateFaq = async (id: string, patch: Partial<FaqInput> & { status?: FaqStatus }) => apiFetch<FaqRow>(`/help/faqs/${enc(id)}`, { method: "PATCH", body: patch, ...(await auth()) });
export const deleteFaq = async (id: string) => apiFetch<{ deleted: true }>(`/help/faqs/${enc(id)}/permanent`, { method: "DELETE", ...(await auth()) });
