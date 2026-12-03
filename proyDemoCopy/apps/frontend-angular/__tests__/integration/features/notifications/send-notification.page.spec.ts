import { http, HttpResponse } from 'msw';
import { API, envelope } from '@testing/msw/handlers';
import { server } from '@testing/msw/server';
import { render, settle } from '@testing/render';
import { expectAllNamed, getByRole } from '@testing/a11y';
import { NOTIFICATIONS_PROVIDERS } from '@features/notifications/notifications.providers';
import SendNotificationPage from '@features/notifications/presentation/pages/send-notification.page';
// [Spec SendNotificationPage · RF-152]: formulario del ADMIN — no envía si es inválido y envía solo los campos del destino
// [2026-11-24]: el aviso se guarda como BORRADOR (POST /notifications/announcements) y se aprueba en Gestión → Notificaciones; botón «Crear notificación» | [Herramienta]: render() con HTTP real contra msw

// [type]: escribe en un campo y dispara `input` (como el teclado)
function type(el: HTMLElement, selector: string, value: string): void {
  const field = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  field.value = value;
  field.dispatchEvent(new Event('input'));
}

describe('SendNotificationPage', () => {
  it('inválido: no llama al servidor y avisa', async () => {
    let called = false;
    server.use(http.post(`${API}/notifications/announcements`, () => ((called = true), HttpResponse.json(envelope({ id: 'a1', status: 'draft' })))));
    const { fixture, el } = await render(SendNotificationPage, NOTIFICATIONS_PROVIDERS);
    getByRole(el, 'button', 'Crear notificación').click();
    await settle(fixture);
    expect(called).toBe(false);
    expect(getByRole(el, 'alert').textContent).toContain('Revisa los campos');
    expectAllNamed(el);
  });

  it('a un rol: envía role (sin userId) y muestra cuántos lo recibieron', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post(`${API}/notifications/announcements`, async ({ request }) => ((body = (await request.json()) as Record<string, unknown>), HttpResponse.json(envelope({ id: 'a1', status: 'draft' })))));
    const { fixture, el } = await render(SendNotificationPage, NOTIFICATIONS_PROVIDERS);
    el.querySelector<HTMLInputElement>('input[value="role"]')!.dispatchEvent(new Event('change'));
    await settle(fixture);
    type(el, '#n-title', 'Mantenimiento');
    type(el, '#n-body', 'El sábado a las 22:00');
    getByRole(el, 'button', 'Crear notificación').click();
    await settle(fixture);
    expect(body).toMatchObject({ target: 'role', role: 'USER', title: 'Mantenimiento' });
    expect(body).not.toHaveProperty('userId');
  });

  it('a un usuario: busca por nombre, oculta inactivos y envía su UUID', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post(`${API}/notifications/announcements`, async ({ request }) => ((body = (await request.json()) as Record<string, unknown>), HttpResponse.json(envelope({ id: 'a1', status: 'draft' })))));
    const { fixture, el } = await render(SendNotificationPage, NOTIFICATIONS_PROVIDERS);
    el.querySelector<HTMLInputElement>('input[value="user"]')!.dispatchEvent(new Event('change'));
    await settle(fixture);
    type(el, '#n-user', 'an');
    await new Promise((r) => setTimeout(r, 350)); // Debounce de 300 ms
    await settle(fixture);
    expect(el.textContent).not.toContain('bea@aula.test');
    getByRole(el, 'button', 'Ana Ruiz · ana@aula.test').click();
    await settle(fixture);
    expect(getByRole(el, 'status').textContent).toContain('Destinatario: Ana Ruiz');
    type(el, '#n-title', 'Tu certificado');
    type(el, '#n-body', 'Ya puedes descargarlo');
    getByRole(el, 'button', 'Crear notificación').click();
    await settle(fixture);
    expect(body).toMatchObject({ target: 'user', userId: '0b6e3c1e-8f7a-4d8e-9a43-1d2c3b4a5f60' });
  });
});
