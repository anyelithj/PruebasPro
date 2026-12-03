import { randomUUID } from 'node:crypto'; // `randomUUID` (Node.js): id del aviso → Gestión → Avisos lo edita/borra en todas las bandejas
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  USER_REPOSITORY,
  type IUserRepository,
} from '../../../users/domain/interfaces/user.repository.interface';
import type { Role } from '../../../users/domain/value-objects/role.vo';
import { NotificationType } from '../../domain/entities/notification.entity';
import { PublishNotificationUseCase } from './publish-notification.use-case';
// [Caso de uso SendAnnouncement · RF-152]: el ADMIN envía un aviso manual a un usuario, a un rol o a todos | [Patrón]: Command + Iterator (recorre usuarios por páginas) + Domain Event (cada aviso sale por PublishNotification → SSE/WS/correo) | [Principio]: SRP + DRY (no duplica persistir/emitir) + DIP (puerto IUserRepository) | [Paradigma]: POO + async/await
// ponytail: un INSERT por destinatario (≈ 1 s por cada mil usuarios) → si el padrón crece, mover el envío masivo a una cola Bull

// `export type` (TS): destino del aviso — unión discriminada por `kind`
export type AnnouncementTarget =
  | { kind: 'user'; userId: string }
  | { kind: 'role'; role: Role }
  | { kind: 'all' };

// `export interface` (TS): datos del formulario «Enviar aviso» del panel admin
export interface SendAnnouncementInput {
  target: AnnouncementTarget;
  title: string;
  body: string;
  href?: string; // Ruta interna a la que lleva el clic (la UI solo acepta rutas que empiezan por "/")
  email?: boolean; // Además de la campana, por correo (bandeja de salida con reintentos)
  sentBy: string; // userId del admin → queda en `payload.sentBy` (auditoría)
  announcementId?: string; // [2026-11-24]: id del borrador publicado → misma clave en Gestión
}

const PAGE = 100; // Tamaño de página al recorrer usuarios

@Injectable()
export class SendAnnouncementUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    private readonly publish: PublishNotificationUseCase,
  ) {}

  // [execute]: devuelve cuántos avisos se crearon (la UI muestra «Enviado a N usuarios»)
  async execute(input: SendAnnouncementInput): Promise<{ sent: number }> {
    const ids = await this.recipients(input.target);
    const announcementId = input.announcementId ?? randomUUID(); // [2026-11-23]: MISMO id en todas las copias del fan-out
    // `for...of` + `await` (ES2018): secuencial a propósito → no satura el pool de conexiones de Postgres
    for (const userId of ids) {
      await this.publish.execute({
        userId,
        type: NotificationType.SYSTEM,
        title: input.title,
        body: input.body,
        href: input.href,
        email: input.email,
        payload: { announcement: true, announcementId, sentBy: input.sentBy },
      });
    }
    return { sent: ids.length };
  }

  // [recipients]: ids de usuarios ACTIVOS del destino | [Patrón]: Strategy por `kind` (switch exhaustivo)
  private async recipients(target: AnnouncementTarget): Promise<string[]> {
    switch (target.kind) {
      case 'user': {
        const user = await this.users.findById(target.userId);
        if (!user || !user.isActive)
          throw new NotFoundException('Usuario no encontrado o inactivo');
        return [user.id];
      }
      case 'role':
        return this.activeIds(target.role);
      case 'all':
        return this.activeIds();
    }
  }

  // [activeIds]: recorre listAll página a página hasta agotar `total` | `role` undefined = todos los roles
  // [2026-11-26]: público → AutomaticEventsListener lo reutiliza para «Nuevo examen» (estudiantes activos) | [Principio]: DRY
  async activeIds(role?: Role): Promise<string[]> {
    const ids: string[] = [];
    for (let page = 1; ; page++) {
      const { data, total } = await this.users.listAll({
        page,
        limit: PAGE,
        role,
      });
      ids.push(...data.filter((u) => u.isActive).map((u) => u.id));
      if (page * PAGE >= total || data.length === 0) return ids;
    }
  }
}
