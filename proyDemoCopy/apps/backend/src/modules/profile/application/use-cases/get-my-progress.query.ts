import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
// [GetMyProgressQuery · 2026-11-26 · pedido del usuario «Progreso: lo que falta de la interfaz 36»]: indicadores del alumno calculados de la BD
//   · asimilación = su precisión media frente a la media de la plataforma (tabla scores)
//   · ritmo oral = palabras/min y pausas medias de sus últimas 20 partidas habladas (fluency_metrics)
//   · precisión léxica = tarjetas consolidadas (≥ 3 repasos acertados seguidos en el SM-2 de flashcard_states)
//   · destrezas = última nota EAD de cada destreza (skill_scores) · matriz MCER = horas y % de sus cursos por nivel (course_enrollments × courses)
//     + nivel certificado (level_sittings) · insignias = logros (achievements) | nada se inventa: sin datos → null / lista vacía
// [Patrón]: Query (CQRS ligero, read model con SQL agregado) | [Principio]: SRP + SSOT (los datos viven en sus tablas) | [Paradigma]: Declarativo (SQL) + async/await
// ponytail: SQL directo sobre tablas de otros módulos (lectura); si crecen, mover a vistas materializadas o a un puerto por módulo

export const CEFR_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

export interface MyProgress {
  assimilation: { mine: number; platform: number; deltaPct: number } | null;
  speech: { wordsPerMinute: number; pausesPerAttempt: number; attempts: number } | null;
  lexical: { consolidated: number; studying: number };
  skills: Array<{ skill: string; ead: number | null; percent: number | null; band: string | null; grade: string | null; level: string; status: string }>;
  levels: Array<{ level: string; courses: number; hours: number; hoursDone: number; progress: number; completed: number; certified: boolean }>;
  badges: { total: number; recent: Array<{ code: string; title: string; unlockedAt: string }> };
}

type Row = Record<string, string | number | null>;
const num = (v: unknown): number => Number(v ?? 0) || 0; // `Number` (JS): los agregados de PostgreSQL llegan como texto

@Injectable()
export class GetMyProgressQuery {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async execute(userId: string): Promise<MyProgress> {
    // `Promise.all` (ES2015): las 7 consultas son independientes → en paralelo | parámetros `$1` (pg): sin inyección SQL
    const [acc, speech, lex, skills, levels, certified, badges] = await Promise.all([
      this.db.query(`SELECT AVG(accuracy) FILTER (WHERE user_id = $1) AS mine, AVG(accuracy) AS platform FROM scores`, [userId]) as Promise<Row[]>,
      this.db.query(
        `SELECT AVG(words_per_minute) AS wpm, AVG(pauses) AS pauses, COUNT(*) AS n
           FROM (SELECT words_per_minute, pauses FROM fluency_metrics WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20) t`,
        [userId],
      ) as Promise<Row[]>,
      this.db.query(`SELECT COUNT(*) FILTER (WHERE repetitions >= 3) AS consolidated, COUNT(*) AS studying FROM flashcard_states WHERE user_id = $1`, [userId]) as Promise<Row[]>,
      // `DISTINCT ON` (PostgreSQL): la nota más reciente de cada destreza
      this.db.query(
        `SELECT DISTINCT ON (skill) skill, ead, percent, band, grade, level, status FROM skill_scores WHERE user_id = $1 ORDER BY skill, created_at DESC`,
        [userId],
      ) as Promise<Row[]>,
      this.db.query(
        `SELECT c.level, COUNT(*) AS courses, SUM(c.duration_hours) AS hours, SUM(c.duration_hours * e.progress / 100.0) AS hours_done,
                AVG(e.progress) AS progress, COUNT(*) FILTER (WHERE e.progress >= 100) AS completed
           FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE e.user_id = $1 GROUP BY c.level`,
        [userId],
      ) as Promise<Row[]>,
      this.db.query(`SELECT DISTINCT certified_level FROM level_sittings WHERE user_id = $1 AND status = 'certified' AND certified_level IS NOT NULL`, [userId]) as Promise<Row[]>,
      this.db.query(
        `SELECT code, title, unlocked_at, COUNT(*) OVER () AS total FROM achievements WHERE user_id = $1 ORDER BY unlocked_at DESC LIMIT 3`,
        [userId],
      ) as Promise<Row[]>,
    ]);
    const a = acc[0];
    const s = speech[0];
    const certifiedSet = new Set(certified.map((r) => String(r.certified_level)));
    return {
      assimilation: a?.mine == null || !num(a.platform) ? null : { mine: num(a.mine), platform: num(a.platform), deltaPct: Math.round(((num(a.mine) - num(a.platform)) / num(a.platform)) * 100) },
      speech: s && num(s.n) > 0 ? { wordsPerMinute: Math.round(num(s.wpm)), pausesPerAttempt: Math.round(num(s.pauses) * 10) / 10, attempts: num(s.n) } : null,
      lexical: { consolidated: num(lex[0]?.consolidated), studying: num(lex[0]?.studying) },
      skills: skills.map((r) => ({ skill: String(r.skill), ead: r.ead == null ? null : num(r.ead), percent: r.percent == null ? null : Math.round(num(r.percent) * 10) / 10, band: (r.band as string) ?? null, grade: (r.grade as string) ?? null, level: String(r.level), status: String(r.status) })),
      // Las 6 bandas siempre (sin cursos → ceros) para pintar la matriz completa A1 → C2
      levels: CEFR_ORDER.map((level) => {
        const r = levels.find((x) => x.level === level);
        return { level, courses: num(r?.courses), hours: num(r?.hours), hoursDone: Math.round(num(r?.hours_done)), progress: Math.round(num(r?.progress)), completed: num(r?.completed), certified: certifiedSet.has(level) };
      }),
      badges: { total: num(badges[0]?.total), recent: badges.map((r) => ({ code: String(r.code), title: String(r.title), unlockedAt: new Date(String(r.unlocked_at)).toISOString() })) },
    };
  }
}
