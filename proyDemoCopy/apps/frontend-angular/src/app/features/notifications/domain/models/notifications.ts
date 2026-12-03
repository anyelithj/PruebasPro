import * as z from 'zod'; // [Tree-shaking · Zod 4]: import de namespace (`* as z`) → esbuild empaqueta solo las funciones usadas (con `{ z }` arrastraba Zod entero, ~450 kB)
// [Modelo Notifications · Dominio]: aviso persistido y bandeja (contrato de /api/notifications/*) + reglas puras de la bandeja | [Patrón]: Schema-First (Zod) | [Principio]: SSOT + Type-Safe | [Paradigma]: Funcional (inmutable: cada regla devuelve una bandeja nueva)

export const NotificationSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  isRead: z.boolean(),
  createdAt: z.string(),
  category: z.string().optional(), // [2026-11-22 · diseños 58/58.1]: la calcula NestJS al publicar (desconocida → «system» en la UI)
  // `payload.href`: a dónde lleva el aviso (p. ej. /admin/reports) | `nullish`: el backend envía null o lo omite
  payload: z.object({ href: z.string().optional() }).passthrough().nullish(),
});
export type AppNotification = z.infer<typeof NotificationSchema>; // «AppNotification» evita chocar con la Notification API del DOM

// `total/page/limit` opcionales: la campana no los necesita; la bandeja los usa para «Cargar más» [RF-152]
export const InboxSchema = z.object({
  items: z.array(NotificationSchema),
  unread: z.number().int().nonnegative(),
  total: z.number().int().nonnegative().optional(),
  page: z.number().int().positive().optional(),
  limit: z.number().int().positive().optional(),
  counts: z.record(z.string(), z.number().int().nonnegative()).optional(), // [2026-11-22]: avisos por categoría (números de las pestañas y tarjetas)
});
export type Inbox = z.infer<typeof InboxSchema>;

// [Categorías · 2026-11-22]: MISMA lista que NestJS (domain/notification-category.ts) | `as const` (TS): unión de literales
export const NOTIFICATION_CATEGORIES = ['announcements', 'exams', 'courses', 'content', 'community', 'reports', 'account', 'system'] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];
// [categoryOf]: valor del servidor → categoría conocida (ausente o desconocida → «system») | Pura
export const categoryOf = (n: { category?: string }): NotificationCategory =>
  (NOTIFICATION_CATEGORIES as readonly string[]).includes(n.category ?? '') ? (n.category as NotificationCategory) : 'system';

// [Preferencias · 2026-11-22 · diseño 58.2]: contrato de GET/PUT /notifications/preferences
export const PreferencesSchema = z.object({
  inApp: z.boolean(),
  email: z.boolean(),
  categories: z.record(z.string(), z.boolean()),
  locked: z.array(z.string()), // Categorías que no se pueden apagar (seguridad de la cuenta)
});
export type NotificationPreferences = z.infer<typeof PreferencesSchema>;

// [groupByDay · diseño 58.1]: «Hoy» · «Esta semana» (últimos 7 días) · «Anteriores» — sin grupos vacíos, en orden | `now` inyectable para las pruebas | Pura
export type DayGroup = 'today' | 'week' | 'older';
export function groupByDay(items: readonly AppNotification[], now = new Date()): Array<{ key: DayGroup; items: AppNotification[] }> {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(); // Medianoche local de hoy
  const week = start - 6 * 86_400_000;
  const keyOf = (iso: string): DayGroup => {
    const t = new Date(iso).getTime();
    return t >= start ? 'today' : t >= week ? 'week' : 'older';
  };
  const groups: Record<DayGroup, AppNotification[]> = { today: [], week: [], older: [] };
  for (const n of items) groups[keyOf(n.createdAt)].push(n);
  return (['today', 'week', 'older'] as const).filter((k) => groups[k].length).map((key) => ({ key, items: groups[key] }));
}

// `export type` (TS): pestañas de la bandeja → `filter` de GET /notifications/me
export type InboxFilter = 'all' | 'unread';
export interface InboxQuery {
  filter: InboxFilter;
  page: number;
  category?: NotificationCategory; // [2026-11-22]: pestaña por categoría
  search?: string; // [2026-11-22]: buscador del historial
}

// [Aviso del ADMIN · RF-152]: destino plano (mismo contrato que SendAnnouncementDto de NestJS)
export type AnnouncementTarget = 'user' | 'role' | 'all';
export type AnnouncementRole = 'USER' | 'TEACHER' | 'ADMIN';
export interface Announcement {
  target: AnnouncementTarget;
  userId?: string;
  role?: AnnouncementRole;
  title: string;
  body: string;
  href?: string;
  email?: boolean;
}
// [AnnouncementSchema]: mismas reglas que SendAnnouncementDto (NestJS) → el botón «Enviar» solo se activa con datos válidos | [Principio]: Fail Fast + SSOT de las reglas en el cliente
// `superRefine` (Zod): reglas que dependen de otro campo (userId solo si el destino es «usuario»…)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const AnnouncementSchema = z
  .object({
    target: z.enum(['user', 'role', 'all']),
    userId: z.string().optional(),
    role: z.enum(['USER', 'TEACHER', 'ADMIN']).optional(),
    title: z.string().trim().min(3).max(120),
    body: z.string().trim().min(3).max(1000),
    href: z.string().max(255).optional(),
    email: z.boolean().optional(),
  })
  .superRefine((a, ctx) => {
    if (a.target === 'user' && !UUID.test(a.userId ?? '')) ctx.addIssue({ code: 'custom', path: ['userId'], message: 'uuid' });
    if (a.target === 'role' && !a.role) ctx.addIssue({ code: 'custom', path: ['role'], message: 'role' });
    if (a.href && !isInternalHref(a.href)) ctx.addIssue({ code: 'custom', path: ['href'], message: 'href' });
  });

// [UserOption · RF-152]: destinatario que devuelve el buscador (GET /users?search=) — solo lo que la UI muestra | `nullish`: nombres opcionales
export const UserOptionSchema = z.object({
  id: z.string(),
  email: z.string(),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  role: z.enum(['USER', 'TEACHER', 'ADMIN']),
  isActive: z.boolean(),
});
export type UserOption = z.infer<typeof UserOptionSchema>;
export const UserPageSchema = z.object({ data: z.array(UserOptionSchema) });

// [userLabel]: «Ana Ruiz · ana@aula.test» (sin nombre → solo el correo) | [Paradigma]: Funcional (pura)
export const userLabel = (u: UserOption): string => {
  const name = [u.firstName, u.lastName].filter(Boolean).join(' ');
  return name ? `${name} · ${u.email}` : u.email;
};

export const AnnouncementResultSchema = z.object({ sent: z.number().int().nonnegative() });
// [AnnouncementDraftSchema · 2026-11-24]: «Crear notificación» devuelve el BORRADOR creado (se aprueba y publica en Gestión → Notificaciones)
export const AnnouncementDraftSchema = z.object({ id: z.string().min(1), status: z.literal('draft') });

// [receive]: aviso en vivo → arriba de la lista; ignora duplicados (reenvío por Last-Event-ID)
export function receive(inbox: Inbox, n: AppNotification): Inbox {
  if (inbox.items.some((i) => i.id === n.id)) return inbox;
  return { ...inbox, items: [n, ...inbox.items], unread: inbox.unread + (n.isRead ? 0 : 1), total: inbox.total === undefined ? undefined : inbox.total + 1 };
}

// [markOne]: marca un aviso como leído (sin tocar los demás)
export function markOne(inbox: Inbox, id: string): Inbox {
  const target = inbox.items.find((i) => i.id === id);
  if (!target || target.isRead) return inbox;
  return { ...inbox, items: inbox.items.map((i) => (i.id === id ? { ...i, isRead: true } : i)), unread: Math.max(0, inbox.unread - 1) };
}

// [unmarkOne · 2026-11-27]: una leída vuelve a pendiente (+1 en la campana) | Función pura (inmutable)
export function unmarkOne(inbox: Inbox, id: string): Inbox {
  const target = inbox.items.find((i) => i.id === id);
  if (!target || !target.isRead) return inbox;
  return { ...inbox, items: inbox.items.map((i) => (i.id === id ? { ...i, isRead: false } : i)), unread: inbox.unread + 1 };
}

// [markAll]: bandeja completa leída
export const markAll = (inbox: Inbox): Inbox => ({ ...inbox, items: inbox.items.map((i) => ({ ...i, isRead: true })), unread: 0 });

// [isInternalHref]: solo rutas relativas del sitio → nunca se navega a un dominio externo desde un aviso | [Seguridad]: evita open redirect
export const isInternalHref = (href: string | undefined): href is string => !!href && href.startsWith('/') && !href.startsWith('//');

// [appendPage]: «Cargar más» → añade la página siguiente al final, sin duplicar ids (un aviso en vivo pudo desplazar la paginación)
export function appendPage(inbox: Inbox, next: Inbox): Inbox {
  const seen = new Set(inbox.items.map((i) => i.id)); // `Set` (ES2015): búsqueda O(1)
  return { ...next, items: [...inbox.items, ...next.items.filter((i) => !seen.has(i.id))] };
}

// [removeOne]: quita un aviso; si no estaba leído, baja el contador
export function removeOne(inbox: Inbox, id: string): Inbox {
  const target = inbox.items.find((i) => i.id === id);
  if (!target) return inbox;
  return {
    ...inbox,
    items: inbox.items.filter((i) => i.id !== id),
    unread: target.isRead ? inbox.unread : Math.max(0, inbox.unread - 1),
    total: inbox.total === undefined ? undefined : Math.max(0, inbox.total - 1),
  };
}

// [clearRead]: «Borrar leídas» → solo quedan las pendientes (el contador no cambia)
export function clearRead(inbox: Inbox): Inbox {
  const items = inbox.items.filter((i) => !i.isRead);
  const removed = inbox.items.length - items.length;
  return { ...inbox, items, total: inbox.total === undefined ? undefined : Math.max(0, inbox.total - removed) };
}

// [hasMore]: ¿hay otra página? (sin `total` → la respuesta era la campana: no se pagina)
export const hasMore = (inbox: Inbox | null): boolean => !!inbox && inbox.total !== undefined && inbox.items.length < inbox.total;

// [plainText · 2026-11-30]: el mensaje ahora puede traer Markdown (RTE) → en las vistas de una línea (campana, lista) se quitan las marcas
//   (**, ##, viñetas, «1.») y se juntan las líneas | Función pura | [Paradigma]: Funcional (cadena de `replace`)
export const plainText = (md: string): string =>
  md.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*(#{1,4}\s+|[-*•]\s+|\d+[.)]\s+)/gm, '').replace(/\s*\n+\s*/g, ' · ').trim();
