import { apiFetch } from "./api-client";
import { getCurrentAccessToken } from "./auth";
import type { NotificationRule, RulePatch } from "./notification-rules";
// [notification-rules-api · 2026-11-26 · módulo «Notificaciones automáticas»]: Gestión (ADMIN) de los avisos que genera el sistema → NestJS /notifications/rules
// Solo en el servidor (RSC y Server Actions): el token nunca llega al navegador | tipos y funciones puras en ./notification-rules | [Patrón]: Facade + Adapter | [Principio]: SRP
export { CATEGORY_LABEL, renderPreview, type NotificationRule, type RulePatch } from "./notification-rules"; // Re-export: las páginas RSC siguen importando de aquí

const auth = async () => ({ bearer: (await getCurrentAccessToken()) ?? undefined });
const enc = encodeURIComponent;

export const listRules = async () => apiFetch<NotificationRule[]>("/notifications/rules", await auth());
export const getRule = async (event: string) => apiFetch<NotificationRule>(`/notifications/rules/${enc(event)}`, await auth());
export const updateRule = async (event: string, patch: RulePatch) => apiFetch<NotificationRule>(`/notifications/rules/${enc(event)}`, { method: "PATCH", body: patch, ...(await auth()) });
export const resetRule = async (event: string) => apiFetch<NotificationRule>(`/notifications/rules/${enc(event)}`, { method: "DELETE", ...(await auth()) });
