import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm'; // [TypeORM]: consulta de lectura agregada (read model) sin acoplar Users a Certificates/Reading/Assessment
import { USER_REPOSITORY, type IUserRepository } from '../../domain/interfaces/user.repository.interface';
import type { AvatarConfig } from '../../domain/entities/user.entity';
import { avatarUnlocks, isUnlocked, type AvatarStats, type AvatarUnlock } from '../../domain/value-objects/avatar-achievements.vo';
// [Use Cases Avatar · 2026-11-25]: (1) logros que desbloquean accesorios y (2) guardar el avatar comprobando que el accesorio está desbloqueado
// [Patrón]: Query + Command (CQRS ligero) | [Principio]: SRP + DIP (repositorio por puerto) + Fail Fast (403 si el accesorio sigue bloqueado) | [Paradigma]: POO + async/await

@Injectable()
export class AvatarUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    private readonly db: DataSource, // [DI NestJS]: DataSource global
  ) {}

  // [stats]: UNA ida a PostgreSQL con subconsultas | `$1` (parámetro posicional): sin inyección SQL | [Paradigma]: Declarativo (SQL)
  async stats(userId: string): Promise<AvatarStats> {
    const [r] = await this.db.query<{ certs: string; top: string | null; readings: string; listening: boolean }[]>(
      `SELECT
         (SELECT count(*) FROM certificates c WHERE c.user_id = $1 AND c.status = 'issued') AS certs,
         (SELECT max(c.cefr_level) FROM certificates c WHERE c.user_id = $1 AND c.status = 'issued') AS top,
         (SELECT count(*) FROM reading_progress p WHERE p.user_id = $1 AND p.finished) AS readings,
         EXISTS (SELECT 1 FROM skill_scores s WHERE s.user_id = $1 AND s.skill = 'listening' AND s.status = 'validated' AND s.ead >= 140) AS listening`,
      [userId],
    );
    return { certificates: Number(r?.certs ?? 0), topCertificateLevel: r?.top ?? null, readingsFinished: Number(r?.readings ?? 0), listeningB1: Boolean(r?.listening) };
  }

  async unlocks(userId: string): Promise<AvatarUnlock[]> {
    return avatarUnlocks(await this.stats(userId));
  }

  // [save]: guarda el avatar SOLO si el accesorio está desbloqueado | `ForbiddenException` (NestJS) → 403 con el motivo
  // [2026-11-26]: `photo` → foto del perfil en su propia columna ('' = borrar · undefined = no tocar) | spread condicional (ES2018)
  async save(userId: string, config: AvatarConfig, photo?: string): Promise<{ avatarConfig: AvatarConfig; unlocks: AvatarUnlock[] }> {
    const stats = await this.stats(userId);
    if (!isUnlocked(config.accessory, stats)) throw new ForbiddenException('Ese accesorio aún está bloqueado: consíguelo con su logro');
    await this.users.update(userId, { avatarConfig: config, ...(photo !== undefined && { profilePhoto: photo || null }) });
    return { avatarConfig: config, unlocks: avatarUnlocks(stats) };
  }
}
