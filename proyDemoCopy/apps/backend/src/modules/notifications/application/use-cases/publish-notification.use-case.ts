import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Notification,
  NotificationType,
} from '../../domain/entities/notification.entity';
import { NOTIFICATION_CREATED_EVENT } from '../../domain/interfaces/notification.interface';
import {
  USER_REPOSITORY,
  type IUserRepository,
} from '../../../users/domain/interfaces/user.repository.interface';
import { linkEmail } from '../../../auth/application/mail/link-email';
import { EnqueueEmailUseCase } from './enqueue-email.use-case';
import { categoryOf } from '../../domain/notification-category'; // [2026-11-22]: categoría del aviso (SSOT en el dominio)
import { NotificationPreferencesUseCase } from './notification-preferences.use-case'; // [2026-11-22]: preferencias del usuario (diseño 58.2)
import { NotificationRulesUseCase } from './notification-rules.use-case'; // [2026-11-26]: configuración del ADMIN por evento automático
import { AUTOMATIC_EVENTS, render, type AutomaticEvent } from '../../domain/automatic-events';
// [Caso de uso PublishNotification · Sprint 6.2]: ÚNICA entrada para crear avisos → persiste (campana, historial) y emite el evento de dominio (tiempo real) | [Patrón]: Command + Domain Event | [Principio]: SRP + DRY (lo usan Curriculum, Reports…) | [Paradigma]: POO + Event-Driven

// `export interface` (TS): datos mínimos de un aviso; `href` = a dónde lleva el clic en la campana
export interface PublishNotificationInput {
  userId: string;
  type?: NotificationType;
  title?: string; // [2026-11-26]: opcional con `event` (lo genera la plantilla del evento)
  body?: string;
  event?: AutomaticEvent; // [2026-11-26 · Notificaciones automáticas]: evento del catálogo → regla del ADMIN (activo, correo, plantillas)
  vars?: Record<string, string | number | null | undefined>; // Valores de las {variables} de la plantilla
  href?: string;
  payload?: Record<string, unknown>;
  email?: boolean; // [Sprint 7.15 · RF-63]: además de la campana, por correo (bandeja de salida con reintentos)
}

@Injectable()
export class PublishNotificationUseCase {
  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
    private readonly events: EventEmitter2,
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    private readonly mail: EnqueueEmailUseCase,
    private readonly prefs: NotificationPreferencesUseCase,
    private readonly rules: NotificationRulesUseCase,
  ) {}

  private readonly logger = new Logger(PublishNotificationUseCase.name);

  // [2026-11-22 · Preferencias]: la categoría se calcula aquí (una vez) y decide los canales → categoría apagada = no se entrega; «plataforma» apagada = sin campana;
  // «correo» apagado = sin correo · seguridad (account) siempre se entrega | devuelve null si no se guardó en la campana (ningún emisor usa el valor)
  async execute(raw: PublishNotificationInput): Promise<Notification | null> {
    // [Evento automático · 2026-11-26]: regla del ADMIN → apagado = no se envía a nadie · título/cuerpo = plantilla con sus variables · correo según la regla
    //   fail-open: si la regla no se puede leer se usa el catálogo (perder un aviso es peor que recibirlo con el texto por defecto)
    let input = raw;
    if (raw.event) {
      const def = AUTOMATIC_EVENTS[raw.event];
      const rule = await this.rules.resolve(raw.event).catch(() => ({ enabled: true, email: def.email, title: def.title as string, body: def.body as string }));
      if (!rule.enabled) return null;
      input = { ...raw, title: render(rule.title, raw.vars), body: render(rule.body, raw.vars), email: rule.email };
    }
    const type = input.type ?? NotificationType.SYSTEM;
    const payload = {
      ...input.payload,
      ...(input.href ? { href: input.href } : {}),
    };
    // [Categoría]: la del catálogo en los eventos automáticos; si no, la deducida del tipo y del enlace
    const category = input.event ? AUTOMATIC_EVENTS[input.event].category : categoryOf(type, payload);
    // `.catch` (Promise): si las preferencias fallan se entrega igual (fail-open: perder un aviso es peor que recibir uno de más)
    const allow = await this.prefs
      .allows(input.userId, category)
      .catch(() => ({ inApp: true, email: true }));
    let saved: Notification | null = null;
    if (allow.inApp) {
      saved = await this.repo.save(
        this.repo.create({
          userId: input.userId,
          type,
          category,
          title: (input.title ?? '').slice(0, 255), // Columna varchar(255)
          body: input.body ?? '',
          payload,
          event: input.event ?? null, // [2026-11-26]: enviados por evento en Gestión
        }),
      );
      this.events.emit(NOTIFICATION_CREATED_EVENT, saved); // [Observer]: el canal SSE se entera sin acoplar este caso de uso al transporte
    }
    if (input.email && allow.email) await this.sendEmail(input);
    return saved;
  }

  // [sendEmail]: mismo diseño que los correos de Auth (linkEmail) · fail-soft: el aviso en la campana ya quedó guardado
  private async sendEmail(input: PublishNotificationInput): Promise<void> {
    const user = await this.users.findById(input.userId);
    if (!user) return;
    const base = (process.env.FRONTEND_URL ?? 'http://localhost:9000').replace(
      /\/$/,
      '',
    );
    await this.mail
      .execute(
        linkEmail({
          to: user.email,
          firstName: user.firstName ?? '',
          subject: input.title ?? '',
          intro: input.body ?? '',
          button: 'Abrir en Aula de Idiomas',
          link: `${base}${input.href ?? '/notificaciones'}`,
          footer:
            'Recibes este correo por la actividad de tu cuenta en Aula de Idiomas.',
        }),
      )
      .catch((err: unknown) =>
        this.logger.warn(
          `Aviso por correo no encolado: ${err instanceof Error ? err.message : String(err)}`,
        ),
      );
  }
}
