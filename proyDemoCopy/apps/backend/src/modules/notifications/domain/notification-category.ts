import { NotificationType } from './entities/notification.entity';
// [NotificationCategory · 2026-11-22 · diseños 58 / 58.1 / 58.2]: categoría de cada aviso (pestañas de la campana y del historial + preferencias por categoría)
// SSOT en el dominio: se calcula UNA vez al publicar (columna `category`) a partir del tipo y del enlace → ningún módulo emisor tiene que cambiar
// [Patrón]: Value Object (catálogo cerrado) + Pure Function (categoryOf) | [Principio]: SSOT + OCP (un emisor nuevo con otra ruta = una regla más) | [Paradigma]: Funcional

export const NOTIFICATION_CATEGORIES = [
  'announcements', // Avisos del administrador
  'exams', // Exámenes, notas y logros
  'courses', // Cursos y compras
  'content', // Recursos revisados (currículo)
  'community', // Foros
  'reports', // Reportes exportados
  'account', // Seguridad de la cuenta (siempre activa)
  'system', // Resto
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

// [ALWAYS_ON]: avisos de seguridad (verificar correo, restablecer contraseña, nuevo dispositivo) → no se pueden desactivar
export const ALWAYS_ON: ReadonlySet<NotificationCategory> = new Set(['account']);

// [BY_TYPE]: tipos con categoría propia | `Partial<Record>` (TS): SYSTEM no está → decide el enlace
const BY_TYPE: Partial<Record<NotificationType, NotificationCategory>> = {
  [NotificationType.QUIZ_PUBLISHED]: 'exams',
  [NotificationType.SCORE]: 'exams',
  [NotificationType.ACHIEVEMENT]: 'exams',
  [NotificationType.EMAIL_VERIFY]: 'account',
  [NotificationType.PASSWORD_RESET]: 'account',
  [NotificationType.LOGIN_DEVICE]: 'account',
};

// [BY_HREF]: prefijo de la ruta → categoría (en orden; el primero que coincide gana)
const BY_HREF: ReadonlyArray<readonly [string, NotificationCategory]> = [
  ['/admin/reports', 'reports'],
  ['/admin/curriculum', 'content'],
  ['/resources', 'content'],
  ['/foros', 'community'],
  ['/courses', 'courses'],
  ['/quiz', 'exams'],
  ['/certificados', 'exams'],
];

// [categoryOf]: tipo + payload → categoría | aviso del ADMIN (payload.announcement) → «announcements» | Función pura
export function categoryOf(type: NotificationType, payload?: Record<string, unknown> | null): NotificationCategory {
  if (payload?.['announcement'] === true) return 'announcements';
  const byType = BY_TYPE[type];
  if (byType) return byType;
  const href = typeof payload?.['href'] === 'string' ? payload['href'] : '';
  return BY_HREF.find(([prefix]) => href.startsWith(prefix))?.[1] ?? 'system';
}
