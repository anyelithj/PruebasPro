import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-26 · RF-154/155/159/161 · convocatoria única del examen de nivel]:
//   assessment_tasks.passage / questions / time_minutes (Reading y Listening con preguntas cerradas y clave; cronómetro por sección)
//   · level_sittings (convocatoria con las 4 destrezas) · certificates.sitting_id + skills (certificado de nivel con el desglose por destreza)
// [Patrón]: Migration reversible | [Idempotente]: IF NOT EXISTS / IF EXISTS

export class LevelSittings1791996200000 implements MigrationInterface {
  name = 'LevelSittings1791996200000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "assessment_tasks" ADD COLUMN IF NOT EXISTS "passage" text NOT NULL DEFAULT ''`);
    await q.query(`ALTER TABLE "assessment_tasks" ADD COLUMN IF NOT EXISTS "questions" jsonb NOT NULL DEFAULT '[]'::jsonb`);
    await q.query(`ALTER TABLE "assessment_tasks" ADD COLUMN IF NOT EXISTS "time_minutes" integer NOT NULL DEFAULT 20`);
    await q.query(`CREATE TABLE IF NOT EXISTS "level_sittings" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "user_id" uuid NOT NULL,
      "language" varchar(2) NOT NULL,
      "level" varchar(2) NOT NULL,
      "status" varchar(16) NOT NULL DEFAULT 'in_progress',
      "sections" jsonb NOT NULL,
      "global_ead" real,
      "certified_level" varchar(6),
      "weakest" varchar(12),
      "certificate_id" uuid,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "PK_level_sittings" PRIMARY KEY ("id"))`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_level_sittings_user_lang_level" ON "level_sittings" ("user_id", "language", "level", "created_at")`);
    await q.query(`ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "sitting_id" uuid`);
    await q.query(`ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "skills" jsonb`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "UQ_certificates_sitting" ON "certificates" ("sitting_id") WHERE "sitting_id" IS NOT NULL`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS "UQ_certificates_sitting"`);
    await q.query(`ALTER TABLE "certificates" DROP COLUMN IF EXISTS "skills"`);
    await q.query(`ALTER TABLE "certificates" DROP COLUMN IF EXISTS "sitting_id"`);
    await q.query(`DROP TABLE IF EXISTS "level_sittings"`);
    await q.query(`ALTER TABLE "assessment_tasks" DROP COLUMN IF EXISTS "time_minutes"`);
    await q.query(`ALTER TABLE "assessment_tasks" DROP COLUMN IF EXISTS "questions"`);
    await q.query(`ALTER TABLE "assessment_tasks" DROP COLUMN IF EXISTS "passage"`);
  }
}
