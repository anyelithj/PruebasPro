import { bandOf, certifiedLevel, gradeOf, toEad, type Anchors } from '../../../../src/modules/assessment/domain/ead-scale';
import { ScoresUseCase, SubmitWritingUseCase } from '../../../../src/modules/assessment/application/use-cases/assessment.use-cases';
// [Spec Evaluación por destrezas · 2026-11-22 · Fases 1–2]: escala EAD (pura) + enviar redacción (IA provisional) + validación docente | Jest + Test Doubles

const A: Anchors = { A1: 100, A2: 120, B1: 140, B2: 160, C1: 180, C2: 200 };

describe('Escala EAD', () => {
  it('tramos: 0 % → inicio−20 · 70 % → inicio · 90 % → banda siguiente · 100 % → +10 (tope 210)', () => {
    expect(toEad(0, 'B1', A)).toBe(120);
    expect(toEad(70, 'B1', A)).toBe(140);
    expect(toEad(90, 'B1', A)).toBe(160);
    expect(toEad(100, 'C2', A)).toBe(210);
    expect(toEad(92.5, 'C1', A)).toBe(203); // Ejemplo del diseño
  });

  it('banda, calificación y nivel certificado = la destreza más baja', () => {
    expect(bandOf(95, A)).toBe('Pre-A1');
    expect(bandOf(185, A)).toBe('C1');
    expect(gradeOf(203, 'C1', A)).toBe('A'); // «C2 Ready»
    expect(gradeOf(191, 'C1', A)).toBe('B');
    expect(gradeOf(184, 'C1', A)).toBe('C');
    expect(gradeOf(170, 'C1', A)).toBeNull();
    expect(certifiedLevel([203, 191, 188, 176], A)).toBe('B2');
    expect(certifiedLevel([203, null], A)).toBeNull();
  });
});

// [Dobles]: repositorios en memoria y escala con las anclas fijas
const scale = { result: async (p: number | null, level: string) => (p === null ? { ead: null, band: null, grade: null } : { ead: toEad(p, level as 'B1', A), band: 'x', grade: 'x' }) };
const repo = <T extends object>(rows: T[] = []) => ({
  rows,
  findOneBy: async (w: Partial<T>) => rows.find((r) => Object.entries(w).every(([k, v]) => typeof v === 'object' || (r as Record<string, unknown>)[k] === v)) ?? null,
  find: async () => rows,
  findBy: async () => rows,
  create: (x: T) => x,
  save: async (x: T) => x,
});

describe('SubmitWritingUseCase', () => {
  const task = { id: 't1', skill: 'writing', level: 'B1', language: 'en', prompt: 'Write an email', minWords: 5, maxWords: 10, archivedAt: null };
  const criteria = [{ criterion: 'task', nameEs: 'Tarea', descriptorEs: 'd', position: 0 }, { criterion: 'accuracy', nameEs: 'Corrección', descriptorEs: 'd', position: 1 }];

  it('guarda la propuesta IA como PROVISIONAL con su EAD; texto demasiado largo → 400', async () => {
    const rubric = { score: async () => ({ criteria: [{ key: 'task', score: 4, evidence: 'Hi', commentEs: '' }, { key: 'accuracy', score: 3, evidence: 'Hi', commentEs: '' }], percent: 70, words: 6, model: 'qwen' }) };
    const uc = new SubmitWritingUseCase(repo([task]) as never, repo(criteria) as never, repo() as never, scale as never, rubric as never);
    const s = await uc.execute({ id: 'u1', role: 'USER' }, 't1', 'Hi Ana how are you', 'tok');
    expect(s).toMatchObject({ status: 'provisional', source: 'ai', percent: 70, ead: 140, userId: 'u1' });
    expect(s.rubric[1]).toMatchObject({ key: 'accuracy', nameEs: 'Corrección' });
    await expect(uc.execute({ id: 'u1', role: 'USER' }, 't1', 'one two three four five six seven eight nine ten eleven', 'tok')).rejects.toThrow('máximo es 10');
  });
});

describe('ScoresUseCase.validate', () => {
  const score = () => ({ id: 's1', level: 'B1', model: 'qwen', source: 'ai', rubric: [{ key: 'task', score: 4 }, { key: 'accuracy', score: null }] });

  it('exige nota en todos los criterios, motivo si cambia, y valida con la nueva EAD', async () => {
    const uc = new ScoresUseCase(repo([score()]) as never, repo() as never, scale as never);
    await expect(uc.validate({ id: 'd', role: 'TEACHER' }, 's1', {})).rejects.toThrow('todos los criterios');
    await expect(uc.validate({ id: 'd', role: 'TEACHER' }, 's1', { scores: { accuracy: 9 } })).rejects.toThrow('entero 0–5');
    // [2026-11-22 · Fase 3]: cambiar una nota que YA tenía valor exige motivo; rellenar una vacía (pronunciación, IA caída) no
    await expect(uc.validate({ id: 'd', role: 'TEACHER' }, 's1', { scores: { task: 2, accuracy: 3 } })).rejects.toThrow('motivo');
    const v = await uc.validate({ id: 'd', role: 'TEACHER' }, 's1', { scores: { accuracy: 3 } });
    expect(v).toMatchObject({ status: 'validated', source: 'teacher', percent: 70, ead: 140, reviewedBy: 'd' });
  });
});

// [Fase 3 · Speaking]: la grabación se puntúa con la banda de fluidez del nivel y los criterios «solo docente» viajan aparte
import { SubmitSpeakingUseCase } from '../../../../src/modules/assessment/application/use-cases/assessment.use-cases';
describe('SubmitSpeakingUseCase', () => {
  it('envía banda y criterios del docente; guarda transcripción y métricas como PROVISIONAL', async () => {
    const task = { id: 't2', skill: 'speaking', level: 'B1', language: 'en', prompt: 'Describe your city', minSeconds: 15, maxSeconds: 120, archivedAt: null };
    const criteria = [
      { criterion: 'fluency', nameEs: 'Fluidez', descriptorEs: 'd', position: 0, teacherOnly: false },
      { criterion: 'pronunciation', nameEs: 'Pronunciación', descriptorEs: 'd', position: 1, teacherOnly: true },
    ];
    const sent: unknown[] = [];
    const port = {
      score: async (input: unknown) => (sent.push(input), {
        transcript: 'my city is lovely', duration: 20, metrics: { words_per_minute: 95, pauses: 2 },
        criteria: [{ key: 'fluency', score: 4, evidence: '95 palabras/min', commentEs: '' }, { key: 'pronunciation', score: null, evidence: '', commentEs: '' }],
        percent: 80, words: 4, model: 'qwen',
      }),
    };
    const uc = new SubmitSpeakingUseCase(repo([task]) as never, repo(criteria) as never, { findOneBy: async () => ({ level: 'B1', targetWpm: 100, maxPausesPerMin: 8 }) } as never, repo() as never, scale as never, port as never);
    const s = await uc.execute({ id: 'u1', role: 'USER' }, 't2', { buffer: Buffer.from('a'), mime: 'audio/webm' }, 'tok');
    expect(sent[0]).toMatchObject({ teacherOnly: ['pronunciation'], targetWpm: 100, maxPausesPerMin: 8, minSeconds: 15, maxSeconds: 120 });
    expect(s).toMatchObject({ skill: 'speaking', status: 'provisional', response: 'my city is lovely', metrics: { words_per_minute: 95, pauses: 2 } });
  });
});

// [Cableado]: importar el módulo obliga a ts-jest a comprobar los tipos del controlador, el adaptador y el DI (sin `tsc` completo)
import { AssessmentModule } from '../../../../src/modules/assessment/assessment.module';
import { WritingRubricClient } from '../../../../src/modules/assessment/infrastructure/ai/writing-rubric-client.adapter';
describe('WritingRubricClient', () => {
  it('IA caída → criterios sin nota y modelo «unavailable» (no rompe el envío)', async () => {
    expect(AssessmentModule).toBeDefined();
    const http = { post: () => { throw new Error('ECONNREFUSED'); } };
    const r = await new WritingRubricClient(http as never).score({ text: 'a b c', task: 't', language: 'en', level: 'A1', minWords: 0, criteria: [{ key: 'task', nameEs: 'T', descriptorEs: 'd' }] }, 'tok');
    expect(r).toEqual({ criteria: [{ key: 'task', score: null, evidence: '', commentEs: '' }], percent: null, words: 3, model: 'unavailable' });
  });
});
