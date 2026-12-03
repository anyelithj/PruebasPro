import { Award, BookOpen, CircleHelp, FileBarChart, GraduationCap, Megaphone, MessagesSquare, ShieldCheck, type LucideIcon } from "lucide-react";
// [notification-categories · 2026-11-22 · diseños 58 / 43]: icono y tono por categoría de aviso (la categoría la calcula NestJS · domain/notification-category.ts)
// El nombre visible sale del diccionario (topbar.categories) → aquí solo lo visual | [Patrón]: Lookup Table | [Principio]: SSOT (misma lista que el backend) | [Paradigma]: Declarativo

export const NOTIFICATION_CATEGORIES = ["announcements", "exams", "courses", "content", "community", "reports", "account", "system"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

// `Readonly<Record<…>>` (TS): una entrada por categoría (una nueva rompe la compilación hasta tener icono)
export const CATEGORY_META: Readonly<Record<NotificationCategory, { icon: LucideIcon; tone: string }>> = {
  announcements: { icon: Megaphone, tone: "bg-tone-brand-soft text-tone-brand" },
  exams: { icon: Award, tone: "bg-tone-warning-soft text-tone-warning" },
  courses: { icon: GraduationCap, tone: "bg-tone-info-soft text-tone-info" },
  content: { icon: BookOpen, tone: "bg-tone-success-soft text-tone-success" },
  community: { icon: MessagesSquare, tone: "bg-tone-info-soft text-tone-info" },
  reports: { icon: FileBarChart, tone: "bg-muted text-foreground" },
  account: { icon: ShieldCheck, tone: "bg-tone-danger-soft text-tone-danger" },
  system: { icon: CircleHelp, tone: "bg-muted text-muted-foreground" },
};

// [asCategory]: valor del servidor → categoría conocida (desconocida o ausente → «system») | Función pura
export const asCategory = (v: unknown): NotificationCategory => (NOTIFICATION_CATEGORIES.includes(v as NotificationCategory) ? (v as NotificationCategory) : "system");

// [relativeTime]: «hace 10 min», «ayer»… | `Intl.RelativeTimeFormat` (ECMA-402) en el idioma activo · sin librerías | Función pura
const STEPS: ReadonlyArray<readonly [Intl.RelativeTimeFormatUnit, number]> = [["second", 60], ["minute", 60], ["hour", 24], ["day", 7], ["week", 4.35], ["month", 12], ["year", Infinity]];
export function relativeTime(iso: string, locale: string, now = Date.now()): string {
  let v = (new Date(iso).getTime() - now) / 1000; // Negativo = pasado
  for (const [unit, size] of STEPS) {
    if (Math.abs(v) < size) return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(Math.round(v), unit);
    v /= size;
  }
  return "";
}
