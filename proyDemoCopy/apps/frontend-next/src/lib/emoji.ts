// [shownEmoji · 2026-11-27 · pedido del usuario «no se renderizan los emojis, salen caracteres mal (:job:)»]: solo un emoji Unicode real se muestra;
//   un «:shortcode:», texto o un trozo suelto de emoji (sustituto UTF-16 cortado) → "" y la vista pone su marcador o deja elegir otro
//   `\p{Extended_Pictographic}` (RegExp Unicode, ES2018) · `encodeURIComponent` (JS) lanza URIError ante un sustituto suelto
// [Patrón]: Guard / Normalizer en la frontera de la vista | [Principio]: Fail Soft | [Paradigma]: Funcional (función pura) — espejo de `shownEmoji` en Angular (polyglot.ts)
export function shownEmoji(s?: string | null): string {
  const t = (s ?? "").trim();
  if (!t || !/\p{Extended_Pictographic}/u.test(t) || /[A-Za-z:]/.test(t)) return "";
  try {
    encodeURIComponent(t); // Emoji cortado a la mitad → URIError
    return t;
  } catch {
    return "";
  }
}
