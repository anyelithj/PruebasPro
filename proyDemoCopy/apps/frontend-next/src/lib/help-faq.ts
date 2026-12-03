// [help-faq · 2026-11-22]: constantes y tipos de FAQ SIN dependencias de servidor → importables desde Client Components (FaqForm) | [Principio]: separación servidor/cliente (`next/headers` solo vive en help-api.ts)

export const FAQ_ROLES = ["ALL", "USER", "TEACHER", "ADMIN"] as const; // Mismos valores que faq.entity.ts (HELP_ROLES)
export type FaqRole = (typeof FAQ_ROLES)[number];
export const FAQ_ROLE_LABEL: Readonly<Record<FaqRole, string>> = { ALL: "Todos", USER: "Estudiantes", TEACHER: "Docentes", ADMIN: "Administradores" };
export const FAQ_LOCALES = ["es", "en"] as const; // Idiomas de la interfaz (packages/shared-i18n)
export type FaqStatus = "published" | "archived";

export interface FaqRow {
  id: string;
  question: string;
  answer: string;
  category: string;
  role: FaqRole;
  locale: string;
  manualSlug: string | null;
  status: FaqStatus;
  reviewedAt: string;
}

export interface FaqInput {
  question: string;
  answer: string;
  category: string;
  role: FaqRole;
  locale: string;
  manualSlug?: string;
}
