import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { NotificationsRepository } from '@features/notifications/domain/notifications.repository.port';
import type { AppNotification, Inbox, InboxQuery } from '@features/notifications/domain/models/notifications';
import { NotificationsFacade } from '@features/notifications/application/notifications.facade';
// [Spec NotificationsFacade]: casos de uso y transiciones de estado con signals (carga, vacío, en vivo sin duplicados, marcar leída optimista con reversión) | [Patrón]: Test Double (repositorio falso, sin HTTP)

const n = (id: string, isRead = false): AppNotification => ({ id, title: id, body: '', isRead, createdAt: '2026-10-15T00:00:00Z', payload: null });

function setup(inbox: Inbox, markRead = () => of({})) {
  const live = new Subject<AppNotification>();
  const repo: NotificationsRepository = {
    inbox: jest.fn((q?: InboxQuery) => of(q && q.page > 1 ? { items: [n('p2')], unread: inbox.unread, total: inbox.total, page: 2, limit: 1 } : inbox)),
    markRead,
    markAllRead: () => of({}),
    remove: () => of({}),
    clearRead: () => of({}),
    send: () => of({ sent: 2 }),
    searchUsers: jest.fn(() => of([])),
    live: () => live,
    // [2026-11-22 · diseño 58.2]: preferencias (el servidor devuelve la vista guardada)
    preferences: () => of({ inApp: true, email: true, categories: { exams: true, account: true }, locked: ['account'] }),
    savePreferences: jest.fn((p) => of({ ...p, locked: ['account'] })),
  };
  TestBed.configureTestingModule({ providers: [NotificationsFacade, { provide: NotificationsRepository, useValue: repo }] });
  return { facade: TestBed.inject(NotificationsFacade), live, repo };
}

describe('NotificationsFacade', () => {
  // [2026-11-22 · diseño 58.1]: la pestaña por categoría y el buscador viajan en la consulta (solo si tienen valor)
  it('setCategory y setSearch → página 1 con categoría y texto; vacíos no se envían', async () => {
    const { facade, repo } = setup({ items: [n('a')], unread: 1, total: 1 });
    await facade.setCategory('exams');
    expect(repo.inbox).toHaveBeenLastCalledWith({ filter: 'all', page: 1, category: 'exams' });
    await facade.setSearch('  nota ');
    expect(repo.inbox).toHaveBeenLastCalledWith({ filter: 'all', page: 1, category: 'exams', search: 'nota' });
    await facade.setCategory(null);
    await facade.setSearch('');
    expect(repo.inbox).toHaveBeenLastCalledWith({ filter: 'all', page: 1 });
  });

  it('savePrefs guarda y deja la respuesta del servidor', async () => {
    const { facade, repo } = setup({ items: [], unread: 0 });
    await facade.loadPrefs();
    await expect(facade.savePrefs({ inApp: true, email: false, categories: { exams: false } })).resolves.toBe(true);
    expect(repo.savePreferences).toHaveBeenCalledWith({ inApp: true, email: false, categories: { exams: false } });
    expect(facade.prefs.data()?.email).toBe(false);
  });

  it('carga la bandeja; sin elementos el estado es «empty»', async () => {
    const { facade } = setup({ items: [], unread: 0 });
    await facade.load();
    expect(facade.inbox.status()).toBe('empty');
  });

  it('un aviso en vivo entra arriba y suma al contador; el duplicado se ignora', async () => {
    const { facade, live } = setup({ items: [n('a')], unread: 1 });
    await facade.load();
    facade.connect(TestBed.inject(DestroyRef));
    live.next(n('b'));
    live.next(n('b'));
    expect(facade.inbox.data()?.items.map((i) => i.id)).toEqual(['b', 'a']);
    expect(facade.unread()).toBe(2);
  });

  it('marcar leída es optimista y se revierte si el servidor falla', async () => {
    const { facade } = setup({ items: [n('a')], unread: 1 }, () => throwError(() => new Error('boom')));
    await facade.load();
    await facade.markRead('a');
    expect(facade.unread()).toBe(1);
    expect(facade.inbox.error()).toBe('boom');
  });

  // [RF-152]: filtro, paginación y eliminar
  it('cambiar a «No leídas» pide la página 1 con el filtro', async () => {
    const { facade, repo } = setup({ items: [n('a')], unread: 1 });
    await facade.setFilter('unread');
    expect(repo.inbox).toHaveBeenLastCalledWith({ filter: 'unread', page: 1 });
  });

  it('«Cargar más» añade la página 2 al final sin duplicar', async () => {
    const { facade } = setup({ items: [n('a')], unread: 1, total: 2, page: 1, limit: 1 });
    await facade.load(true);
    expect(facade.hasMore()).toBe(true);
    await facade.loadMore();
    expect(facade.inbox.data()?.items.map((i) => i.id)).toEqual(['a', 'p2']);
    expect(facade.hasMore()).toBe(false);
  });

  it('eliminar un no leído baja el contador; «Borrar leídas» conserva los pendientes', async () => {
    const { facade } = setup({ items: [n('a'), n('b', true), n('c')], unread: 2 });
    await facade.load();
    await facade.remove('a');
    expect(facade.unread()).toBe(1);
    await facade.clearRead();
    expect(facade.inbox.data()?.items.map((i) => i.id)).toEqual(['c']);
  });

  it('send devuelve cuántos usuarios recibieron el aviso', async () => {
    const { facade } = setup({ items: [], unread: 0 });
    await expect(facade.send({ target: 'all', title: 'Hola', body: 'Mensaje' })).resolves.toEqual({ sent: 2 });
  });

  it('searchUsers no consulta con menos de 2 letras', async () => {
    const { facade, repo } = setup({ items: [], unread: 0 });
    await expect(facade.searchUsers(' a ')).resolves.toEqual([]);
    expect(repo.searchUsers).not.toHaveBeenCalled();
    await facade.searchUsers('ana');
    expect(repo.searchUsers).toHaveBeenCalledWith('ana');
  });
});
