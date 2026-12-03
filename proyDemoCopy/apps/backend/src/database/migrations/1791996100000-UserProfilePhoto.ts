import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-26 · pedido del usuario «poner como foto de perfil la foto o el avatar»]: users.profile_photo (text, data URL)
// Columna aparte de avatar_config → el ranking y la verificación pública no la leen | [Patrón]: Migration reversible | [Idempotente]: IF NOT EXISTS / IF EXISTS

export class UserProfilePhoto1791996100000 implements MigrationInterface {
  name = 'UserProfilePhoto1791996100000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "profile_photo" text`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "profile_photo"`);
  }
}
