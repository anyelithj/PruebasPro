// [notification-rules · 2026-11-26 · Fix build «You're importing a module that depends on next/headers»]: tipos, etiquetas y vista previa SIN dependencias
//   de servidor → los usa el Client Component RuleForm; las llamadas a NestJS viven en notification-rules-api.ts (solo servidor)
// [Principio]: SRP + separación cliente/servidor (Next.js App Router) | [Paradigma]: Funcional

// `export interface` (TS): espejo de EffectiveRule de NestJS
export interface NotificationRule {
  event: string;
  label: string;
  category: string;
  audience: string;
  vars: string[];
  enabled: boolean;
  email: boolean;
  title: string;
  body: string;
  customized: boolean;
  defaults: { title: string; body: string; email: boolean };
  sent30d?: number;
  updatedAt: string | null;
}
export interface RulePatch {
  enabled?: boolean;
  email?: boolean;
  title?: string | null;
  body?: string | null;
}

// [CATEGORY_LABEL]: categoría del aviso → nombre (mismas categorías que la bandeja y las preferencias del usuario)
export const CATEGORY_LABEL: Readonly<Record<string, string>> = {
  announcements: "Avisos", exams: "Exámenes", courses: "Cursos", content: "Contenido", community: "Comunidad", reports: "Reportes", account: "Cuenta", system: "Sistema",
};

// [renderPreview]: misma regla que `render` de NestJS → vista previa con «{variable}» visible si no hay valor | Función pura
export const renderPreview = (template: string, vars: Readonly<Record<string, string>>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m).replace(/\s{2,}/g, " ").trim();

// [Variables legibles · 2026-11-27 · «no debe usar lenguaje técnico… el texto sin las {}»]: en pantalla cada {via} se ve como [medio de pago] y la
//   vista previa usa datos de ejemplo; al GUARDAR se vuelve a {via} (lo que entiende NestJS) | [Patrón]: Adapter (texto de la UI ↔ plantilla)
//   [Principio]: SRP + la BD guarda la plantilla técnica, la persona ve palabras | [Paradigma]: Funcional (funciones puras, testeadas)
export const VAR_LABEL: Readonly<Record<string, string>> = {
  via: "medio de pago", courses: "cursos comprados", topic: "tema", note: "comentario", thread: "hilo", author: "autor", excerpt: "fragmento del mensaje",
  format: "formato", error: "motivo del error", title: "título del examen", percent: "porcentaje", skill: "destreza", ead: "puntuación",
  device: "dispositivo", ip: "dirección IP", date: "fecha", level: "nivel",
};
const VAR_SAMPLE: Readonly<Record<string, string>> = {
  via: "Mercado Pago", courses: "Inglés A1", topic: "Saludos", note: "Buen trabajo.", thread: "Dudas de gramática", author: "Ana", excerpt: "Gracias por la explicación…",
  format: "PDF", error: "El servidor no respondió.", title: "Examen final A1", percent: "85", skill: "Writing", ead: "180", device: "Chrome en Windows",
  ip: "190.0.0.1", date: "27/11/2026", level: "B1",
};
const labelOf = (k: string) => VAR_LABEL[k] ?? k;
// `{via}` → `[medio de pago]`
export const toFriendly = (t: string): string => t.replace(/\{(\w+)\}/g, (_, k: string) => `[${labelOf(k)}]`);
// `[medio de pago]` → `{via}` (solo etiquetas conocidas; un corchete escrito por la persona se respeta)
export const fromFriendly = (t: string): string => {
  const byLabel = new Map(Object.entries(VAR_LABEL).map(([k, l]) => [l, k] as const));
  return t.replace(/\[([^\]]+)\]/g, (m, l: string) => (byLabel.has(l) ? `{${byLabel.get(l)}}` : m));
};
// Vista previa con datos de ejemplo (sin llaves ni corchetes)
export const previewFriendly = (t: string): string => renderPreview(fromFriendly(t), VAR_SAMPLE);
