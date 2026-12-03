import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-26 · aviso «dispositivo nuevo»]: known_devices — navegador + SO con los que cada usuario ya inició sesión
// [Patrón]: Migration reversible | [Idempotente]: IF NOT EXISTS

export class KnownDevices1791996500000 implements MigrationInterface {
  name = 'KnownDevices1791996500000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS "known_devices" (
      "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      "user_id" uuid NOT NULL,
      "fingerprint" varchar(80) NOT NULL,
      "label" varchar(80) NOT NULL,
      "last_ip" varchar(64),
      "last_seen_at" timestamptz NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_known_devices_user_fp" ON "known_devices" ("user_id", "fingerprint")`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "known_devices"`);
  }
}
