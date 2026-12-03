import { deviceOf, NewDeviceListener } from './new-device.listener';
import { UserLoggedInEvent } from '../../domain/events/user-logged-in.event';
// [2026-11-26 · aviso «dispositivo nuevo»]: huella sin versiones · el primer dispositivo no avisa · uno distinto sí · el mismo solo actualiza

const CHROME_WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const SAFARI_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

describe('deviceOf', () => {
  it('navegador + SO sin versión', () => {
    expect(deviceOf(CHROME_WIN)).toEqual({ fingerprint: 'chrome|windows', label: 'Chrome en Windows' });
    expect(deviceOf(SAFARI_IOS).label).toBe('Safari en iOS');
    expect(deviceOf(CHROME_WIN.replace('131.0', '132.0')).fingerprint).toBe('chrome|windows'); // Actualizar el navegador no es «nuevo»
  });
});

describe('NewDeviceListener', () => {
  const build = (rows: Array<{ id: string; userId: string; fingerprint: string; lastIp: string | null }>) => {
    const publish = { execute: jest.fn(async () => null) };
    const repo = {
      findOneBy: jest.fn(async (w: { userId: string; fingerprint: string }) => rows.find((r) => r.userId === w.userId && r.fingerprint === w.fingerprint) ?? null),
      countBy: jest.fn(async (w: { userId: string }) => rows.filter((r) => r.userId === w.userId).length),
      create: (x: unknown) => x,
      save: jest.fn(async (x: (typeof rows)[number]) => (rows.push({ ...x, id: String(rows.length) }), x)),
      update: jest.fn(async () => undefined),
    };
    return { l: new NewDeviceListener(repo as never, publish as never), publish, repo };
  };
  const login = (ua: string) => new UserLoggedInEvent('u1', 'a@b.c', 's1', '1.2.3.4', ua);

  it('primer dispositivo: se registra sin aviso; otro distinto: aviso; el mismo: solo actualiza', async () => {
    const { l, publish, repo } = build([]);
    await l.handle(login(CHROME_WIN));
    expect(publish.execute).not.toHaveBeenCalled();
    await l.handle(login(SAFARI_IOS));
    expect(publish.execute).toHaveBeenCalledWith(expect.objectContaining({ event: 'account.new_device', vars: expect.objectContaining({ device: 'Safari en iOS' }) }));
    await l.handle(login(CHROME_WIN));
    expect(publish.execute).toHaveBeenCalledTimes(1);
    expect(repo.update).toHaveBeenCalled();
  });
});
