import { apiFetch } from "./api-client";
import { getCurrentAccessToken } from "./auth";
// [announcements-api · 2026-11-23 · Gestión → Avisos]: cliente de servidor de NestJS /notifications/announcements (solo ADMIN) | crear = Angular /notificaciones/enviar (POST /notifications)
// [Patrón]: Gateway (RSC/Server Actions → NestJS con el token de la cookie) | [Principio]: SRP + DIP | [Paradigma]: Funcional

// `export interface` (TS): espejo de AnnouncementRow de NestJS
export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  href: string | null;
  sentAt: string;
  recipients: number;
  read: number;
  status: "draft" | "sent"; // [2026-11-24]: borrador (aún no entregado) o publicado
  target?: "user" | "role" | "all"; // Destino del borrador
}
export interface AnnouncementInput {
  title: string;
  body: string;
  href?: string;
}

const auth = async () => ({ bearer: (await getCurrentAccessToken()) ?? undefined });
const enc = encodeURIComponent; // `encodeURIComponent` (JS): id seguro en la ruta

export const listAnnouncements = async () => apiFetch<AnnouncementRow[]>("/notifications/announcements", await auth());
export const getAnnouncement = async (id: string) => apiFetch<AnnouncementRow>(`/notifications/announcements/${enc(id)}`, await auth());
export const updateAnnouncement = async (id: string, input: AnnouncementInput) =>
  apiFetch<AnnouncementRow>(`/notifications/announcements/${enc(id)}`, { method: "PATCH", body: input, ...(await auth()) });
// [publishAnnouncement · 2026-11-24]: aprueba el borrador → lo entrega a los destinatarios
export const publishAnnouncement = async (id: string) =>
  apiFetch<{ sent: number }>(`/notifications/announcements/${enc(id)}/publish`, { method: "POST", ...(await auth()) });
export const deleteAnnouncement = async (id: string) => apiFetch<{ deleted: number }>(`/notifications/announcements/${enc(id)}`, { method: "DELETE", ...(await auth()) });
