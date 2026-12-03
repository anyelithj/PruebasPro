import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { KnownDevice } from '../../domain/entities/known-device.entity';
import { USER_LOGGED_IN_EVENT, UserLoggedInEvent } from '../../domain/events/user-logged-in.event';
import { PublishNotificationUseCase } from '../../../notifications/application/use-cases/publish-notification.use-case';
// [NewDeviceListener · 2026-11-26 · aviso «inicio de sesión desde un dispositivo nuevo»]: en cada login registra el dispositivo (navegador + SO);
//   si es nuevo y el usuario ya tenía otros → aviso de seguridad (categoría «account», siempre activa para el usuario; el ADMIN puede editar el texto)
//   el PRIMER dispositivo (registro) no avisa | fail-soft: nunca rompe el login
// [Patrón]: Observer (Async Subscriber) + Upsert | [Principio]: SRP + Security by design | [Paradigma]: Event-Driven

// [deviceOf]: User-Agent → huella y nombre legible (familia del navegador + SO, sin versiones) | Función pura (testeada)
//   ponytail: reconocimiento por expresiones regulares de los navegadores comunes; un parser de UA si hace falta más precisión
export function deviceOf(ua: string | undefined | null): { fingerprint: string; label: string } {
  const s = ua ?? '';
  // Orden importa: Edge y Opera también dicen «Chrome»; Chrome también dice «Safari»
  const browser = /Edg\//.test(s) ? 'Edge' : /OPR\/|Opera/.test(s) ? 'Opera' : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : 'Otro navegador';
  const os = /Windows/.test(s) ? 'Windows' : /Android/.test(s) ? 'Android' : /iPhone|iPad|iOS/.test(s) ? 'iOS' : /Mac OS X|Macintosh/.test(s) ? 'macOS' : /Linux/.test(s) ? 'Linux' : 'sistema desconocido';
  return { fingerprint: `${browser}|${os}`.toLowerCase().slice(0, 80), label: `${browser} en ${os}` };
}

@Injectable()
export class NewDeviceListener {
  private readonly logger = new Logger(NewDeviceListener.name);

  constructor(
    @InjectRepository(KnownDevice) private readonly devices: Repository<KnownDevice>,
    private readonly publish: PublishNotificationUseCase,
  ) {}

  @OnEvent(USER_LOGGED_IN_EVENT, { async: true }) // `async: true` (NestJS): no retrasa la respuesta del login
  async handle(e: UserLoggedInEvent): Promise<void> {
    try {
      const { fingerprint, label } = deviceOf(e.userAgent);
      const known = await this.devices.findOneBy({ userId: e.userId, fingerprint });
      if (known) {
        await this.devices.update(known.id, { lastSeenAt: e.occurredAt, lastIp: e.ipAddress ?? known.lastIp });
        return;
      }
      const others = await this.devices.countBy({ userId: e.userId });
      await this.devices.save(this.devices.create({ userId: e.userId, fingerprint, label, lastIp: e.ipAddress ?? null, lastSeenAt: e.occurredAt }));
      if (others === 0) return; // Primer dispositivo registrado → no es «nuevo»
      await this.publish.execute({
        userId: e.userId,
        event: 'account.new_device',
        vars: { device: label, ip: e.ipAddress ?? 'IP desconocida', date: e.occurredAt.toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC' },
        href: '/profile/edit', // Cambiar contraseña / activar 2FA
      });
    } catch (err) {
      this.logger.warn(`Registro de dispositivo fallido: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
