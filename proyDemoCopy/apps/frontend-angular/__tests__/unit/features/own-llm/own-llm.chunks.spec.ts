import { chunkText, guiraudIndex, mergeCorrections, qualityReport, quoteParts, type WritingCorrection } from '@features/own-llm/domain/models/own-llm';
// [Spec textos largos · 2026-11-24]: el corrector reparte el texto en trozos de frases y une las respuestas con las posiciones desplazadas | Funcional (sin TestBed)

const res = (corrected: string, findings: WritingCorrection['findings'] = []): WritingCorrection => ({
  findings, corrected_text: corrected, explanation_es: '', model_used: 'm', fallback_used: false, latency_ms: 10, flags: [], language: 'en',
});

describe('own-llm · chunkText / mergeCorrections', () => {
  const text = 'First sentence here. Second one is here!\n\nA new paragraph starts. And ends.';

  it('los trozos, unidos, reproducen el texto exacto y cortan en frases', () => {
    const chunks = chunkText(text, 30);
    expect(chunks.map((c) => c.text).join('')).toBe(text);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(text.slice(c.offset, c.offset + c.text.length)).toBe(c.text);
    expect(chunks[0]!.text).toBe('First sentence here. ');
  });

  it('un texto corto es un solo trozo', () => expect(chunkText('Hello world.')).toEqual([{ text: 'Hello world.', offset: 0 }]));

  it('una frase enorme se parte en trozos ≤ 2000', () => {
    const long = 'word '.repeat(900); // 4500 caracteres sin punto
    const chunks = chunkText(long);
    expect(chunks.every((c) => c.text.length <= 2000)).toBe(true);
    expect(chunks.map((c) => c.text).join('')).toBe(long);
  });

  it('desplaza las posiciones y deja como estaba el trozo que falló', () => {
    const chunks = chunkText('I has a cat. She go home.', 12);
    expect(chunks).toHaveLength(2);
    const second = chunks[1]!;
    const merged = mergeCorrections('I has a cat. She go home.', chunks, [
      null,
      res('She goes home.', [{ type: 'grammar', original: 'go', correction: 'goes', explanation_es: 'x', start: 4, end: 6 }]),
    ])!;
    expect(merged.corrected_text).toBe('I has a cat. She goes home.');
    expect(merged.findings[0]).toMatchObject({ start: second.offset + 4, end: second.offset + 6 });
    expect(merged.flags).toContain('partial:1');
  });

  it('todos los trozos fallaron → null', () => expect(mergeCorrections('a b c.', chunkText('a b c.'), [null])).toBeNull());
});

// [Spec análisis de calidad · 2026-11-24]: % por grupo desde los hallazgos reales + índice de Guiraud

describe('own-llm · qualityReport', () => {
  it('Guiraud = distintas / √total', () => expect(guiraudIndex('the cat the dog')).toBe(1.5)); // 3 / √4
  it('cada grupo baja con sus hallazgos', () => {
    const f = (type: 'spelling' | 'grammar'): WritingCorrection['findings'][number] => ({ type, original: 'a', correction: 'b', explanation_es: '', start: 0, end: 1 });
    const r = qualityReport('one two three four five six seven eight nine ten', [f('spelling'), f('grammar'), f('grammar')]);
    expect(r.rows.find((x) => x.key === 'spelling')).toMatchObject({ n: 1, pct: 90 });
    expect(r.rows.find((x) => x.key === 'grammar')).toMatchObject({ n: 2, pct: 80 });
    expect(r.rows.find((x) => x.key === 'register')).toMatchObject({ n: 0, pct: 100 });
    expect(r.rows.at(-1)!.key).toBe('lexicon');
  });
});

// [2026-11-24]: citas de la explicación → error en rojo, forma correcta en azul

describe('quoteParts', () => {
  it('marca la cita tras «en lugar de» como error y la otra como correcta', () => {
    const p = quoteParts("Se usa 'conducir' (conduct) en lugar de 'realizar' (research).", 'research', 'conduct');
    expect(p.filter((x) => x.tone).map((x) => [x.text, x.tone])).toEqual([["'conducir'", 'right'], ["'realizar'", 'wrong']]);
  });
  it('usa original/corrección cuando coinciden', () => {
    expect(quoteParts('Cambia «teh» por «the».', 'teh', 'the').filter((x) => x.tone).map((x) => x.tone)).toEqual(['wrong', 'right']);
  });
});
