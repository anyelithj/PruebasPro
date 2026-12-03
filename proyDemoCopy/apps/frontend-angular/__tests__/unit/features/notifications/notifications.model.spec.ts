import { AnnouncementSchema, appendPage, categoryOf, clearRead, groupByDay, hasMore, removeOne, type AppNotification } from '@features/notifications/domain/models/notifications';
// [Spec reglas de la bandeja · RF-152]: funciones puras (paginación sin duplicados, eliminar, borrar leídas) y validación del aviso del ADMIN | [Paradigma]: Funcional (sin TestBed)

const n = (id: string, isRead = false): AppNotification => ({ id, title: id, body: '', isRead, createdAt: '2026-11-18T00:00:00Z', payload: null });

describe('reglas de la bandeja', () => {
  it('appendPage no duplica ids y toma total/página de la respuesta nueva', () => {
    const r = appendPage({ items: [n('a'), n('b')], unread: 2, total: 3, page: 1 }, { items: [n('b'), n('c')], unread: 2, total: 3, page: 2 });
    expect(r.items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(r.page).toBe(2);
  });

  it('removeOne descuenta no leídas y total; un id desconocido no cambia nada', () => {
    const inbox = { items: [n('a'), n('b', true)], unread: 1, total: 2 };
    expect(removeOne(inbox, 'a')).toMatchObject({ unread: 0, total: 1 });
    expect(removeOne(inbox, 'b')).toMatchObject({ unread: 1, total: 1 });
    expect(removeOne(inbox, 'zz')).toBe(inbox);
  });

  it('clearRead deja solo las no leídas', () => {
    expect(clearRead({ items: [n('a'), n('b', true)], unread: 1, total: 5 })).toMatchObject({ items: [n('a')], total: 4 });
  });

  it('hasMore solo con total (la campana no pagina)', () => {
    expect(hasMore({ items: [n('a')], unread: 0 })).toBe(false);
    expect(hasMore({ items: [n('a')], unread: 0, total: 2 })).toBe(true);
  });
});

describe('AnnouncementSchema', () => {
  const ok = { target: 'all' as const, title: 'Mantenimiento', body: 'Sábado 22:00' };
  it('acepta un aviso a todos', () => expect(AnnouncementSchema.safeParse(ok).success).toBe(true));
  it('exige UUID si el destino es un usuario', () => {
    expect(AnnouncementSchema.safeParse({ ...ok, target: 'user', userId: 'abc' }).success).toBe(false);
    expect(AnnouncementSchema.safeParse({ ...ok, target: 'user', userId: '0b6e3c1e-8f7a-4d8e-9a43-1d2c3b4a5f60' }).success).toBe(true);
  });
  it('rechaza enlaces externos (open redirect)', () => {
    expect(AnnouncementSchema.safeParse({ ...ok, href: 'https://malo.test' }).success).toBe(false);
    expect(AnnouncementSchema.safeParse({ ...ok, href: '//malo.test' }).success).toBe(false);
    expect(AnnouncementSchema.safeParse({ ...ok, href: '/cursos' }).success).toBe(true);
  });
  it('título y mensaje de al menos 3 caracteres', () => expect(AnnouncementSchema.safeParse({ ...ok, title: ' a ' }).success).toBe(false));
});

// [2026-11-22 · diseño 58.1]: grupos por día y categoría tolerante
describe('groupByDay · categoryOf', () => {
  const at = (id: string, iso: string): AppNotification => ({ ...n(id), createdAt: iso });
  it('Hoy · Esta semana · Anteriores, sin grupos vacíos y en orden', () => {
    const now = new Date(2026, 10, 22, 15, 0);
    const g = groupByDay([at('a', new Date(2026, 10, 22, 9).toISOString()), at('b', new Date(2026, 10, 18).toISOString()), at('c', new Date(2026, 9, 1).toISOString())], now);
    expect(g.map((x) => [x.key, x.items.map((i) => i.id)])).toEqual([['today', ['a']], ['week', ['b']], ['older', ['c']]]);
    expect(groupByDay([at('x', new Date(2026, 9, 1).toISOString())], now).map((x) => x.key)).toEqual(['older']);
  });
  it('categoryOf: conocida tal cual; ausente o desconocida → system', () => {
    expect(categoryOf({ category: 'exams' })).toBe('exams');
    expect(categoryOf({ category: 'otra' })).toBe('system');
    expect(categoryOf({})).toBe('system');
  });
});
