import { eadPercent, gradeLabel, lengthIssue, scaleLegend, wordCount } from '@features/assessment/domain/models/assessment';
// [Spec reglas de la redacción · 2026-11-22]: contador de palabras, rango de la tarea y barra EAD | Funcional (sin TestBed)

describe('assessment · reglas puras', () => {
  it('wordCount ignora espacios repetidos', () => expect(wordCount('  Hola   mundo \n bonito ')).toBe(3));
  it('lengthIssue: corto, largo o válido (0 = sin máximo)', () => {
    expect(lengthIssue('uno dos', { minWords: 3, maxWords: 5 })).toBe('short');
    expect(lengthIssue('a b c d e f', { minWords: 3, maxWords: 5 })).toBe('long');
    expect(lengthIssue('a b c d e f', { minWords: 3, maxWords: 0 })).toBeNull();
    expect(lengthIssue('', { minWords: 0, maxWords: 0 })).toBe('short'); // Vacío nunca se envía
  });
  it('eadPercent: EAD → ancho de la barra', () => {
    expect(eadPercent(210)).toBe(100);
    expect(eadPercent(null)).toBe(0);
  });
});

// [2026-11-26 · diseño 33.3 «The 4 Papers»]: grado legible y leyenda de la escala con las anclas de la BD
describe('gradeLabel / scaleLegend', () => {
  it('A en un examen C1 → «C2 Ready»; B → «C1 High»; C → «C1 Pass»; sin grado → null', () => {
    expect(gradeLabel('A', 'C1')).toBe('C2 Ready');
    expect(gradeLabel('B', 'C1')).toBe('C1 High');
    expect(gradeLabel('C', 'C1')).toBe('C1 Pass');
    expect(gradeLabel(null, 'C1')).toBeNull();
  });
  it('leyenda «C1: 180–199» y «C2: 200+»', () => {
    const scale = { max: 210, bands: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level, i) => ({ level, start: 100 + 20 * i })) };
    expect(scaleLegend(scale, 'C1')).toEqual({ target: 'C1: 180–199', next: 'C2: 200+' });
    expect(scaleLegend(scale, 'C2')).toEqual({ target: 'C2: 200–210', next: null });
  });
});
