import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-26 · módulo «Notificaciones automáticas»]: notification_rules — configuración por evento (activo, correo, plantillas)
//   + notifications.event (qué evento creó cada aviso → enviados por evento en Gestión)
// Sin filas sembradas: lo que no está en la tabla usa el catálogo AUTOMATIC_EVENTS | [Patrón]: Migration reversible | [Idempotente]: IF NOT EXISTS

export class NotificationRules1791996400000 implements MigrationInterface {
  name = 'NotificationRules1791996400000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS "notification_rules" (
      "event" varchar(60) PRIMARY KEY,
      "enabled" boolean NOT NULL DEFAULT true,
      "email" boolean,
      "title" varchar(200),
      "body" text,
      "updated_by" uuid,
      "updated_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "event" varchar(60)`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "notifications" DROP COLUMN IF EXISTS "event"`);
    await q.query(`DROP TABLE IF EXISTS "notification_rules"`);
  }
}
