import type { CSSProperties } from "react";
import { cardLevelColor } from "@aula/ui-tokens/cefr-colors"; // [2026-11-18]: paleta de tarjetas sin verde (cardLevelColor) · [SSOT]: mismo mapa MCER que los certificados (Angular) y el PDF (NestJS)
// [levelTint · 2026-11-18]: publica `--lvl` (acento) y `--lvl-deep` (fondo oscuro) del nivel MCER como estilo en línea → la tarjeta `tint-card` (globals.css) se tiñe
// Equivale a la directiva [aulaLevel] de Angular | [Patrón]: Lookup Table + Design Token | [Principio]: DRY + SSOT | [Paradigma]: Funcional (pura)
// Sin nivel (null/otro) → morado de marca | [A11y]: el color es decorativo; quien la usa muestra el nivel en texto

// `as CSSProperties` (TS): React no tipa las propiedades personalizadas `--*`
export const levelTint = (level?: string | null): CSSProperties => {
  const { color, deep } = cardLevelColor(level);
  return { "--lvl": color, "--lvl-deep": deep } as CSSProperties;
};
