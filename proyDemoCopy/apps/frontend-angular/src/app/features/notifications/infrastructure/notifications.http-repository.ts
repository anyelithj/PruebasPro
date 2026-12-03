import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { API_URL } from '@core/http/api-url.token';
import { NotificationsRepository } from '../domain/notifications.repository.port';
import { AnnouncementDraftSchema, InboxSchema, PreferencesSchema, UserPageSchema, type Announcement, type AppNotification, type Inbox, type InboxQuery, type NotificationPreferences, type UserOption } from '../domain/models/notifications';
import { notificationsStream } from './notifications.stream';
// [NotificationsHttpRepository · Infraestructura]: implementa el puerto con HttpClient (/api/notifications/*) y SSE | [Patrón]: Adapter + Repository | [Principio]: SRP (único lugar con HTTP) + DIP | [Paradigma]: Reactivo
// [Seguridad]: cada respuesta se valida con Zod antes de llegar a la UI

@Injectable()
export class NotificationsHttpRepository extends NotificationsRepository {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  inbox(query?: InboxQuery): Observable<Inbox> {
    // `HttpParams` (Angular): query string codificado; sin `query` → misma URL de siempre (campana)
    // [2026-11-22]: + categoría y búsqueda solo si vienen (URL limpia) | `...(cond ? {} : {})` (ES2018)
    const params = query
      ? new HttpParams({ fromObject: { filter: query.filter, page: query.page, ...(query.category ? { category: query.category } : {}), ...(query.search?.trim() ? { search: query.search.trim() } : {}) } })
      : undefined;
    return this.http.get<unknown>(`${this.api}/notifications/me`, { params }).pipe(map((r) => InboxSchema.parse(r)));
  }

  markRead(id: string): Observable<unknown> {
    // `encodeURIComponent`: el id nunca altera la ruta
    return this.http.patch(`${this.api}/notifications/${encodeURIComponent(id)}/read`, {});
  }

  markUnread(id: string): Observable<unknown> {
    return this.http.patch(`${this.api}/notifications/${encodeURIComponent(id)}/unread`, {});
  }

  markAllRead(): Observable<unknown> {
    return this.http.patch(`${this.api}/notifications/me/read`, {});
  }

  remove(id: string): Observable<unknown> {
    return this.http.delete(`${this.api}/notifications/${encodeURIComponent(id)}`);
  }

  clearRead(): Observable<unknown> {
    return this.http.delete(`${this.api}/notifications/me/read`);
  }

  // [2026-11-24]: POST /notifications/announcements → borrador (Gestión → Notificaciones lo publica)
  send(announcement: Announcement): Observable<{ id: string }> {
    return this.http.post<unknown>(`${this.api}/notifications/announcements`, announcement).pipe(map((r) => AnnouncementDraftSchema.parse(r)));
  }

  // `limit: 8`: el desplegable muestra pocas coincidencias; se afina escribiendo más | solo activos (a un inactivo NestJS responde 404)
  searchUsers(term: string): Observable<UserOption[]> {
    const params = new HttpParams({ fromObject: { search: term, limit: 8 } });
    return this.http.get<unknown>(`${this.api}/users`, { params }).pipe(map((r) => UserPageSchema.parse(r).data.filter((u) => u.isActive)));
  }

  preferences(): Observable<NotificationPreferences> {
    return this.http.get<unknown>(`${this.api}/notifications/preferences`).pipe(map((r) => PreferencesSchema.parse(r)));
  }

  savePreferences(p: Pick<NotificationPreferences, 'inApp' | 'email' | 'categories'>): Observable<NotificationPreferences> {
    return this.http.put<unknown>(`${this.api}/notifications/preferences`, p).pipe(map((r) => PreferencesSchema.parse(r)));
  }

  live(): Observable<AppNotification> {
    return notificationsStream(this.api);
  }
}
