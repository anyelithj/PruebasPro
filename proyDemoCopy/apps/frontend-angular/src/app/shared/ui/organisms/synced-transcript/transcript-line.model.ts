// [Modelo TranscriptLine · Sprint 9.7 · RF-117/RF-123]: una línea del texto sincronizado — original, IPA (UK y US en inglés), traducción al español, tiempos y hablante | [Patrón]: Value Object (interfaz de solo lectura) | [Principio]: DRY (canciones, diálogos y conversaciones la comparten) | [Paradigma]: Declarativo

export interface TranscriptLine {
  readonly id: string;
  readonly text: string;
  readonly ipa: string; // Variante por defecto (en: UK)
  readonly ipaUs?: string | null; // Solo inglés
  readonly translation: string | null; // null en contenido en español
  readonly start?: number | null; // Segundos desde el inicio del audio
  readonly end?: number | null;
  readonly speaker?: string | null; // Nombre del hablante (diálogos) o «Tú»/«Aula» (conversación)
  readonly note?: string | null; // Corrección suave del avatar (conversación)
  readonly noteFix?: string | null; // [2026-11-09]: frase corregida → se resalta lo que cambió (rojo = tuyo, verde = correcto)
  readonly noteLabel?: string | null; // «Mejor así:»
  readonly wordTiming?: ReadonlyArray<readonly [number, number]> | null; // [2026-11-22 · karaoke]: (inicio, fin) por palabra, fracción 0–1 de la línea
}

// [sungWords · 2026-11-22 · karaoke]: cuántas palabras de la línea ya empezaron a sonar con avance `p` (0–1) | Función pura
//   con marcas reales (una por palabra visible) → palabras cuyo inicio ya pasó · sin marcas (o desparejadas) → reparto por letras (estimación de 2026-11-10)
export function sungWords(words: readonly string[], p: number, timing?: ReadonlyArray<readonly [number, number]> | null): number {
  if (p <= 0) return 0;
  if (p >= 1) return words.length;
  if (timing && timing.length === words.length) return timing.filter(([start]) => start <= p).length;
  const total = words.reduce((n, x) => n + x.length + 1, 0);
  let acc = 0;
  return words.findIndex((x) => (acc += x.length + 1) / total >= p) + 1; // `+ 1`: la palabra en curso ya se marca
}

// [lineProgress · 2026-10-23]: avance 0–1 dentro de la línea actual (marcador de karaoke palabra a palabra); null si la línea no tiene inicio y fin | Función pura
export function lineProgress(line: TranscriptLine | undefined, t: number): number | null {
  if (line?.start == null || line.end == null || line.end <= line.start) return null;
  return Math.min(Math.max((t - line.start) / (line.end - line.start), 0), 1); // `Math.min/max`: acota a [0, 1]
}

// [lineAt]: índice de la línea que suena en el segundo `t` (la última cuyo inicio ya pasó y cuyo fin no) | Función pura O(n) — las letras tienen pocas líneas
export function lineAt(lines: readonly TranscriptLine[], t: number): number {
  let current = -1;
  lines.forEach((l, i) => {
    if (l.start != null && l.start <= t && (l.end == null || t < l.end)) current = i;
  });
  return current;
}

// [markWhy · 2026-11-10]: «Se dice X, no Y» → X en verde y Y en rojo tachado (el resto, texto normal) | Función pura
export const WRONG_CLS = 'rounded bg-tone-danger-soft px-0.5 text-tone-danger line-through';
export const RIGHT_CLS = 'rounded bg-tone-success-soft px-0.5 font-semibold text-tone-success';
export function markWhy(why: string): { text: string; cls: string }[] {
  const m = /(se dice\s+)[«"']?(.+?)[»"']?(\s*,\s*no\s+)[«"']?(.+?)[»"']?(?=\s*(?:[.;·]|$))/i.exec(why);
  if (!m) return [{ text: why, cls: '' }];
  const end = m.index + m[0].length;
  return [
    { text: why.slice(0, m.index) + m[1], cls: '' },
    { text: m[2]!, cls: RIGHT_CLS },
    { text: m[3]!, cls: '' },
    { text: m[4]!, cls: WRONG_CLS },
    { text: why.slice(end), cls: '' },
  ].filter((p) => p.text);
}
