import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository, type FindOptionsWhere } from 'typeorm';
import { Notification } from '../../domain/entities/notification.entity';
// [Casos de uso "mis notificaciones"]: listar (filtro + paginación + contador de no leídas), marcar como leídas y eliminar | [Patrón]: Use Case (Clean Architecture) + CQRS ligero (Query = listar · Command = marcar/eliminar) | [Principio]: SRP + mínimo privilegio (todo filtra por userId) | [Paradigma]: POO + async/await
// [Tecnología]: TypeORM Repository inyectado por NestJS (@InjectRepository)

// `export interface` (TS): opciones de la bandeja — `unreadOnly` = pestaña «No leídas» · `page`/`limit` = «Cargar más»
export interface ListMyNotificationsOptions {
  unreadOnly?: boolean;
  page?: number; // 1-based
  limit?: number; // Tope 50 (se aplica abajo)
  category?: string; // [2026-11-22 · diseño 58.1]: pestaña por categoría
  search?: string; // [2026-11-22]: texto en título o cuerpo (ILIKE)
}

// `export interface` (TS): respuesta de la campana del topbar y de la bandeja /notificaciones
export interface MyNotificationsView {
  items: Notification[]; // Las más recientes primero
  unread: number; // Total sin leer (para el globo rojo) — siempre global, no depende del filtro
  total: number; // Total del filtro activo → la UI sabe si hay otra página
  page: number;
  limit: number;
  counts: Record<string, number>; // [2026-11-22]: avisos por categoría (todas, sin filtro) → números de las pestañas
}

const DEFAULT_LIMIT = 20; // La campana muestra las últimas 20 (contrato previo a la paginación)
const MAX_LIMIT = 50; // [Seguridad/rendimiento]: nadie pide 10 000 filas de golpe

@Injectable()
export class ListMyNotificationsUseCase {
  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
  ) {}

  // `Promise.all` (ES2015): página + conteo del filtro + conteo de no leídas en paralelo | `findAndCount` (TypeORM): filas y total en una llamada
  async execute(
    userId: string,
    {
      unreadOnly = false,
      page = 1,
      limit = DEFAULT_LIMIT,
      category,
      search,
    }: ListMyNotificationsOptions = {},
  ): Promise<MyNotificationsView> {
    const take = Math.min(Math.max(1, limit), MAX_LIMIT); // `Math.min/max` (ES): acota el tamaño de página
    const current = Math.max(1, page);
    // [Filtro]: misma consulta, distinto `where` | búsqueda = OR (título | cuerpo) → arreglo de `where` (TypeORM) · `%` y `_` escapados (sin comodines del usuario)
    const base: FindOptionsWhere<Notification> = {
      userId,
      ...(unreadOnly ? { isRead: false } : {}),
      ...(category ? { category } : {}),
    };
    const q = search?.trim().replace(/[%_\\]/g, (m) => `\\${m}`);
    const where = q
      ? [
          { ...base, title: ILike(`%${q}%`) },
          { ...base, body: ILike(`%${q}%`) },
        ]
      : base;
    const [[items, total], unread, grouped] = await Promise.all([
      this.repo.findAndCount({
        where,
        order: { createdAt: 'DESC' },
        take,
        skip: (current - 1) * take, // `skip` (TypeORM): OFFSET → paginación por número de página
      }),
      this.repo.count({ where: { userId, isRead: false } }),
      // `GROUP BY` (SQL) con QueryBuilder: un conteo por categoría en una consulta
      this.repo
        .createQueryBuilder('n')
        .select('n.category', 'category')
        .addSelect('COUNT(*)', 'n')
        .where('n.user_id = :userId', { userId })
        .groupBy('n.category')
        .getRawMany<{ category: string; n: string }>(),
    ]);
    const counts = Object.fromEntries(
      grouped.map((g) => [g.category, Number(g.n)]),
    ); // `Number` (JS): COUNT llega como texto (bigint de Postgres)
    return { items, unread, total, page: current, limit: take, counts };
  }
}

@Injectable()
export class MarkNotificationsReadUseCase {
  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
  ) {}

  // [Seguridad]: el `where` incluye userId → nadie puede marcar notificaciones ajenas | `id` opcional = todas
  async execute(userId: string, id?: string): Promise<{ updated: number }> {
    const res = await this.repo.update(
      { userId, isRead: false, ...(id ? { id } : {}) },
      { isRead: true, readAt: new Date() },
    );
    return { updated: res.affected ?? 0 }; // `??` (ES2020): algunos drivers no informan `affected`
  }

  // [unread · 2026-11-27 · «agrega la opción de marcar como no leído»]: vuelve a dejar pendiente UNA notificación propia (cuenta otra vez en la campana)
  // [Seguridad]: mismo `where` con userId → un id ajeno no cambia nada (`updated: 0`)
  async unread(userId: string, id: string): Promise<{ updated: number }> {
    const res = await this.repo.update({ userId, id, isRead: true }, { isRead: false, readAt: null });
    return { updated: res.affected ?? 0 };
  }
}

@Injectable()
export class DeleteNotificationsUseCase {
  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
  ) {}

  // [Eliminar]: `id` → borra UNA (la del usuario) · sin `id` → «Borrar leídas» (limpia la bandeja sin perder lo pendiente)
  // [Seguridad]: `userId` en el `where` → borrar un id ajeno devuelve `deleted: 0` (no revela si existe)
  // [Borrado físico]: el aviso es un mensaje efímero del sistema; el registro de negocio (pago, reporte…) vive en su módulo
  async execute(userId: string, id?: string): Promise<{ deleted: number }> {
    const res = await this.repo.delete(
      id ? { userId, id } : { userId, isRead: true },
    );
    return { deleted: res.affected ?? 0 };
  }
}
