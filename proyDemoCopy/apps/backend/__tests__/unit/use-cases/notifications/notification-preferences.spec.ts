import { NotificationType } from '../../../../src/modules/notifications/domain/entities/notification.entity';
import { categoryOf } from '../../../../src/modules/notifications/domain/notification-category';
import { NotificationPreferencesUseCase, toView } from '../../../../src/modules/notifications/application/use-cases/notification-preferences.use-case';
import { PublishNotificationUseCase } from '../../../../src/modules/notifications/application/use-cases/publish-notification.use-case';
// [Spec Preferencias de notificación · 2026-11-22 · diseño 58.2]: categoría del aviso, vista de preferencias, guardado y entrega según canales | Jest + Test Doubles

describe('categoryOf', () => {
  it.each([
    [NotificationType.SYSTEM, { announcement: true, href: '/foros' }, 'announcements'], // El aviso del ADMIN manda
    [NotificationType.SCORE, null, 'exams'],
    [NotificationType.PASSWORD_RESET, null, 'account'],
    [NotificationType.SYSTEM, { href: '/admin/reports' }, 'reports'],
    [NotificationType.SYSTEM, { href: '/admin/curriculum/1' }, 'content'],
    [NotificationType.SYSTEM, { href: '/foros/hilo/9' }, 'community'],
    [NotificationType.SYSTEM, { href: '/courses' }, 'courses'],
    [NotificationType.SYSTEM, {}, 'system'],
  ])('%s %j → %s', (type, payload, expected) => expect(categoryOf(type, payload)).toBe(expected));
});

describe('NotificationPreferencesUseCase', () => {
  // [repo]: doble en memoria con `findOneBy` / `create` / `save`
  const repo = () => {
    let row: Record<string, unknown> | null = null;
    return {
      findOneBy: () => Promise.resolve(row),
      create: (x: Record<string, unknown>) => x,
      save: (x: Record<string, unknown>) => Promise.resolve((row = x)),
    };
  };

  it('sin fila → todo activo; la seguridad no se puede apagar', async () => {
    const uc = new NotificationPreferencesUseCase(repo() as never);
    const saved = await uc.save('u1', { email: false, categories: { exams: false, account: false } });
    expect(saved.email).toBe(false);
    expect(saved.categories.exams).toBe(false);
    expect(saved.categories.account).toBe(true);
    expect(saved.categories.courses).toBe(true);
    expect(toView(null).locked).toEqual(['account']);
  });

  it('allows: categoría apagada = ningún canal; seguridad siempre', async () => {
    const uc = new NotificationPreferencesUseCase(repo() as never);
    await uc.save('u1', { inApp: true, email: false, categories: { exams: false } });
    await expect(uc.allows('u1', 'exams')).resolves.toEqual({ inApp: false, email: false });
    await expect(uc.allows('u1', 'courses')).resolves.toEqual({ inApp: true, email: false });
    await expect(uc.allows('u1', 'account')).resolves.toEqual({ inApp: true, email: true });
  });
});

describe('PublishNotificationUseCase + preferencias', () => {
  // [2026-11-26]: + regla del evento automático (por defecto: activa, plantilla del catálogo)
  const build = (allow: { inApp: boolean; email: boolean }, rule: { enabled: boolean; email: boolean; title: string; body: string } | null = null) => {
    const saved: unknown[] = [];
    const mails: unknown[] = [];
    const uc = new PublishNotificationUseCase(
      { create: (x: unknown) => x, save: (x: unknown) => Promise.resolve((saved.push(x), x)) } as never,
      { emit: () => true } as never,
      { findById: () => Promise.resolve({ email: 'a@b.c', firstName: 'A' }) } as never,
      { execute: (x: unknown) => Promise.resolve(mails.push(x)) } as never,
      { allows: () => Promise.resolve(allow) } as never,
      { resolve: () => (rule ? Promise.resolve(rule) : Promise.reject(new Error('sin BD'))) } as never,
    );
    return { uc, saved, mails };
  };

  it('guarda la categoría y respeta «correo» apagado', async () => {
    const { uc, saved, mails } = build({ inApp: true, email: false });
    await uc.execute({ userId: 'u1', title: 'T', body: 'B', href: '/courses', email: true });
    expect(saved[0]).toMatchObject({ category: 'courses' });
    expect(mails).toHaveLength(0);
  });

  it('«plataforma» apagada → no se guarda en la campana (null)', async () => {
    const { uc, saved } = build({ inApp: false, email: false });
    await expect(uc.execute({ userId: 'u1', title: 'T', body: 'B' })).resolves.toBeNull();
    expect(saved).toHaveLength(0);
  });

  // [Notificaciones automáticas · 2026-11-26]: evento apagado por el ADMIN → nadie lo recibe · encendido → plantilla con variables, categoría del catálogo y evento guardado
  it('evento desactivado no se envía', async () => {
    const { uc, saved } = build({ inApp: true, email: true }, { enabled: false, email: false, title: 'x', body: 'y' });
    await expect(uc.execute({ userId: 'u1', event: 'exam.passed', vars: { percent: 90 } })).resolves.toBeNull();
    expect(saved).toHaveLength(0);
  });

  it('evento activo usa la plantilla del ADMIN', async () => {
    const { uc, saved } = build({ inApp: true, email: true }, { enabled: true, email: false, title: 'Bien: {percent} %', body: 'Sigue así' });
    await uc.execute({ userId: 'u1', event: 'exam.passed', vars: { percent: 90 } });
    expect(saved[0]).toMatchObject({ title: 'Bien: 90 %', body: 'Sigue así', category: 'exams', event: 'exam.passed' });
  });

  it('sin regla legible → plantilla del catálogo (fail-open)', async () => {
    const { uc, saved } = build({ inApp: true, email: true });
    await uc.execute({ userId: 'u1', event: 'exam.passed', vars: { percent: 75 } });
    expect(saved[0]).toMatchObject({ title: '¡Aprobaste el examen!', body: 'Obtuviste 75 % de aciertos.' });
  });
});
