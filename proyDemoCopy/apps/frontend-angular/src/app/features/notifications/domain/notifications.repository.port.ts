import type { Observable } from 'rxjs';
import type { Announcement, AppNotification, Inbox, InboxQuery, NotificationPreferences, UserOption } from './models/notifications';
// [Puerto NotificationsRepository · Dominio]: leer la bandeja (filtro + página), marcar leídas, eliminar, recibir avisos en vivo y enviar un aviso (ADMIN) | [Patrón]: Port (Hexagonal) + Repository + Observer (`live`) | [Principio]: DIP + ISP
// `abstract class` (TS): contrato + token de inyección de Angular

export abstract class NotificationsRepository {
  // `query` opcional: la campana pide la primera página sin filtro
  abstract inbox(query?: InboxQuery): Observable<Inbox>;
  abstract markRead(id: string): Observable<unknown>;
  abstract markUnread(id: string): Observable<unknown>; // [2026-11-27]: PATCH /notifications/:id/unread
  abstract markAllRead(): Observable<unknown>;
  // [RF-152]: eliminar una propia · «Borrar leídas»
  abstract remove(id: string): Observable<unknown>;
  abstract clearRead(): Observable<unknown>;
  // [RF-152]: aviso manual del ADMIN → cuántos usuarios lo recibieron
  abstract send(announcement: Announcement): Observable<{ id: string }>; // [2026-11-24]: crea un BORRADOR (no se entrega hasta publicarlo)
  // [RF-152]: buscar destinatarios por nombre o correo (solo ADMIN en NestJS)
  abstract searchUsers(term: string): Observable<UserOption[]>;
  // [live]: flujo de avisos nuevos (SSE con reconexión); se cierra al desuscribirse
  abstract live(): Observable<AppNotification>;
  // [2026-11-22 · diseño 58.2]: preferencias de canales y categorías
  abstract preferences(): Observable<NotificationPreferences>;
  abstract savePreferences(p: Pick<NotificationPreferences, 'inApp' | 'email' | 'categories'>): Observable<NotificationPreferences>;
}
