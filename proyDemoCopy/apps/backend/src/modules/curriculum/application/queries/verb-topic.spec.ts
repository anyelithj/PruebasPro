// [Spec VERB_TOPIC · 2026-11-27]: en temas de verbos los ejercicios no fuerzan preguntas de artículos (antes «le manger»)
import { exerciseProblem, repairExercise, VERB_TOPIC } from './ai-draft.queries';

describe('VERB_TOPIC', () => {
  it('reconoce temas de verbos y tiempos', () => {
    expect(VERB_TOPIC.test('El presente de los verbos en -er')).toBe(true);
    expect(VERB_TOPIC.test('Pretérito perfecto')).toBe(true);
  });
  it('no confunde temas de vocabulario', () => {
    expect(VERB_TOPIC.test('Vocabulario de la casa')).toBe(false);
    expect(VERB_TOPIC.test('La familia')).toBe(false);
  });
});

// [2026-11-27]: control de calidad de los ejercicios de la IA (casos reales reportados por el usuario)
describe('exerciseProblem', () => {
  it('acepta un ejercicio bien formado', () => {
    expect(exerciseProblem({ prompt: "C'est ___ livre.", type: 'multiple_choice', options: ['mon', 'ma', 'mes'], answerKey: ['mon'] })).toBeNull();
    expect(exerciseProblem({ prompt: 'Je ___ (porter) mon manteau.', type: 'fill_blank', answerKey: ['porte'] })).toBeNull();
  });
  it('rechaza marcas __palabra__, varios huecos y V/F con huecos', () => {
    expect(exerciseProblem({ prompt: '__porte__ un saco ___ (pour) la plage?', type: 'multiple_choice', options: ['le', 'une', 'des'], answerKey: ['le'] })).not.toBeNull();
    expect(exerciseProblem({ prompt: 'Je ___ (porter) mon manteau. Il est _____.', type: 'fill_blank', answerKey: ['porte'] })).not.toBeNull();
    expect(exerciseProblem({ prompt: 'Il ___ la plage.', type: 'true_false', options: ['True', 'False'], answerKey: ['True'] })).not.toBeNull();
  });
  it('rechaza opciones que son enunciados', () => {
    expect(exerciseProblem({ prompt: 'Choisis ___.', type: 'multiple_choice', options: ['porte un sac pour la plage', 'b', 'c'], answerKey: ['b'] })).not.toBeNull();
  });
});

// [2026-11-27 · «La IA creó 2 de 10»]: lo arreglable se repara en vez de descartarse
describe('repairExercise · reparaciones', () => {
  it('quita la respuesta entre paréntesis y las marcas __palabra__', () => {
    const d: Record<string, unknown> = { prompt: 'Der __Hund__ ist ___ (schwarze).', answerKey: ['schwarz'] };
    repairExercise(d, 'fill_blank');
    expect(d.prompt).toBe('Der Hund ist ___.');
    expect(exerciseProblem(d)).toBeNull();
  });
  it('conserva el infinitivo de pista', () => {
    const d: Record<string, unknown> = { prompt: 'Nous ___ (manger) à midi.', answerKey: ['mangeons'] };
    repairExercise(d, 'fill_blank');
    expect(d.prompt).toBe('Nous ___ (manger) à midi.');
  });
  it('verdadero/falso con hueco y palabra → afirmación verdadera', () => {
    const d: Record<string, unknown> = { prompt: "C'est ___ livre.", answerKey: ['mon'] };
    repairExercise(d, 'true_false');
    expect(d).toMatchObject({ prompt: "C'est mon livre.", answerKey: ['True'] });
    expect(exerciseProblem(d)).toBeNull();
  });
  it('respuesta abierta con hueco → completar la frase', () => {
    const d: Record<string, unknown> = { prompt: "C'est ___ livre.", answerKey: ['mon'] };
    repairExercise(d, 'open_answer');
    expect(d).toMatchObject({ prompt: "C'est … livre.", answerKey: ["C'est mon livre."] });
    expect(exerciseProblem(d)).toBeNull();
  });
});

// [2026-11-27 · «La IA creó 3 de 10» en Pronunciación]: palabra clave repetida → otra de sus palabras con el sonido
import { altKeyword } from './ai-draft.queries';
describe('altKeyword', () => {
  it('toma la primera palabra libre como clave y guarda la antigua en la lista', () => {
    const c = { text: 'Schule', ipa: { value: '/ˈʃuːlə/' }, words: [{ text: 'Schule' }, { text: 'Tisch', ipa: '/tɪʃ/' }] };
    const next = altKeyword(c, (x) => x.text !== 'Schule')!;
    expect(next).toMatchObject({ text: 'Tisch', ipa: { value: '/tɪʃ/' } });
    expect((next.words as Array<{ text: string }>).map((w) => w.text)).toEqual(['Schule']);
  });
  it('sin palabras libres → null', () => {
    expect(altKeyword({ text: 'a', words: [] }, () => true)).toBeNull();
  });
});

// [Spec ficha completa del fonema · 2026-11-28]: los bloques de /resources/fonema (definición, boca, alerta L1, grafías, pares, excepciones, IPA de frases) se guardan
import { CurriculumItemKind } from '../../domain/value-objects/curriculum-item-kind.vo';
import { validateCurriculumContent } from '../../domain/content/curriculum-content.schema';

describe('Pronunciación · ficha completa en la BD', () => {
  it('acepta y conserva los bloques nuevos', () => {
    const r = validateCurriculumContent(CurriculumItemKind.PRONUNCIATION, {
      text: 'pão',
      ipa: { value: '/pɐ̃w̃/', variant: 'pt-BR', source: 'Priberam' },
      phoneme: 'ɐ̃w̃',
      mouthEs: 'Diptongo nasal: el aire sale también por la nariz.',
      articulationParts: { mouth: 'Medio abierta', airflow: 'Por la boca y la nariz' },
      mistakesEs: ['Decir «pao» sin nasalizar.'],
      spellings: [{ grapheme: 'ão', example: 'pão', ipa: 'pɐ̃w̃' }],
      pairs: [{ a: 'pão', aIpa: 'pɐ̃w̃', b: 'pau', bIpa: 'paw' }],
      exceptions: [{ text: 'falam', ipa: 'ˈfalɐ̃w̃', sound: 'ɐ̃w̃' }],
      examples: [{ text: 'O pão está quente.', ipa: 'u pɐ̃w̃ isˈta ˈkẽtʃi', translationEs: 'El pan está caliente.' }],
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.content.spellings).toHaveLength(1);
      expect((r.content.examples as Array<{ ipa?: string }>)[0]!.ipa).toBe('u pɐ̃w̃ isˈta ˈkẽtʃi');
    }
  });
  it('el contenido antiguo (sin los bloques) sigue siendo válido', () => {
    expect(validateCurriculumContent(CurriculumItemKind.PRONUNCIATION, { text: 'hot', ipa: { value: '/hɒt/', variant: 'en-GB', source: 'Cambridge' } }).ok).toBe(true);
  });
});

// [Spec sameSituation · 2026-11-28]: la negativa y la pregunta deben ser la MISMA oración de la afirmativa transformada
import { sameSituation } from './ai-draft.queries';

describe('sameSituation', () => {
  it('acepta la misma oración en negativa y pregunta', () => {
    expect(sameSituation([
      { mode: 'affirmative', text: 'You shall come to the party tonight.' },
      { mode: 'negative', text: 'You shall not come to the party tonight.' },
      { mode: 'interrogative', text: 'Shall you come to the party tonight?' },
    ])).toBe(true);
  });
  it('rechaza oraciones distintas', () => {
    expect(sameSituation([
      { mode: 'affirmative', text: 'You shall come to the party tonight.' },
      { mode: 'negative', text: 'She does not like green apples.' },
      { mode: 'interrogative', text: 'Shall you come to the party tonight?' },
    ])).toBe(false);
  });
});
