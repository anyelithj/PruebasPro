import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-26 · «Horas lectivas acreditadas»]: certificates.hours (smallint, null = sin dato) + relleno de los certificados de curso ya emitidos
// [Patrón]: Migration reversible | [Idempotente]: IF NOT EXISTS / solo filas sin dato

export class CertificateHours1791996600000 implements MigrationInterface {
  name = 'CertificateHours1791996600000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "hours" smallint`);
    // Certificados de curso existentes → duración actual del curso (el PDF ya emitido no cambia: su huella SHA-256 está anclada)
    await q.query(`UPDATE "certificates" ce SET "hours" = c."duration_hours" FROM "courses" c WHERE ce."course_id" = c."id" AND ce."hours" IS NULL AND c."duration_hours" > 0`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "certificates" DROP COLUMN IF EXISTS "hours"`);
  }
}
