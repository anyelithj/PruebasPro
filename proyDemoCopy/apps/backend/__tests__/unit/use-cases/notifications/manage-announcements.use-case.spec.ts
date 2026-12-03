import { NotFoundException } from '@nestjs/common';
import { ManageAnnouncementsUseCase } from '../../../../src/modules/notifications/application/use-cases/manage-announcements.use-case';
// [ManageAnnouncements · 2026-11-23]: Gestión → Notificaciones — editar/eliminar actúa sobre TODAS las copias del aviso; id inexistente → 404
// [2026-11-24]: «Crear notificación» guarda un borrador; publicar lo reparte con el MISMO id y borra el borrador

const row = { id: 'a1', title: 'Hola', body: 'Texto', href: null, sentAt: '2026-11-23T10:00:00Z', recipients: 3, read: 1 };
const DRAFT_ID = '11111111-2222-4333-8444-555555555555';
const draft = { id: DRAFT_ID, title: 'Hola', body: 'Texto', href: null, target: 'role', role: 'USER', userId: null, email: false, createdBy: 'admin', createdAt: new Date('2026-11-24T10:00:00Z') };
// `drafts` simulado: TypeORM Repository mínimo (solo lo que usa el caso de uso)
const repoOf = (found: unknown = null) => ({ findOneBy: jest.fn().mockResolvedValue(found), find: jest.fn().mockResolvedValue([]), delete: jest.fn(), update: jest.fn(), save: jest.fn((d: unknown) => d), create: jest.fn((d: object) => ({ ...d, id: DRAFT_ID, createdAt: new Date() })) });

describe('ManageAnnouncementsUseCase', () => {
  it('editar actualiza por id y devuelve el aviso', async () => {
    const query = jest.fn().mockResolvedValueOnce([row]).mockResolvedValueOnce([[], 3]).mockResolvedValueOnce([{ ...row, title: 'Nuevo' }]);
    const uc = new ManageAnnouncementsUseCase({ query } as never, repoOf() as never, {} as never);
    await expect(uc.update('a1', { title: 'Nuevo', body: 'Texto', href: '' })).resolves.toMatchObject({ title: 'Nuevo', status: 'sent' });
    expect(query.mock.calls[1][1]).toEqual(['a1', 'Nuevo', 'Texto', null]); // '' → sin enlace
  });
  it('eliminar informa cuántas copias borró y 404 si no hay', async () => {
    const query = jest.fn().mockResolvedValueOnce([[], 3]).mockResolvedValueOnce([[], 0]);
    const uc = new ManageAnnouncementsUseCase({ query } as never, repoOf() as never, {} as never);
    await expect(uc.remove('a1')).resolves.toEqual({ deleted: 3 });
    await expect(uc.remove('x')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('crear guarda un borrador que no llega a nadie', async () => {
    const drafts = repoOf();
    const uc = new ManageAnnouncementsUseCase({ query: jest.fn() } as never, drafts as never, {} as never);
    await expect(uc.createDraft({ target: { kind: 'all' }, title: 'Hola', body: 'Texto' }, 'admin')).resolves.toMatchObject({ status: 'draft', recipients: 0 });
  });
  it('publicar reparte con el id del borrador y lo elimina', async () => {
    const drafts = repoOf(draft);
    const send = { execute: jest.fn().mockResolvedValue({ sent: 4 }) };
    const uc = new ManageAnnouncementsUseCase({ query: jest.fn() } as never, drafts as never, send as never);
    await expect(uc.publish(DRAFT_ID)).resolves.toEqual({ sent: 4 });
    expect(send.execute).toHaveBeenCalledWith(expect.objectContaining({ announcementId: DRAFT_ID, target: { kind: 'role', role: 'USER' } }));
    expect(drafts.delete).toHaveBeenCalledWith({ id: DRAFT_ID });
  });
});
