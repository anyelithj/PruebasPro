import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-22 · Evaluación por destrezas, Fase 3 (Speaking)]:
//   fluency_bands (velocidad objetivo y pausas máximas por nivel → la fluidez se puntúa por regla) · rubric_descriptors.teacher_only
//   · assessment_tasks.min_seconds / max_seconds · skill_scores.metrics · siembra de la rúbrica oral MCER (pronunciación = solo docente)
// [Datos]: configuración EDITABLE en BD (no en el código) · valores orientativos a calibrar con muestras reales (diseño §3.2) | [Idempotente]: IF NOT EXISTS + ON CONFLICT DO NOTHING

// [nivel, palabras/min objetivo, pausas máximas por minuto]
const BANDS: [string, number, number][] = [['A1', 60, 12], ['A2', 80, 10], ['B1', 100, 8], ['B2', 120, 6], ['C1', 135, 5], ['C2', 150, 4]];
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// [criterio, nombre, solo docente, descriptor por nivel A1…C2]
const SPEAKING: [string, string, boolean, string[]][] = [
  ['fluency', 'Fluidez', false, [
    'Habla con frases muy cortas y aisladas, con muchas pausas para buscar palabras.',
    'Se hace entender en intervenciones breves aunque las pausas y reformulaciones son evidentes.',
    'Mantiene un discurso lineal comprensible, con pausas para planificar en tramos largos.',
    'Habla con un ritmo bastante uniforme; pocas pausas largas.',
    'Se expresa con fluidez y espontaneidad, casi sin esfuerzo aparente.',
    'Discurso largo, natural y sin esfuerzo; solo se detiene para matizar.',
  ]],
  ['coherence', 'Coherencia', false, [
    'Enlaza palabras con conectores muy básicos («y», «entonces»).',
    'Enlaza ideas sencillas con «y», «pero», «porque».',
    'Relata o argumenta en una secuencia lineal de puntos.',
    'Usa variedad de conectores para relacionar ideas con claridad.',
    'Discurso claro y bien estructurado con control de los mecanismos de cohesión.',
    'Discurso coherente y cohesionado, con estructura que ayuda al oyente.',
  ]],
  ['range', 'Alcance lingüístico', false, [
    'Repertorio muy básico de palabras y frases sobre sí mismo.',
    'Frases y expresiones frecuentes para situaciones cotidianas.',
    'Vocabulario suficiente para temas conocidos, con algunos circunloquios.',
    'Vocabulario amplio y estructuras complejas para dar puntos de vista.',
    'Amplio repertorio, incluidas expresiones idiomáticas, sin limitaciones evidentes.',
    'Gran flexibilidad para reformular con matices finos de significado.',
  ]],
  ['pronunciation', 'Pronunciación', true, [
    'Se entiende con esfuerzo; acento muy marcado.',
    'Suficientemente clara para entenderse a pesar del acento.',
    'Pronunciación inteligible aunque el acento sea evidente.',
    'Pronunciación y entonación claras y naturales.',
    'Varía la entonación y el acento de frase para expresar matices.',
    'Pronunciación y entonación naturales y precisas en todo momento.',
  ]],
];

export class AssessmentSpeaking1791995700000 implements MigrationInterface {
  name = 'AssessmentSpeaking1791995700000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS "fluency_bands" ("level" varchar(2) PRIMARY KEY, "target_wpm" real NOT NULL, "max_pauses_per_min" real NOT NULL)`);
    await q.query(`ALTER TABLE "rubric_descriptors" ADD COLUMN IF NOT EXISTS "teacher_only" boolean NOT NULL DEFAULT false`);
    await q.query(`ALTER TABLE "assessment_tasks" ADD COLUMN IF NOT EXISTS "min_seconds" int NOT NULL DEFAULT 15`);
    await q.query(`ALTER TABLE "assessment_tasks" ADD COLUMN IF NOT EXISTS "max_seconds" int NOT NULL DEFAULT 180`);
    await q.query(`ALTER TABLE "skill_scores" ADD COLUMN IF NOT EXISTS "metrics" jsonb`);
    for (const [level, wpm, pauses] of BANDS)
      await q.query(`INSERT INTO "fluency_bands" ("level", "target_wpm", "max_pauses_per_min") VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [level, wpm, pauses]);
    for (const [pos, [criterion, nameEs, teacherOnly, byLevel]] of SPEAKING.entries())
      for (const [i, level] of LEVELS.entries())
        await q.query(
          `INSERT INTO "rubric_descriptors" ("skill", "level", "criterion", "name_es", "descriptor_es", "position", "teacher_only") VALUES ('speaking', $1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
          [level, criterion, nameEs, byLevel[i], pos, teacherOnly],
        );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DELETE FROM "rubric_descriptors" WHERE "skill" = 'speaking'`);
    await q.query(`ALTER TABLE "skill_scores" DROP COLUMN IF EXISTS "metrics"`);
    await q.query(`ALTER TABLE "assessment_tasks" DROP COLUMN IF EXISTS "max_seconds"`);
    await q.query(`ALTER TABLE "assessment_tasks" DROP COLUMN IF EXISTS "min_seconds"`);
    await q.query(`ALTER TABLE "rubric_descriptors" DROP COLUMN IF EXISTS "teacher_only"`);
    await q.query(`DROP TABLE IF EXISTS "fluency_bands"`);
  }
}
