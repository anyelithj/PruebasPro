import { MigrationInterface, QueryRunner } from 'typeorm'; // [TypeORM]: contrato de migración (up / down)
// [Migración · 2026-11-22 · Karaoke palabra a palabra]: song_lines.word_timing = [[inicio, fin], …] de cada palabra visible como FRACCIÓN 0–1 de la línea
// (la calcula FastAPI Alignment con las marcas de faster-whisper) · null = sin datos → el reproductor reparte el tiempo por letras como antes
// [Idempotente]: IF NOT EXISTS / IF EXISTS

export class SongLineWordTiming1791995500000 implements MigrationInterface {
  name = 'SongLineWordTiming1791995500000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "song_lines" ADD COLUMN IF NOT EXISTS "word_timing" jsonb`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "song_lines" DROP COLUMN IF EXISTS "word_timing"`);
  }
}
