import { dictationShape, paragraphsOf, rebalance, salvageParagraphs, shortfall } from '../reading-draft-client.adapter';
// [Spec dictado · 2026-11-24]: la IA devuelve una LISTA de frases ({"sentences":[…]}) y el servidor la reparte en ≥ 3 párrafos de ≥ 5 frases (sin otra llamada al LLM)

const sentences = Array.from({ length: 18 }, (_, i) => `This is sentence number ${i + 1}.`);

describe('reading draft · dictado en formato «sentences»', () => {
  it('18 frases → 3 párrafos de 6 y sin faltantes', () => {
    const shape = dictationShape('A2');
    const paragraphs = rebalance(paragraphsOf({ sentences }, false), 'en', shape, false);
    expect(paragraphs).toHaveLength(3);
    expect(paragraphs.every((p) => p.split('. ').length >= 5)).toBe(true);
    expect(shortfall(paragraphs, 'en', shape, false)).toBeNull();
  });

  it('rescata las frases completas de un JSON cortado', () => {
    const raw = salvageParagraphs('{"title":"T","sentences":["One.","Two.","Thr');
    expect(raw).toMatchObject({ title: 'T' });
    expect((raw!.paragraphs as string[]).slice(0, 2)).toEqual(['One.', 'Two.']);
  });
});
