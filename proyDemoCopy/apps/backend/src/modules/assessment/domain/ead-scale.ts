// [EAD · Escala Aula de Dominio 0–210 · 2026-11-22 · docs/diseno_evaluacion_competencias.md §2]: % de aciertos o de rúbrica → puntuación de la escala, banda MCER y calificación
// Las anclas (inicio de cada banda) llegan de la BD (tabla scale_anchors) → aquí solo la regla | [Patrón]: Domain Service puro | [Principio]: SSOT (anclas en BD) + SRP | [Paradigma]: Funcional (sin I/O → Jest sin BD)

export const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Cefr = (typeof CEFR)[number];
export type Anchors = Readonly<Record<Cefr, number>>; // Nivel → inicio de su banda (A1 100 … C2 200)
export type Grade = 'A' | 'B' | 'C';

export const EAD_MAX = 210;
export const PASS_PERCENT = 70; // = aprobado actual de los exámenes (regla de negocio vigente)
export const NEXT_PERCENT = 90; // Desde aquí el examen de nivel L informa la banda L+1

const clamp = (n: number) => Math.min(Math.max(n, 0), EAD_MAX); // `Math.min/max`: acota a [0, 210]
const width = (level: Cefr, a: Anchors) => {
  const i = CEFR.indexOf(level);
  return i < CEFR.length - 1 ? a[CEFR[i + 1]] - a[level] : EAD_MAX - a[level]; // C2: hasta el tope de la escala
};

// [toEad]: tramos lineales — 0 % → inicio(L) − 20 · 70 % → inicio(L) · 90 % → inicio(L+1) · 100 % → +10 más (tope 210)
export function toEad(percent: number, level: Cefr, a: Anchors): number {
  const start = a[level];
  const w = width(level, a);
  const p = Math.min(Math.max(percent, 0), 100);
  const ead =
    p < PASS_PERCENT
      ? start - 20 + (p / PASS_PERCENT) * 20
      : p < NEXT_PERCENT
        ? start + ((p - PASS_PERCENT) / (NEXT_PERCENT - PASS_PERCENT)) * w
        : start + w + ((p - NEXT_PERCENT) / (100 - NEXT_PERCENT)) * 10;
  return Math.round(clamp(ead));
}

// [bandOf]: banda más alta cuyo inicio ya se alcanzó · por debajo de A1 → «Pre-A1»
export function bandOf(ead: number, a: Anchors): Cefr | 'Pre-A1' {
  return [...CEFR].reverse().find((l) => ead >= a[l]) ?? 'Pre-A1';
}

// [gradeOf]: A = alcanza la banda siguiente («C2 Ready» en un examen C1) · B = mitad alta de la banda · C = mitad baja · null = no aprueba el nivel
export function gradeOf(ead: number, level: Cefr, a: Anchors): Grade | null {
  const start = a[level];
  const w = width(level, a);
  if (ead >= start + w) return 'A';
  if (ead >= start + w / 2) return 'B';
  return ead >= start ? 'C' : null;
}

// [certifiedLevel]: el nivel certificado lo marca la destreza MÁS BAJA (una fuerte no tapa una débil) | null si falta alguna destreza
export function certifiedLevel(eads: readonly (number | null)[], a: Anchors): Cefr | 'Pre-A1' | null {
  if (!eads.length || eads.some((e) => e === null)) return null;
  return bandOf(Math.min(...(eads as number[])), a);
}
