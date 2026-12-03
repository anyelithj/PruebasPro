import { http, HttpResponse } from 'msw';
import { API, envelope } from '@testing/msw/handlers';
import { server } from '@testing/msw/server';
import { render, settle } from '@testing/render';
import { getByRole } from '@testing/a11y';
import { VocabularyEntryFacade } from '@features/vocabulary/application/vocabulary-entry.facade';
import { VocabularyFacade } from '@features/vocabulary/application/vocabulary.facade';
import { VocabularyRepository } from '@features/vocabulary/domain/vocabulary.repository.port';
import { VocabularyHttpRepository } from '@features/vocabulary/infrastructure/vocabulary.http-repository';
import LanguageLookupPage from '@features/vocabulary/presentation/pages/language-lookup.page';
// [Spec LanguageLookupPage · Sprint 8.3]: vacío inicial, deep link ?q= consulta y muestra IPA UK y US + traducción, IA caída → aviso (IPA sí), error → alerta | [Herramienta]: render() + msw

const providers = [{ provide: VocabularyRepository, useClass: VocabularyHttpRepository }, VocabularyFacade, VocabularyEntryFacade];
const lookup = (model = 'qwen2.5:3b', translation = 'paraguas') => ({ id: 'l1', kind: 'term', language: 'en', text: 'umbrella', hits: 0, result: { ipa: null, ipa_uk: 'ʌmbɹˈɛlə', ipa_us: 'ʌmbɹˈɛlɚ', engine: 'espeak-ng 1.52.0', translation: { translation, alternatives: [], model } } });

async function open(q?: string) {
  const r = await render(LanguageLookupPage, providers);
  if (q) {
    r.fixture.componentRef.setInput('q', q);
    r.fixture.componentRef.setInput('lang', 'en');
    await settle(r.fixture);
  }
  return r;
}

describe('LanguageLookupPage', () => {
  it('sin consulta: estado vacío con instrucciones', async () => {
    const { el } = await open();
    // [2026-10-23 · 4.º pase]: rediseño estilo Google Translate → título «Traductor», panel de traducción vacío y carga de CUALQUIER archivo (sin filtro accept)
    expect(el.querySelector('h1')?.textContent).toContain('Traductor');
    expect(el.textContent).toContain('La traducción aparecerá aquí');
    expect(el.querySelector('input[type="file"]')?.getAttribute('accept') ?? '').toBe('');
    // [2026-10-27]: el idioma de origen empieza en «Detectar idioma»
    const from = el.querySelector('select') as HTMLSelectElement;
    expect(from.value).toBe('auto');
    expect(from.options[0]!.textContent).toContain('Detectar idioma');
  });

  it('Detectar idioma: envía source «auto» y muestra «Detectado: Inglés»', async () => {
    let sent: unknown;
    server.use(
      http.post(`${API}/vocabulary/lookup/translate`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(envelope({ translation: 'Me gusta el café por la mañana.', detected_language: 'en' }));
      }),
    );
    const { el, fixture } = await open();
    const area = el.querySelector('textarea')!;
    area.value = 'I like coffee in the morning, but my sister prefers tea with a lot of milk and sugar every single day.';
    area.dispatchEvent(new Event('input'));
    await settle(fixture); // El botón se habilita tras la detección de cambios (jsdom ignora clics en botones deshabilitados)
    getByRole(el, 'button', 'Traducir').click();
    await settle(fixture);
    await settle(fixture);
    expect(sent).toMatchObject({ source: 'auto', target: 'es' });
    expect(el.textContent).toContain('Me gusta el café');
    expect(getByRole(el, 'status').textContent).toContain('Detectado: Inglés');
  });

  it('deep link ?q=umbrella: IPA británico y estadounidense + traducción (sin «Guardar» · 2026-11-22)', async () => {
    server.use(http.post(`${API}/vocabulary/lookup`, () => HttpResponse.json(envelope(lookup()), { status: 201 })));
    const { el } = await open('umbrella');
    expect(el.textContent).toContain('IPA británico');
    expect(el.textContent).toContain('/ʌmbɹˈɛlɚ/');
    expect(el.textContent).toContain('paraguas');
    expect(el.querySelector('[lang="en-fonipa"]')).not.toBeNull();
    expect(el.textContent).not.toContain('Guardar en mi vocabulario');
  });

  it('la IA no respondió: aviso en texto, pero el IPA se muestra', async () => {
    server.use(http.post(`${API}/vocabulary/lookup`, () => HttpResponse.json(envelope(lookup('unavailable', '')), { status: 201 })));
    const { el } = await open('umbrella');
    expect(el.textContent).toContain('no respondió');
    expect(el.textContent).toContain('/ʌmbɹˈɛlə/');
  });

  // [Fix 2026-11-22]: intercambiar dos veces vuelve al estado inicial y no borra la traducción
  it('intercambiar ⇄ intercambia los dos paneles (y otra vez los devuelve)', async () => {
    server.use(http.post(`${API}/vocabulary/lookup/translate`, () => HttpResponse.json(envelope({ translation: 'Hola mundo largo de prueba para el traductor.', detected_language: 'en' }))));
    const { el, fixture } = await open();
    const area = el.querySelector('textarea')!;
    area.value = 'Hello long test world for the translator, more than eighty characters to skip the lookup card.';
    area.dispatchEvent(new Event('input'));
    await settle(fixture);
    getByRole(el, 'button', 'Traducir').click();
    await settle(fixture);
    await settle(fixture);
    const swap = el.querySelector('button[aria-label="Intercambiar idiomas"]') as HTMLButtonElement;
    swap.click();
    await settle(fixture);
    expect((el.querySelector('textarea') as HTMLTextAreaElement).value).toContain('Hola mundo');
    expect(el.textContent).toContain('Hello long test world');
    swap.click();
    await settle(fixture);
    expect((el.querySelector('textarea') as HTMLTextAreaElement).value).toContain('Hello long test world');
    expect(el.textContent).toContain('Hola mundo');
  });

  it('error del backend → alerta', async () => {
    server.use(http.post(`${API}/vocabulary/lookup`, () => HttpResponse.json({ message: 'Servicio de IA no disponible' }, { status: 503 })));
    const { el } = await open('umbrella');
    // El traductor por trozos falla primero → mensaje propio de la pantalla (el detalle técnico queda en la red)
    expect(getByRole(el, 'alert').textContent).toContain('No se pudo traducir');
  });
});
