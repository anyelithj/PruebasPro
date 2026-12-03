import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-22 · Notificaciones (diseños 58 / 58.1 / 58.2)]:
//   1) notifications.category (varchar) + índice (user_id, category) y RELLENO de las filas existentes con las MISMAS reglas que `categoryOf` (domain/notification-category.ts)
//   2) tabla notification_preferences (canales y categorías desactivadas por usuario)
// [Idempotente]: IF NOT EXISTS / IF EXISTS · el relleno solo toca filas con la categoría por defecto

export class NotificationPreferences1791995400000 implements MigrationInterface {
  name = 'NotificationPreferences1791995400000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "category" varchar(20) NOT NULL DEFAULT 'system'`);
    await q.query(`CREATE INDEX IF NOT EXISTS "IDX_notifications_user_category" ON "notifications" ("user_id", "category")`);
    // [Relleno]: mismo orden de reglas que categoryOf → aviso del ADMIN · tipo · prefijo del enlace
    await q.query(`
      UPDATE "notifications" SET "category" = CASE
        WHEN ("payload"->>'announcement') = 'true' THEN 'announcements'
        WHEN "type" IN ('QUIZ_PUBLISHED', 'SCORE', 'ACHIEVEMENT') THEN 'exams'
        WHEN "type" IN ('EMAIL_VERIFY', 'PASSWORD_RESET', 'LOGIN_DEVICE') THEN 'account'
        WHEN ("payload"->>'href') LIKE '/admin/reports%' THEN 'reports'
        WHEN ("payload"->>'href') LIKE '/admin/curriculum%' OR ("payload"->>'href') LIKE '/resources%' THEN 'content'
        WHEN ("payload"->>'href') LIKE '/foros%' THEN 'community'
        WHEN ("payload"->>'href') LIKE '/courses%' THEN 'courses'
        WHEN ("payload"->>'href') LIKE '/quiz%' OR ("payload"->>'href') LIKE '/certificados%' THEN 'exams'
        ELSE 'system' END
      WHERE "category" = 'system'`);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "notification_preferences" (
        "user_id" uuid PRIMARY KEY,
        "in_app" boolean NOT NULL DEFAULT true,
        "email" boolean NOT NULL DEFAULT true,
        "categories" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "updated_at" timestamp NOT NULL DEFAULT now()
      )`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "notification_preferences"`);
    await q.query(`DROP INDEX IF EXISTS "IDX_notifications_user_category"`);
    await q.query(`ALTER TABLE "notifications" DROP COLUMN IF EXISTS "category"`);
  }
}
