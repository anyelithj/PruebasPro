import { bandOf, CEFR, type Anchors, type Cefr } from './ead-scale';
import type { Skill } from './entities/assessment.entity';
// [Convocatoria de nivel · 2026-11-26 · RF-154/155/159/161 · docs/Información de exámenes y el avatar.docx]: reglas PURAS del examen de nivel con las cuatro destrezas
//   orden de secciones · cronómetro por sección · máx. 2 audios en Listening · corrección por clave (Reading/Listening) · resultado (nivel = destreza MÁS BAJA)
//   · límite de 3 convocatorias por idioma y nivel cada 30 días · recomendaciones por la destreza más débil
// [Patrón]: Domain Service puro (sin I/O → Jest sin BD) + Specification | [Principio]: SRP + SSOT (las anclas llegan de la BD) | [Paradigma]: Funcional

export const SECTIONS: readonly Skill[] = ['reading', 'listening', 'writing', 'speaking']; // Orden de la convocatoria (`readonly`, TS)
export const MAX_LISTENING_PLAYS = 2; // [RF-155]: el audio se escucha como máximo 2 veces (sin transcripción)
export const MAX_SITTINGS = 3; // [Regla 8]: máx. 3 convocatorias por idioma y nivel…
export const SITTING_WINDOW_DAYS = 30; // …cada 30 días
export const GRACE_SECONDS = 30; // Margen de red al entregar una sección cuyo tiempo terminó (el navegador entrega solo al llegar a 0)

// [ClosedQuestion]: pregunta cerrada de Reading/Listening (opción múltiple, V/F = 2 opciones) · `answer` = índice correcto (NUNCA se envía al alumno)
export interface ClosedQuestion {
  prompt: string;
  options: string[];
  answer: number;
}

// [SectionState]: estado de una sección dentro de la convocatoria (jsonb `sections`)
export interface SectionState {
  taskId: string;
  startedAt?: string; // ISO · lo fija el SERVIDOR al abrir la sección (cronómetro no manipulable)
  submittedAt?: string;
  scoreId?: string; // skill_scores.id con la nota de esta destreza
  plays?: number; // Listening: reproducciones usadas
}

export type SittingStatus = 'in_progress' | 'pending_review' | 'certified' | 'not_certified';

// [gradeClosed]: % de aciertos con la clave · respuestas que faltan = fallo | `reduce` (ES5) | Función pura
export function gradeClosed(questions: readonly ClosedQuestion[], answers: readonly (number | null)[]): number {
  if (!questions.length) return 0;
  const ok = questions.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
  return Math.round((1000 * ok) / questions.length) / 10; // Un decimal (p. ej. 92,5 %)
}

// [deadline]: hora límite de la sección = inicio + minutos | null si aún no empezó
export const deadlineOf = (s: SectionState, minutes: number): Date | null => (s.startedAt ? new Date(new Date(s.startedAt).getTime() + minutes * 60_000) : null);

// [isLate]: entrega fuera de tiempo (más allá del margen) → se rechaza | `Date.getTime` (JS)
export const isLate = (s: SectionState, minutes: number, now = new Date()): boolean => {
  const d = deadlineOf(s, minutes);
  return !!d && now.getTime() > d.getTime() + GRACE_SECONDS * 1000;
};

// [canStart]: ¿quedan convocatorias en la ventana? `previous` = fechas de las convocatorias del mismo idioma y nivel
export function canStart(previous: readonly Date[], now = new Date()): { ok: boolean; next: Date | null } {
  const since = now.getTime() - SITTING_WINDOW_DAYS * 86_400_000;
  const inWindow = previous.filter((d) => d.getTime() >= since).sort((a, b) => a.getTime() - b.getTime());
  if (inWindow.length < MAX_SITTINGS) return { ok: true, next: null };
  return { ok: false, next: new Date(inWindow[inWindow.length - MAX_SITTINGS]!.getTime() + SITTING_WINDOW_DAYS * 86_400_000) }; // Se libera cuando la más antigua sale de la ventana
}

// [SkillResult]: lo que el resultado necesita de cada nota
export interface SkillResult {
  skill: Skill;
  ead: number | null;
  status: 'provisional' | 'validated';
}

// [sittingOutcome · RF-159]: con las 4 notas → provisional (falta validar) · certificada (todas ≥ inicio del nivel) · no certificada
//   nivel certificado = banda de la destreza MÁS BAJA · EAD global = media (informativa) | null mientras falte alguna destreza
export function sittingOutcome(results: readonly SkillResult[], level: Cefr, a: Anchors): { status: SittingStatus; certified: Cefr | 'Pre-A1' | null; globalEad: number | null; weakest: Skill | null } {
  const bySkill = new Map(results.map((r) => [r.skill, r]));
  if (SECTIONS.some((s) => !bySkill.has(s) || bySkill.get(s)!.ead === null)) return { status: 'in_progress', certified: null, globalEad: null, weakest: null };
  const eads = SECTIONS.map((s) => bySkill.get(s)!.ead!);
  const min = Math.min(...eads);
  const weakest = SECTIONS[eads.indexOf(min)]!;
  const globalEad = Math.round((100 * eads.reduce((n, e) => n + e, 0)) / eads.length) / 100;
  // [Regla 9]: una nota provisional (propuesta del LLM) nunca certifica
  if (results.some((r) => r.status === 'provisional')) return { status: 'pending_review', certified: null, globalEad, weakest };
  const band = bandOf(min, a);
  const reached = band !== 'Pre-A1' && CEFR.indexOf(band) >= CEFR.indexOf(level);
  // El certificado es del nivel PRESENTADO (no de uno superior aunque una banda lo alcance): «C2 Ready» va como calificación A
  return { status: reached ? 'certified' : 'not_certified', certified: reached ? level : band, globalEad, weakest };
}

// [RECOMMENDATIONS · RF-161]: actividades de refuerzo por destreza (rutas reales del portal) | [Patrón]: Lookup Table
export const RECOMMENDATIONS: Readonly<Record<Skill, ReadonlyArray<{ label: string; href: string }>>> = {
  reading: [
    { label: 'Lecturas graduadas', href: '/lectura' },
    { label: 'Reglas gramaticales', href: '/resources?kind=grammar_rule' },
  ],
  listening: [
    { label: 'Canciones con letra', href: '/musica' },
    { label: 'Biblioteca de diálogos', href: '/dialogos/biblioteca' },
  ],
  writing: [
    { label: 'Corrector de redacción', href: '/redaccion' },
    { label: 'Errores frecuentes', href: '/resources?kind=common_error' },
  ],
  speaking: [
    { label: 'Conversar con el avatar', href: '/dialogos' },
    { label: 'Pronunciación', href: '/resources?kind=pronunciation' },
  ],
};
