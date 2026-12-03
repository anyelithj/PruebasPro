import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-23 · Libros sin red]: books.genre (último género con el que apareció) → si Gutendex/Wikisource no responden, el filtro por género se resuelve con la BD
// [Idempotente]: IF NOT EXISTS / IF EXISTS | [Patrón]: Cache-aside (PostgreSQL como respaldo del catálogo externo)

export class BooksGenre1791995800000 implements MigrationInterface {
  name = 'BooksGenre1791995800000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE "books" ADD COLUMN IF NOT EXISTS "genre" varchar(20)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "books" DROP COLUMN IF EXISTS "genre"`);
  }
}
