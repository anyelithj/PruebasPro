// [Spec grammarShape · 2026-11-25]: «¿Cuántas tablas?» = N → 7N ejemplos agrupados (afirmativa · negativa · pregunta · 4 respuestas) del MISMO contexto
import { grammarShape } from './ai-draft.queries';

describe('grammarShape', () => {
  it('N tablas → 7N objetos con la misma situación y set 1…N', () => {
    const s = grammarShape(4);
    expect(s).toContain('28 objetos = 4 tablas');
    expect(s).toContain('"set" = 1…4');
    expect(s).toContain('"short_yes"');
    expect(s).toContain('"long_no"');
  });
  it('sin número → molde base de 2 tablas con ¿qué es?, cómo, cuándo y lectura', () => {
    const s = grammarShape();
    expect(s).toContain('(14 objetos = 2 tablas)');
    expect(s).toContain('"whatIsEs"');
    expect(s).toContain('"reading"');
  });
});
