import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-25 · pedido del usuario «el avatar del perfil se guarda en la BD»]: users.avatar_config (jsonb) → el avatar acompaña al alumno en cualquier equipo
// (antes solo localStorage) y lo leen Dashboard, Tutor y Diálogos | [Idempotente]: IF NOT EXISTS / IF EXISTS

export class UserAvatarConfig1791996000000 implements MigrationInterface {
  name = 'UserAvatarConfig1791996000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar_config" jsonb`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "avatar_config"`);
  }
}
