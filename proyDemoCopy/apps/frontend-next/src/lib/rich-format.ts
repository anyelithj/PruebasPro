// [richFormat · 2026-11-30 · RTE de Notificaciones y Recursos]: aplica negrita, título o listas (Markdown) a la selección [start, end) de un texto
//   → devuelve el texto nuevo y la selección resultante | Función pura (testeada) | espejo de `applyRichFormat` (Angular, rich-text.component.ts)
//   [Patrón]: Command (un formato = una transformación) | [Principio]: SRP | [Paradigma]: Funcional
export type RichFormat = "bold" | "heading" | "bullet" | "number";

export function applyRichFormat(text: string, start: number, end: number, kind: RichFormat): { text: string; start: number; end: number } {
  if (kind === "bold") {
    const inner = text.slice(start, end) || "texto"; // Sin selección → marcador para escribir encima
    return { text: `${text.slice(0, start)}**${inner}**${text.slice(end)}`, start: start + 2, end: start + 2 + inner.length };
  }
  // Formatos de línea: de la 1.ª a la última línea tocadas | `lastIndexOf`/`indexOf` (ES5)
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const toIdx = text.indexOf("\n", end);
  const to = toIdx < 0 ? text.length : toIdx;
  const block = text
    .slice(from, to)
    .split("\n")
    .map((l, i) => (kind === "heading" ? "## " : kind === "bullet" ? "- " : `${i + 1}. `) + l.replace(/^(#{1,4}\s+|[-*•]\s+|\d+[.)]\s+)/, "")) // Quita la marca anterior → no se acumulan
    .join("\n");
  return { text: text.slice(0, from) + block + text.slice(to), start: from, end: from + block.length };
}

// [plainText]: Markdown → una línea legible (tablas, campana) | Función pura
export const plainText = (md: string): string =>
  md.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^\s*(#{1,4}\s+|[-*•]\s+|\d+[.)]\s+)/gm, "").replace(/\s*\n+\s*/g, " · ").trim();
