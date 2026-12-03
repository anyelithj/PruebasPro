import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AssessmentFacade } from '@features/assessment/application/assessment.facade';
import { AssessmentRepository } from '@features/assessment/domain/assessment.repository.port';
import type { AssessmentTask, SkillScore } from '@features/assessment/domain/models/assessment';
// [Spec AssessmentFacade · 2026-11-22]: enviar redacción (resultado arriba de «Mis resultados»), error del servidor y validación docente | [Patrón]: Test Double del puerto

const task: AssessmentTask = { id: 't1', language: 'en', level: 'B1', skill: 'writing', title: 'Email', prompt: 'Write', minWords: 1, maxWords: 0, minSeconds: 15, maxSeconds: 180 };
const score = (id: string): SkillScore => ({ id, skill: 'writing', language: 'en', level: 'B1', response: 'Hi', rubric: [], percent: 70, ead: 140, band: 'B1', grade: 'C', status: 'provisional', source: 'ai', model: 'qwen', reviewNote: '', metrics: null, createdAt: '2026-11-22T00:00:00Z', task: null });

function setup(over: Partial<AssessmentRepository> = {}) {
  const repo = {
    scale: () => of({ max: 210, bands: [] }), tasks: () => of([task]), createTask: () => of(task), archiveTask: () => of({}),
    submitWriting: () => of(score('new')), submitSpeaking: () => of({ ...score('oral'), skill: 'speaking' }), mine: () => of([score('old')]), reviewQueue: () => of([score('q1'), score('q2')]),
    validate: () => of(score('q1')), ...over,
  } as AssessmentRepository;
  TestBed.configureTestingModule({ providers: [AssessmentFacade, { provide: AssessmentRepository, useValue: repo }] });
  return TestBed.inject(AssessmentFacade);
}

describe('AssessmentFacade', () => {
  it('submit: el resultado entra arriba; sin tarea abierta no envía', async () => {
    const f = setup();
    await f.mine.run(of([score('old')]));
    expect(await f.submit('Hi')).toBe(false);
    f.selected.set(task);
    expect(await f.submit('Hi')).toBe(true);
    expect(f.mine.data()?.map((s) => s.id)).toEqual(['new', 'old']);
  });

  it('submit con error del servidor → mensaje de NestJS', async () => {
    const f = setup({ submitWriting: () => throwError(() => ({ error: { message: 'El texto tiene 900 palabras' } })) });
    f.selected.set(task);
    expect(await f.submit('Hi')).toBe(false);
    expect(f.error()).toBe('El texto tiene 900 palabras');
  });

  // [Fase 3]: una grabación (Blob) va por submitSpeaking
  it('submit con Blob → expresión oral', async () => {
    const f = setup();
    f.selected.set({ ...task, skill: 'speaking' });
    expect(await f.submit(new Blob(['a'], { type: 'audio/webm' }))).toBe(true);
    expect(f.last()?.skill).toBe('speaking');
  });

  it('validate: sale de la cola', async () => {
    const f = setup();
    await f.loadQueue();
    expect(await f.validate('q1', { task: 4 }, 'ok')).toBe(true);
    expect(f.queue.data()?.map((s) => s.id)).toEqual(['q2']);
  });
});
