import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-27 · «evaluar Listening y Speaking en el examen»]: nuevos tipos de pregunta + columna audio_text (lo que se escucha o se dice)
// [Patrón]: Migration | [Idempotente]: ADD VALUE IF NOT EXISTS / ADD COLUMN IF NOT EXISTS
// [Postgres]: un valor de ENUM no se puede quitar → `down` solo retira la columna (los valores extra no estorban)

export class QuestionSkillTypes1791996700000 implements MigrationInterface {
  name = 'QuestionSkillTypes1791996700000';

  public async up(q: QueryRunner): Promise<void> {
    for (const v of ['fill_blank', 'listening', 'dictation', 'speaking'])
      await q.query(`ALTER TYPE "public"."questions_type_enum" ADD VALUE IF NOT EXISTS '${v}'`);
    await q.query(`ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "audio_text" text`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "questions" DROP COLUMN IF EXISTS "audio_text"`);
  }
}
