import { AUTOMATIC_EVENTS, AUTOMATIC_EVENT_KEYS, render } from '../../../../src/modules/notifications/domain/automatic-events';
import { NOTIFICATION_CATEGORIES } from '../../../../src/modules/notifications/domain/notification-category';
// [Catálogo de notificaciones automáticas · 2026-11-26]: plantillas y coherencia del catálogo

describe('automatic-events', () => {
  it('render rellena variables y limpia huecos', () => {
    expect(render('Hola {name}, tienes {n} avisos', { name: 'Ana', n: 3 })).toBe('Hola Ana, tienes 3 avisos');
    expect(render('Recurso listo. {note}', {})).toBe('Recurso listo.');
  });

  it('cada evento usa solo sus variables declaradas y una categoría válida', () => {
    for (const k of AUTOMATIC_EVENT_KEYS) {
      const d = AUTOMATIC_EVENTS[k];
      const used = [...`${d.title} ${d.body}`.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      expect(used.every((v) => (d.vars as readonly string[]).includes(v!))).toBe(true);
      expect(NOTIFICATION_CATEGORIES).toContain(d.category);
    }
  });
});
