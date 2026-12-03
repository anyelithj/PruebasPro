import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-24 · Gestión → Notificaciones]: announcement_drafts — notificaciones manuales en borrador hasta que el ADMIN las publica
// [Idempotente]: IF NOT EXISTS / IF EXISTS (en dev con synchronize la tabla puede existir) | [Patrón]: Migration (up/down reversible)

export class AnnouncementDrafts1791995900000 implements MigrationInterface {
  name = 'AnnouncementDrafts1791995900000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS "announcement_drafts" (
      "id" uuid NOT NULL DEFAULT gen_random_uuid(),
      "title" varchar(120) NOT NULL,
      "body" text NOT NULL,
      "href" varchar(255),
      "target" varchar(10) NOT NULL,
      "role" varchar(20),
      "user_id" uuid,
      "email" boolean NOT NULL DEFAULT false,
      "created_by" uuid NOT NULL,
      "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      CONSTRAINT "PK_announcement_drafts" PRIMARY KEY ("id")
    )`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "announcement_drafts"`);
  }
}
