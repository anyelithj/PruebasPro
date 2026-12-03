// [Spec PolyglotDraftClient · 2026-11-27]: filtros puros del borrador de la IA — emoji real (no «:shirt:») y alfabeto por idioma | [Patrón]: Unit Test (funciones puras) | [Principio]: Determinista
import { cleanConcepts, realEmoji } from './polyglot-draft-client.adapter';

describe('realEmoji', () => {
  it('acepta un emoji Unicode', () => expect(realEmoji('👕')).toBe('👕'));
  it('toma el emoji compuesto completo (sin partirlo) y solo el primero', () => expect(realEmoji('👩‍🏫👨‍⚕️')).toBe('👩‍🏫'));
  it('descarta shortcodes y texto', () => {
    expect(realEmoji(':shirt:')).toBe('');
    expect(realEmoji('shirt')).toBe('');
    expect(realEmoji(undefined)).toBe('');
  });
});

describe('cleanConcepts', () => {
  it('quita repetidos y términos rusos en letras latinas', () => {
    const out = cleanConcepts([
      { gloss: 'camisa', terms: { en: 'shirt', ru: 'рубашка' } },
      { gloss: 'Camisa', terms: { en: 'shirt' } },
      { gloss: 'zapato', terms: { en: 'shoe', ru: 'botinok' } },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]!.terms.ru).toBe('рубашка');
    expect(out[1]!.terms.ru).toBeUndefined();
  });
});
