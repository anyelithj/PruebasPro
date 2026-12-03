import * as z from 'zod'; // [Tree-shaking · Zod 4]: import de namespace
// [Modelo Assessment · Dominio · 2026-11-22 · docs/diseno_evaluacion_competencias.md]: escala EAD, tareas y resultados por destreza (contrato de /api/assessment/*) + reglas puras
// [Patrón]: Schema-First (Zod) | [Principio]: SSOT + Type-Safe (cada respuesta se valida antes de llegar a la UI) | [Paradigma]: Funcional

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export const EAD_MAX = 210;

export const ScaleSchema = z.object({ max: z.number(), bands: z.array(z.object({ level: z.string(), start: z.number() })) });
export type Scale = z.infer<typeof ScaleSchema>;

export const TaskSchema = z.object({
  id: z.string(),
  language: z.string(),
  level: z.string(),
  skill: z.enum(['reading', 'listening', 'writing', 'speaking']),
  title: z.string(),
  prompt: z.string(),
  minWords: z.number(),
  maxWords: z.number(),
  minSeconds: z.number().default(15), // [Fase 3 · Speaking]: duración de la respuesta oral
  maxSeconds: z.number().default(180),
  // [2026-11-26 · RF-154/155]: Reading (texto) · Listening (texto oculto que se escucha) · preguntas cerradas (la clave `answer` solo llega al docente) · minutos de la sección
  passage: z.string().default(''),
  questions: z.array(z.object({ prompt: z.string(), options: z.array(z.string()), answer: z.number().optional() })).default([]),
  timeMinutes: z.number().default(20),
});
export type AssessmentTask = z.infer<typeof TaskSchema>;

export const CriterionSchema = z.object({
  key: z.string(),
  nameEs: z.string(),
  score: z.number().nullable(),
  evidence: z.string(),
  commentEs: z.string(),
});
export type Criterion = z.infer<typeof CriterionSchema>;

export const ScoreSchema = z.object({
  id: z.string(),
  skill: z.string(),
  language: z.string(),
  level: z.string(),
  response: z.string(),
  rubric: z.array(CriterionSchema),
  percent: z.number().nullable(),
  ead: z.number().nullable(),
  band: z.string().nullable(),
  grade: z.string().nullable(),
  status: z.enum(['provisional', 'validated']),
  source: z.enum(['rule', 'ai', 'teacher']),
  model: z.string(),
  reviewNote: z.string().default(''),
  metrics: z.record(z.string(), z.number()).nullable().default(null), // [Fase 3]: palabras/min, pausas, racha, tiempo hablando
  createdAt: z.string(),
  task: z.object({ title: z.string(), prompt: z.string() }).nullable(),
});
export type SkillScore = z.infer<typeof ScoreSchema>;

export type TaskSkill = 'writing' | 'speaking'; // [Fase 3]: destrezas productivas con tarea
export type Skill = 'reading' | 'listening' | 'writing' | 'speaking'; // [2026-11-26]: las 4 destrezas de la convocatoria
export const SKILLS: readonly Skill[] = ['reading', 'listening', 'writing', 'speaking'];
export interface NewTask {
  language: string;
  level: string;
  skill: Skill; // [2026-11-26]: también Reading y Listening (consignas del examen de nivel)
  passage?: string;
  questions?: { prompt: string; options: string[]; answer: number }[];
  timeMinutes?: number;
  title: string;
  prompt: string;
  minWords: number;
  maxWords: number;
  minSeconds?: number;
  maxSeconds?: number;
}

// [wordCount]: palabras del texto (mismo criterio que NestJS y FastAPI: separadas por espacios) | Pura
export const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length;

// [lengthIssue]: ¿el texto cumple el rango de la tarea? 'short' | 'long' | null | Pura (el botón «Enviar» se activa solo con null)
export function lengthIssue(text: string, task: Pick<AssessmentTask, 'minWords' | 'maxWords'>): 'short' | 'long' | null {
  const n = wordCount(text);
  if (task.maxWords && n > task.maxWords) return 'long';
  return n < Math.max(1, task.minWords) ? 'short' : null;
}

// [eadPercent]: EAD → ancho de la barra (0–100 %) | Pura
export const eadPercent = (ead: number | null): number => (ead === null ? 0 : Math.round((100 * ead) / EAD_MAX));

// ───── Convocatoria del examen de nivel · 2026-11-26 · RF-154/155/159/161 ─────
// [Esquemas Zod]: lo que devuelve NestJS /assessment/sittings (frontera de confianza del navegador) | [Patrón]: Schema Validation
export const SittingSectionSchema = z.object({
  skill: z.enum(['reading', 'listening', 'writing', 'speaking']),
  task: TaskSchema.omit({ language: true, level: true }).nullable(),
  startedAt: z.string().nullable(),
  submittedAt: z.string().nullable(),
  deadline: z.string().nullable(),
  plays: z.number(),
  score: z.object({ id: z.string(), percent: z.number().nullable(), ead: z.number().nullable(), band: z.string().nullable(), grade: z.string().nullable(), status: z.enum(['provisional', 'validated']) }).nullable(),
});
export type SittingSection = z.infer<typeof SittingSectionSchema>;

export const SittingSchema = z.object({
  id: z.string(),
  language: z.string(),
  level: z.string(),
  status: z.enum(['in_progress', 'pending_review', 'certified', 'not_certified']),
  globalEad: z.number().nullable(),
  certifiedLevel: z.string().nullable(),
  weakest: z.enum(['reading', 'listening', 'writing', 'speaking']).nullable(),
  certificateId: z.string().nullable(),
  createdAt: z.string(),
  recommendations: z.array(z.object({ label: z.string(), href: z.string() })),
  sections: z.array(SittingSectionSchema),
});
export type Sitting = z.infer<typeof SittingSchema>;

export const AvailabilitySchema = z.object({ missing: z.array(z.string()), canStart: z.boolean(), nextAt: z.string().nullable(), openSittingId: z.string().nullable() });
export type Availability = z.infer<typeof AvailabilitySchema>;

export const MAX_PLAYS = 2; // [RF-155]: máximo de reproducciones del audio de Listening (= NestJS)

// [currentSection]: primera sección sin entregar (la convocatoria va en orden) | null = todas entregadas | Función pura
export const currentSection = (s: Sitting): SittingSection | null => s.sections.find((x) => !x.submittedAt) ?? null;

// [secondsLeft]: segundos que quedan de la sección (≥ 0) según la hora límite del SERVIDOR | null = sección sin abrir
export const secondsLeft = (deadline: string | null, now = Date.now()): number | null => (deadline ? Math.max(0, Math.round((new Date(deadline).getTime() - now) / 1000)) : null);

// [clock]: 125 → «02:05» | `padStart` (ES2017)
export const clock = (s: number): string => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// [parseQuestions · consignas del docente]: bloques separados por una línea en blanco → 1.ª línea = pregunta, el resto = opciones; la correcta empieza por «*»
//   «¿Dónde vive Ana?\n*En Madrid\nEn París» → { prompt, options: ['En Madrid', 'En París'], answer: 0 } | bloques sin «*» o con < 2 opciones se descartan | Función pura
export function parseQuestions(text: string): { prompt: string; options: string[]; answer: number }[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length >= 3)
    .map(([prompt, ...opts]) => ({ prompt: prompt!, options: opts.map((o) => o.replace(/^\*\s*/, '')), answer: opts.findIndex((o) => o.startsWith('*')) }))
    .filter((q) => q.answer >= 0);
}

// [gradeLabel · 2026-11-26 · diseño 33.3 «The 4 Papers»]: calificación → lectura del grado (A = «C2 Ready» en un examen C1 · B = «C1 High» · C = «C1 Pass»)
//   misma regla que gradeOf (NestJS ead-scale.ts) | Función pura (testeada) | [Paradigma]: Funcional
export function gradeLabel(grade: string | null, level: string): string | null {
  const i = CEFR_LEVELS.indexOf(level as (typeof CEFR_LEVELS)[number]);
  if (!grade || i < 0) return null;
  if (grade === 'A') return `${CEFR_LEVELS[Math.min(i + 1, CEFR_LEVELS.length - 1)]} Ready`;
  return `${level} ${grade === 'B' ? 'High' : 'Pass'}`;
}

// [scaleLegend · 2026-11-26]: «C1 Target: 180–199 · C2 Exceptional: 200+» con las anclas de la BD (GET /assessment/scale) | null si el nivel no está en la escala
export function scaleLegend(scale: Scale | null, level: string): { target: string; next: string | null } | null {
  const bands = scale?.bands ?? [];
  const i = bands.findIndex((b) => b.level === level);
  if (i < 0) return null;
  const nxt = bands[i + 1];
  return { target: `${level}: ${bands[i]!.start}–${(nxt?.start ?? (scale!.max + 1)) - 1}`, next: nxt ? `${nxt.level}: ${nxt.start}+` : null };
}
