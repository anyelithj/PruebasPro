import { Injectable, NotFoundException } from '@nestjs/common'; // `@Injectable` (NestJS): el contenedor DI lo crea · `NotFoundException`: 404
import { InjectRepository } from '@nestjs/typeorm'; // `@InjectRepository` (TypeORM + NestJS): repositorio de la entidad
import { Repository } from 'typeorm';
import { Notification } from '../../domain/entities/notification.entity';
import { AnnouncementDraft } from '../../domain/entities/announcement-draft.entity';
import type { Role } from '../../../users/domain/value-objects/role.vo';
import {
  SendAnnouncementUseCase,
  type AnnouncementTarget,
} from './send-announcement.use-case';
// [2026-11-24 · borrador → publicar]: «Crear notificación» guarda un BORRADOR (announcement_drafts); Gestión lo revisa, edita y PUBLICA (fan-out a las bandejas)
// [ManageAnnouncementsUseCase · 2026-11-23 · Gestión → Avisos]: LISTAR · VER · EDITAR · ELIMINAR los avisos manuales que el ADMIN envió (crear = SendAnnouncementUseCase)
// Un aviso se entrega como UNA notificación por destinatario (fan-out) → aquí se agrupan por `payload.announcementId`
// (los avisos anteriores a ese campo se agrupan por título + cuerpo con md5 → también se pueden editar y borrar)
// [Patrón]: Read Model (SQL agregado) + Command (UPDATE/DELETE por grupo) | [Principio]: SRP + DRY (mismo origen de datos que la campana: tabla notifications)
// [Paradigma]: POO + async/await | [Seguridad]: solo ADMIN (`@Roles` en el controlador) y SQL parametrizado ($1…)

// `export interface` (TS): fila de la tabla de Gestión
export interface AnnouncementRow {
  id: string; // announcementId o md5(título|cuerpo) de los antiguos
  title: string;
  body: string;
  href: string | null;
  sentAt: string; // ISO del primer envío
  recipients: number; // Destinatarios (filas de notifications)
  read: number; // Cuántos ya lo leyeron
  status: 'draft' | 'sent'; // [2026-11-24]: borrador (sin entregar) o publicado
  target?: AnnouncementTarget['kind']; // Destino (solo borradores: los enviados ya están repartidos)
}

// `export interface` (TS): datos de «Crear notificación» (Angular) → borrador
export interface AnnouncementDraftInput {
  target: AnnouncementTarget;
  title: string;
  body: string;
  href?: string;
  email?: boolean;
}

// [draftRow]: entidad → fila de Gestión | función pura
const draftRow = (d: AnnouncementDraft): AnnouncementRow => ({
  id: d.id,
  title: d.title,
  body: d.body,
  href: d.href,
  sentAt: d.createdAt.toISOString(),
  recipients: 0,
  read: 0,
  status: 'draft',
  target: d.target,
});
// `UUID` (regex): los avisos antiguos usan md5 como id → no se consultan en announcement_drafts (uuid) para no lanzar error de tipo
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// [KEY]: clave del grupo (SQL) — `COALESCE` (PostgreSQL): el id nuevo o el hash de los antiguos | `->>` (jsonb): texto del campo
const KEY = `COALESCE(n.payload->>'announcementId', md5(n.title || '|' || n.body))`;
const IS_ANNOUNCEMENT = `n.payload->>'announcement' = 'true'`;

@Injectable()
export class ManageAnnouncementsUseCase {
  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
    @InjectRepository(AnnouncementDraft)
    private readonly drafts: Repository<AnnouncementDraft>,
    private readonly send: SendAnnouncementUseCase,
  ) {}

  // [findDraft]: borrador por id (null si no es uuid o no existe)
  private findDraft(id: string): Promise<AnnouncementDraft | null> {
    return UUID.test(id)
      ? this.drafts.findOneBy({ id })
      : Promise.resolve(null);
  }

  // [createDraft]: «Crear notificación» → borrador (no llega a nadie hasta publicarlo)
  async createDraft(
    input: AnnouncementDraftInput,
    createdBy: string,
  ): Promise<AnnouncementRow> {
    const t = input.target;
    const d = await this.drafts.save(
      this.drafts.create({
        title: input.title,
        body: input.body,
        href: input.href || null,
        email: !!input.email,
        target: t.kind,
        role: t.kind === 'role' ? t.role : null,
        userId: t.kind === 'user' ? t.userId : null,
        createdBy,
      }),
    );
    return draftRow(d);
  }

  // [publish]: borrador → fan-out a las bandejas con el MISMO id; después se borra el borrador
  async publish(id: string): Promise<{ sent: number }> {
    const d = await this.findDraft(id);
    if (!d) throw new NotFoundException('Borrador no encontrado');
    const target: AnnouncementTarget =
      d.target === 'user'
        ? { kind: 'user', userId: d.userId! }
        : d.target === 'role'
          ? { kind: 'role', role: d.role as Role }
          : { kind: 'all' };
    const r = await this.send.execute({
      target,
      title: d.title,
      body: d.body,
      href: d.href ?? undefined,
      email: d.email,
      sentBy: d.createdBy,
      announcementId: d.id,
    });
    await this.drafts.delete({ id });
    return r;
  }

  // [list]: avisos agrupados, los más recientes primero | `ponytail`: sin paginar en SQL (los avisos manuales son decenas); paginar con LIMIT si crecen
  async list(): Promise<AnnouncementRow[]> {
    const drafts = (
      await this.drafts.find({ order: { createdAt: 'DESC' } })
    ).map(draftRow); // Borradores primero (pendientes de aprobar)
    const sent = await this.repo.query<AnnouncementRow[]>(
      `SELECT ${KEY} AS id, MIN(n.title) AS title, MIN(n.body) AS body, MIN(n.payload->>'href') AS href,
              MIN(n.created_at) AS "sentAt", COUNT(*)::int AS recipients, COUNT(*) FILTER (WHERE n.is_read)::int AS read
         FROM notifications n
        WHERE ${IS_ANNOUNCEMENT}
        GROUP BY 1
        ORDER BY "sentAt" DESC`,
    );
    return [...drafts, ...sent.map((r) => ({ ...r, status: 'sent' as const }))];
  }

  async get(id: string): Promise<AnnouncementRow> {
    const draft = await this.findDraft(id);
    if (draft) return draftRow(draft);
    const [row] = await this.repo.query<AnnouncementRow[]>(
      `SELECT ${KEY} AS id, MIN(n.title) AS title, MIN(n.body) AS body, MIN(n.payload->>'href') AS href,
              MIN(n.created_at) AS "sentAt", COUNT(*)::int AS recipients, COUNT(*) FILTER (WHERE n.is_read)::int AS read
         FROM notifications n
        WHERE ${IS_ANNOUNCEMENT} AND ${KEY} = $1
        GROUP BY 1`,
      [id],
    );
    if (!row) throw new NotFoundException('Aviso no encontrado');
    return { ...row, status: 'sent' };
  }

  // [update]: corrige título, cuerpo y enlace en TODAS las copias del aviso (los destinatarios ven el texto nuevo en su bandeja)
  // `jsonb_set` / `-` (PostgreSQL): pone o quita `href` sin tocar el resto del payload | el id no cambia (se fija `announcementId` en los antiguos)
  async update(
    id: string,
    input: { title: string; body: string; href?: string | null },
  ): Promise<AnnouncementRow> {
    const current = await this.get(id); // 404 si no existe
    if (current.status === 'draft') {
      await this.drafts.update(
        { id },
        { title: input.title, body: input.body, href: input.href || null },
      );
      return this.get(id);
    }
    await this.repo.query(
      `UPDATE notifications n
          SET title = $2, body = $3,
              payload = CASE WHEN $4::text IS NULL THEN (n.payload - 'href') ELSE jsonb_set(n.payload, '{href}', to_jsonb($4::text)) END
                        || jsonb_build_object('announcementId', $1::text)
        WHERE ${IS_ANNOUNCEMENT} AND ${KEY} = $1`,
      [id, input.title, input.body, input.href || null],
    );
    return this.get(id);
  }

  // [remove]: retira el aviso de todas las bandejas
  async remove(id: string): Promise<{ deleted: number }> {
    if (await this.findDraft(id)) {
      await this.drafts.delete({ id }); // Borrador: no estaba en ninguna bandeja
      return { deleted: 0 };
    }
    const [, deleted] = await this.repo.query<[unknown, number]>(
      `DELETE FROM notifications n WHERE ${IS_ANNOUNCEMENT} AND ${KEY} = $1`,
      [id],
    );
    if (!deleted) throw new NotFoundException('Aviso no encontrado');
    return { deleted };
  }
}
