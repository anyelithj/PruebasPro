import { NotFoundException } from '@nestjs/common';
import {
  DeleteNotificationsUseCase,
  ListMyNotificationsUseCase,
} from '../../../../src/modules/notifications/application/use-cases/my-notifications.use-case';
import { SendAnnouncementUseCase } from '../../../../src/modules/notifications/application/use-cases/send-announcement.use-case';
import { Role } from '../../../../src/modules/users/domain/value-objects/role.vo';
// [Suite Bandeja de notificaciones · RF-152]: filtro + paginación acotada, eliminar solo lo propio y aviso del ADMIN a usuario/rol/todos (solo activos) | [Patrón]: Test Double (repositorios en memoria) | [Herramienta]: Jest

describe('ListMyNotificationsUseCase', () => {
  const repo = {
    findAndCount: jest.fn(async () => [[], 0]),
    count: jest.fn(async () => 3),
    // [2026-11-22]: conteo por categoría (GROUP BY) → QueryBuilder encadenable que devuelve filas crudas
    createQueryBuilder: () => {
      const qb = { select: () => qb, addSelect: () => qb, where: () => qb, groupBy: () => qb, getRawMany: async () => [{ category: 'exams', n: '2' }] };
      return qb;
    },
  };
  const uc = new ListMyNotificationsUseCase(repo as never);
  beforeEach(() => jest.clearAllMocks());

  it('por defecto: página 1 de 20, todas las del usuario', async () => {
    const r = await uc.execute('u1');
    expect(repo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1' }, take: 20, skip: 0 }),
    );
    expect(r).toEqual({ items: [], unread: 3, total: 0, page: 1, limit: 20, counts: { exams: 2 } });
  });

  it('filtro «No leídas» y página 3; el límite se acota a 50', async () => {
    await uc.execute('u1', { unreadOnly: true, page: 3, limit: 999 });
    expect(repo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', isRead: false },
        take: 50,
        skip: 100,
      }),
    );
  });

  // [2026-11-22 · diseño 58.1]: pestaña por categoría + buscador (OR título/cuerpo, comodines escapados)
  it('categoría y búsqueda → dos `where` (título | cuerpo) con la categoría', async () => {
    await uc.execute('u1', { category: 'exams', search: '50%' });
    const where = (repo.findAndCount.mock.calls[0] as unknown as [{ where: Array<Record<string, { value?: string }>> }])[0].where;
    expect(where).toHaveLength(2);
    expect(where[0]).toMatchObject({ userId: 'u1', category: 'exams' });
    expect(where[0].title?.value).toBe('%50\\%%'); // El «%» del usuario queda escapado (no es comodín)
  });
});

describe('DeleteNotificationsUseCase', () => {
  const repo = { delete: jest.fn(async () => ({ affected: 1 })) };
  const uc = new DeleteNotificationsUseCase(repo as never);

  it('con id borra solo esa y solo si es del usuario', async () => {
    await expect(uc.execute('u1', 'n1')).resolves.toEqual({ deleted: 1 });
    expect(repo.delete).toHaveBeenCalledWith({ userId: 'u1', id: 'n1' });
  });

  it('sin id borra solo las leídas', async () => {
    await uc.execute('u1');
    expect(repo.delete).toHaveBeenLastCalledWith({
      userId: 'u1',
      isRead: true,
    });
  });
});

describe('SendAnnouncementUseCase', () => {
  const user = (id: string, isActive = true) => ({ id, isActive });
  function setup(all = [user('a'), user('b', false), user('c')]) {
    const users = {
      findById: jest.fn(
        async (id: string) => all.find((u) => u.id === id) ?? null,
      ),
      // Paginación real de 100 por página → con 150 usuarios recorre 2 páginas
      listAll: jest.fn(async ({ page }: { page: number }) => ({
        data: all.slice((page - 1) * 100, page * 100),
        total: all.length,
        page,
        limit: 100,
      })),
    };
    const publish = { execute: jest.fn(async () => ({})) };
    return {
      users,
      publish,
      uc: new SendAnnouncementUseCase(users as never, publish as never),
    };
  }
  const base = {
    title: 'Mantenimiento',
    body: 'El sábado a las 22:00',
    sentBy: 'admin1',
  };

  it('a todos: solo usuarios activos, con auditoría en payload', async () => {
    const s = setup();
    await expect(
      s.uc.execute({ ...base, target: { kind: 'all' } }),
    ).resolves.toEqual({ sent: 2 });
    expect(s.publish.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'a',
        payload: { announcement: true, announcementId: expect.any(String), sentBy: 'admin1' }, // [2026-11-23]: mismo id en todas las copias (Gestión → Avisos)
      }),
    );
    expect(s.publish.execute).not.toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'b' }),
    );
  });

  it('a un rol: pasa el rol al repositorio', async () => {
    const s = setup();
    await s.uc.execute({
      ...base,
      target: { kind: 'role', role: Role.TEACHER },
    });
    expect(s.users.listAll).toHaveBeenCalledWith(
      expect.objectContaining({ role: Role.TEACHER }),
    );
  });

  it('a un usuario inactivo o inexistente → 404 y no crea avisos', async () => {
    const s = setup();
    await expect(
      s.uc.execute({ ...base, target: { kind: 'user', userId: 'b' } }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(s.publish.execute).not.toHaveBeenCalled();
  });

  it('recorre varias páginas de usuarios', async () => {
    const many = Array.from({ length: 150 }, (_, i) => user(`u${i}`));
    const s = setup(many);
    await expect(
      s.uc.execute({ ...base, target: { kind: 'all' } }),
    ).resolves.toEqual({ sent: 150 });
    expect(s.users.listAll).toHaveBeenCalledTimes(2);
  });
});
