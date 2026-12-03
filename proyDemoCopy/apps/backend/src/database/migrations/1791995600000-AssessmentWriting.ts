import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-22 · Evaluación por destrezas, Fases 1–2 (docs/diseno_evaluacion_competencias.md)]:
//   scale_anchors (inicio de cada banda EAD) · rubric_descriptors (rúbrica MCER de Writing por nivel) · assessment_tasks · skill_scores
// [Siembra]: anclas y descriptores son CONFIGURACIÓN en BD (editables), no texto en el código · descriptores redactados a partir de las escalas ilustrativas del MCER
// [Idempotente]: IF NOT EXISTS + ON CONFLICT DO NOTHING

const ANCHORS: [string, number][] = [['A1', 100], ['A2', 120], ['B1', 140], ['B2', 160], ['C1', 180], ['C2', 200]];

// [criterio, nombre, descriptor por nivel A1…C2] → qué significa un 5 en ese nivel
const WRITING: [string, string, string[]][] = [
  ['task', 'Cumplimiento de la tarea', [
    'Responde a la consigna con frases sencillas sobre sí mismo y datos básicos; incluye lo pedido aunque sea mínimo.',
    'Cubre todos los puntos de la consigna con frases sencillas enlazadas sobre necesidades inmediatas y rutinas.',
    'Cubre todos los puntos con detalle razonable; da información, opiniones breves y razones sencillas.',
    'Desarrolla todos los puntos con argumentos y ejemplos relevantes adecuados al lector y al propósito.',
    'Trata la tarea de forma completa y matizada, con ideas desarrolladas, ejemplos pertinentes y registro adecuado.',
    'Cumple la tarea con total eficacia, persuasión y sutileza; el efecto en el lector es el pretendido en todo momento.',
  ]],
  ['coherence', 'Organización y coherencia', [
    'Enlaza palabras o grupos de palabras con conectores muy básicos («y», «entonces»).',
    'Enlaza frases con conectores sencillos («y», «pero», «porque») en una secuencia lineal.',
    'Texto lineal y cohesionado con conectores frecuentes; párrafos reconocibles.',
    'Texto claro y bien organizado con párrafos y variedad de conectores para relacionar ideas.',
    'Estructura clara y fluida; usa con control mecanismos de organización, conectores y cohesión.',
    'Estructura lógica y eficaz que ayuda al lector; cohesión plena y natural en todo el texto.',
  ]],
  ['range', 'Alcance lingüístico', [
    'Repertorio muy básico de palabras y expresiones aisladas sobre datos personales.',
    'Repertorio de expresiones frecuentes y estructuras sencillas para necesidades cotidianas.',
    'Vocabulario suficiente sobre temas cotidianos, con algunos circunloquios; estructuras variadas pero sencillas.',
    'Vocabulario amplio en su campo y estructuras complejas para expresar puntos de vista sin buscar las palabras.',
    'Amplio repertorio léxico y gramatical, incluidas expresiones idiomáticas, que le permite elegir la formulación adecuada.',
    'Dominio de un repertorio muy amplio, incluidas expresiones idiomáticas y coloquiales, con matices finos de significado.',
  ]],
  ['accuracy', 'Corrección', [
    'Control limitado de pocas estructuras sencillas memorizadas.',
    'Usa estructuras sencillas correctamente aunque comete errores básicos sistemáticos; el mensaje se entiende.',
    'Corrección razonable en contextos habituales; los errores no impiden la comprensión.',
    'Buen control gramatical; los errores no provocan malentendidos y a menudo se autocorrigen.',
    'Alto grado de corrección; los errores son escasos, difíciles de detectar y suelen corregirse.',
    'Control gramatical consistente de un lenguaje complejo, incluso cuando la atención está en otras cosas.',
  ]],
];

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export class AssessmentWriting1791995600000 implements MigrationInterface {
  name = 'AssessmentWriting1791995600000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS "scale_anchors" ("level" varchar(2) PRIMARY KEY, "start" int NOT NULL)`);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "rubric_descriptors" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "skill" varchar(12) NOT NULL, "level" varchar(2) NOT NULL,
        "criterion" varchar(40) NOT NULL, "name_es" varchar(80) NOT NULL, "descriptor_es" text NOT NULL, "position" int NOT NULL DEFAULT 0,
        CONSTRAINT "UQ_rubric_skill_level_criterion" UNIQUE ("skill", "level", "criterion"))`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_rubric_skill_level" ON "rubric_descriptors" ("skill", "level")`);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "assessment_tasks" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "language" varchar(2) NOT NULL, "level" varchar(2) NOT NULL, "skill" varchar(12) NOT NULL,
        "title" varchar(160) NOT NULL, "prompt" text NOT NULL, "min_words" int NOT NULL DEFAULT 0, "max_words" int NOT NULL DEFAULT 0,
        "created_by" uuid NOT NULL, "archived_at" timestamptz, "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_assessment_tasks_filter" ON "assessment_tasks" ("language", "level", "skill")`);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "skill_scores" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "task_id" uuid NOT NULL, "skill" varchar(12) NOT NULL,
        "language" varchar(2) NOT NULL, "level" varchar(2) NOT NULL, "response" text NOT NULL, "rubric" jsonb NOT NULL,
        "percent" real, "ead" int, "band" varchar(6), "grade" varchar(1), "status" varchar(12) NOT NULL DEFAULT 'provisional',
        "source" varchar(8) NOT NULL, "model" varchar(60) NOT NULL DEFAULT '', "reviewed_by" uuid, "reviewed_at" timestamptz,
        "review_note" text NOT NULL DEFAULT '', "ai_rubric" jsonb, "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_skill_scores_user" ON "skill_scores" ("user_id", "created_at")`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_skill_scores_status" ON "skill_scores" ("status")`);
    // [Siembra]: parámetros con $n (sin interpolar texto en el SQL)
    for (const [level, start] of ANCHORS)
      await q.query(`INSERT INTO "scale_anchors" ("level", "start") VALUES ($1, $2) ON CONFLICT DO NOTHING`, [level, start]);
    for (const [pos, [criterion, nameEs, byLevel]] of WRITING.entries())
      for (const [i, level] of LEVELS.entries())
        await q.query(
          `INSERT INTO "rubric_descriptors" ("skill", "level", "criterion", "name_es", "descriptor_es", "position") VALUES ('writing', $1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
          [level, criterion, nameEs, byLevel[i], pos],
        );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "skill_scores"`);
    await q.query(`DROP TABLE IF EXISTS "assessment_tasks"`);
    await q.query(`DROP TABLE IF EXISTS "rubric_descriptors"`);
    await q.query(`DROP TABLE IF EXISTS "scale_anchors"`);
  }
}
