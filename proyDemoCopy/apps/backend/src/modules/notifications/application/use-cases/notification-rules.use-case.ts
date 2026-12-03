import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationRule } from '../../domain/entities/notification-rule.entity';
import { Notification } from '../../domain/entities/notification.entity';
import { AUTOMATIC_EVENTS, AUTOMATIC_EVENT_KEYS, isAutomaticEvent, type AutomaticEvent } from '../../domain/automatic-events';
// [NotificationRulesUseCase · 2026-11-26 · módulo «Notificaciones automáticas»]: catálogo + configuración del ADMIN → regla efectiva de cada evento
//   listar (con avisos enviados en 30 días) · cambiar (activo, correo, plantillas) · restaurar (borra la fila → valores por defecto) · resolver (lo usa PublishNotification)
// [Patrón]: Use Case + Null Object (sin fila = catálogo) | [Principio]: SRP + SSOT (catálogo en el dominio, cambios en la BD) | [Paradigma]: POO + async/await

export interface EffectiveRule {
  event: AutomaticEvent;
  label: string;
  category: string;
  audience: string;
  vars: readonly string[];
  enabled: boolean;
  email: boolean;
  title: string;
  body: string;
  customized: boolean; // ¿El ADMIN cambió algo respecto al catálogo?
  defaults: { title: string; body: string; email: boolean };
  sent30d?: number; // Avisos generados por el evento en los últimos 30 días
  updatedAt: string | null;
}

export interface RulePatch {
  enabled?: boolean;
  email?: boolean;
  title?: string | null; // null o '' = volver a la plantilla por defecto
  body?: string | null;
}

@Injectable()
export class NotificationRulesUseCase {
  constructor(
    @InjectRepository(NotificationRule) private readonly rules: Repository<NotificationRule>,
    @InjectRepository(Notification) private readonly notifications: Repository<Notification>,
  ) {}

  // [merge]: catálogo + fila del ADMIN → regla efectiva | sin E/S
  private merge(event: AutomaticEvent, row: NotificationRule | null | undefined): EffectiveRule {
    const d = AUTOMATIC_EVENTS[event];
    return {
      event,
      label: d.label,
      category: d.category,
      audience: d.audience,
      vars: d.vars,
      enabled: row?.enabled ?? true,
      email: row?.email ?? d.email,
      title: row?.title || d.title, // `||` (JS): '' o null → plantilla por defecto
      body: row?.body || d.body,
      customized: Boolean(row && (!row.enabled || row.email !== null || row.title || row.body)),
      defaults: { title: d.title, body: d.body, email: d.email },
      updatedAt: row?.updatedAt?.toISOString() ?? null,
    };
  }

  private assertEvent(event: string): AutomaticEvent {
    if (!isAutomaticEvent(event)) throw new NotFoundException('Evento de notificación desconocido');
    return event;
  }

  // [resolve]: regla efectiva de un evento (la pide PublishNotification en cada aviso automático)
  async resolve(event: AutomaticEvent): Promise<EffectiveRule> {
    return this.merge(event, await this.rules.findOneBy({ event }));
  }

  // [list]: todos los eventos del catálogo con su configuración y avisos enviados en 30 días | `Promise.all` (ES2015): dos consultas en paralelo
  async list(): Promise<EffectiveRule[]> {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const [rows, counts] = await Promise.all([
      this.rules.find(),
      this.notifications
        .createQueryBuilder('n')
        .select('n.event', 'event')
        .addSelect('COUNT(*)', 'n')
        .where('n.event IS NOT NULL AND n.createdAt > :since', { since }) // Parámetro con nombre (TypeORM): sin inyección SQL
        .groupBy('n.event')
        .getRawMany<{ event: string; n: string }>(),
    ]);
    return AUTOMATIC_EVENT_KEYS.map((e) => ({
      ...this.merge(e, rows.find((r) => r.event === e)),
      sent30d: Number(counts.find((c) => c.event === e)?.n ?? 0),
    }));
  }

  async get(event: string): Promise<EffectiveRule> {
    return this.resolve(this.assertEvent(event));
  }

  // [update]: guarda solo lo que cambia (upsert por la PK natural) | `actorId` → auditoría
  async update(event: string, patch: RulePatch, actorId: string): Promise<EffectiveRule> {
    const key = this.assertEvent(event);
    const row = (await this.rules.findOneBy({ event: key })) ?? this.rules.create({ event: key, enabled: true, email: null, title: null, body: null });
    if (patch.enabled !== undefined) row.enabled = patch.enabled;
    if (patch.email !== undefined) row.email = patch.email;
    if (patch.title !== undefined) row.title = patch.title?.trim() || null;
    if (patch.body !== undefined) row.body = patch.body?.trim() || null;
    row.updatedBy = actorId;
    return this.merge(key, await this.rules.save(row));
  }

  // [reset]: borra la configuración → vuelve al catálogo (activo, correo y textos por defecto)
  async reset(event: string): Promise<EffectiveRule> {
    const key = this.assertEvent(event);
    await this.rules.delete({ event: key });
    return this.merge(key, null);
  }
}
