import { signal } from '@angular/core';
import { http, HttpResponse } from 'msw';
import { API, envelope } from '@testing/msw/handlers';
import { server } from '@testing/msw/server';
import { render, settle } from '@testing/render';
import { getByRole } from '@testing/a11y';
import { SessionService } from '@core/auth/session.service';
import { HELP_PROVIDERS } from '@features/help/help.routes';
import FaqPage from '@features/help/presentation/pages/faq.page';
// [Spec FaqPage]: lista pública, búsqueda instantánea con conteo anunciado, sin acciones de gestión (2026-11-22) y error | [Herramienta]: render() con HTTP real contra msw + sesión falsa

const faqs = [
  { id: 'f1', question: '¿Cómo pido mi certificado?', answer: 'En Mis certificados.', category: 'certificados', role: 'USER', locale: 'es', manualSlug: 'estudiante', reviewedAt: '2026-10-16T00:00:00Z' },
  { id: 'f2', question: '¿La plataforma cobra dinero real?', answer: 'No, modo de prueba.', category: 'pagos', role: 'ALL', locale: 'es', manualSlug: null, reviewedAt: '2026-10-16T00:00:00Z' },
];
const providers = (role: 'ADMIN' | 'USER' | null) => [
  ...HELP_PROVIDERS,
  { provide: SessionService, useValue: { hasRole: (r: string) => r === role, isAuthenticated: signal(role !== null), user: signal(null) } },
];

describe('FaqPage', () => {
  beforeEach(() => server.use(http.get(`${API}/help/faqs`, () => HttpResponse.json(envelope(faqs)))));

  it('visitante: ve las FAQ en acordeón nativo, sin botones de ADMIN', async () => {
    const { el } = await render(FaqPage, providers(null));
    expect(el.querySelectorAll('details summary')).toHaveLength(2);
    expect(el.textContent).not.toContain('Nueva pregunta');
    expect(el.querySelector('a[href="/ayuda/manual/estudiante"]')).not.toBeNull();
  });

  it('buscar + «Filtrar» filtra y anuncia el conteo', async () => {
    const { el, fixture } = await render(FaqPage, providers('USER'));
    const input = el.querySelector('form[role="search"] input[type="search"]') as HTMLInputElement; // [2026-11-22]: panel común (aula-filter-panel)
    input.value = 'dinero';
    input.dispatchEvent(new Event('input'));
    (el.querySelector('form[role="search"]') as HTMLFormElement).dispatchEvent(new Event('submit')); // «Filtrar» aplica el borrador
    await settle(fixture);
    expect(getByRole(el, 'status').textContent).toContain('1 preguntas');
    expect(el.querySelectorAll('details')).toHaveLength(1);
  });

  it('ADMIN: solo lectura (crear/editar/archivar viven en Gestión → Soporte y Guía)', async () => {
    const { el } = await render(FaqPage, providers('ADMIN'));
    expect(el.textContent).not.toContain('Nueva pregunta');
    expect(el.querySelector('button[aria-label^="Archivar:"]')).toBeNull();
    expect(el.querySelector('button[aria-label^="Editar:"]')).toBeNull();
  });

  it('error al cargar', async () => {
    server.use(http.get(`${API}/help/faqs`, () => HttpResponse.json({ message: 'Servicio no disponible' }, { status: 500 })));
    const { el } = await render(FaqPage, providers(null));
    expect(getByRole(el, 'alert').textContent).toBeTruthy();
  });
});
