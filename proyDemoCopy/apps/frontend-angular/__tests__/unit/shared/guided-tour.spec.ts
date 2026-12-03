import { hasTargets, stepsFromAnswer } from '@shared/utils/guided-tour';
// [2026-11-25]: respuesta de la FAQ/manual (BD) → pasos de driver.js | Jest (jsdom: sin layout → ningún elemento «visible», se prueban los textos)

describe('stepsFromAnswer', () => {
  it('una viñeta = un paso, numerados con la etiqueta', () => {
    const steps = stepsFromAnswer('Para cambiar la contraseña:\n1. Abre «Perfil» en /profile/edit.\n2. Ve a Seguridad.\n3. Guarda los cambios.', { step: 'Paso {n}' });
    expect(steps.map((s) => s.title)).toEqual(['Paso 1', 'Paso 2', 'Paso 3']);
    expect(steps[0].text).toBe('Abre «Perfil» en /profile/edit.');
  });
  it('sin viñetas → una frase por paso; sin elementos en pantalla no hay destinos', () => {
    const steps = stepsFromAnswer('Entra en Pagos. Elige el curso. Paga con Mercado Pago.', { step: 'Paso {n}' }, document.createElement('div'));
    expect(steps).toHaveLength(3);
    expect(hasTargets(steps)).toBe(false);
  });
});
