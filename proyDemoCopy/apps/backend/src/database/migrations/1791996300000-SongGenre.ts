import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-26 · pedido del usuario «filtrar canciones por género de música»]: songs.genre (varchar 20, null = sin género)
// [Patrón]: Migration reversible | [Idempotente]: IF NOT EXISTS / IF EXISTS

export class SongGenre1791996300000 implements MigrationInterface {
  name = 'SongGenre1791996300000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "songs" ADD COLUMN IF NOT EXISTS "genre" varchar(20)`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "songs" DROP COLUMN IF EXISTS "genre"`);
  }
}
