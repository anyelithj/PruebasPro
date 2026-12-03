import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { LevelExamFacade } from '@features/assessment/application/level-exam.facade';
import { AssessmentRepository } from '@features/assessment/domain/assessment.repository.port';
import { clock, currentSection, parseQuestions, secondsLeft, type Sitting } from '@features/assessment/domain/models/assessment';
// [Spec convocatoria de nivel · 2026-11-26 · RF-154/155/159]: funciones puras (preguntas, cronómetro, sección actual) + fachada (iniciar, audio máx. 2, errores de NestJS)

const sitting = (over: Partial<Sitting> = {}): Sitting => ({
  id: 's1', language: 'en', level: 'A1', status: 'in_progress', globalEad: null, certifiedLevel: null, weakest: null, certificateId: null, createdAt: '2026-11-26T00:00:00Z', recommendations: [],
  sections: (['reading', 'listening', 'writing', 'speaking'] as const).map((skill) => ({ skill, task: null, startedAt: null, submittedAt: null, deadline: null, plays: 0, score: null })),
  ...over,
});

describe('convocatoria de nivel · funciones puras', () => {
  it('parseQuestions: bloques con la correcta marcada con *; sin * se descarta', () => {
    expect(parseQuestions('Where?\n*Madrid\nParis\n\nTrue?\nYes\nNo\n\nAna is a teacher.\nTrue\n*False')).toEqual([
      { prompt: 'Where?', options: ['Madrid', 'Paris'], answer: 0 },
      { prompt: 'Ana is a teacher.', options: ['True', 'False'], answer: 1 },
    ]);
  });

  it('cronómetro: segundos restantes y formato mm:ss', () => {
    expect(secondsLeft('2026-11-26T10:20:00Z', new Date('2026-11-26T10:18:55Z').getTime())).toBe(65);
    expect(secondsLeft('2026-11-26T10:20:00Z', new Date('2026-11-26T10:25:00Z').getTime())).toBe(0);
    expect(secondsLeft(null)).toBeNull();
    expect(clock(65)).toBe('01:05');
  });

  it('currentSection: primera sin entregar; null cuando terminó', () => {
    const s = sitting();
    expect(currentSection(s)?.skill).toBe('reading');
    s.sections[0]!.submittedAt = 'x';
    expect(currentSection(s)?.skill).toBe('listening');
    expect(currentSection(sitting({ sections: s.sections.map((x) => ({ ...x, submittedAt: 'x' })) }))).toBeNull();
  });
});

describe('LevelExamFacade', () => {
  function setup(over: Partial<AssessmentRepository> = {}) {
    const repo = { startSitting: () => of(sitting()), sitting: () => of(sitting()), listeningAudio: () => of(new Blob(['x'])), ...over } as unknown as AssessmentRepository;
    TestBed.configureTestingModule({ providers: [LevelExamFacade, { provide: AssessmentRepository, useValue: repo }] });
    return TestBed.inject(LevelExamFacade);
  }

  it('start guarda la convocatoria; error de NestJS → mensaje', async () => {
    const ok = setup();
    expect(await ok.start('en', 'A1')).toBe(true);
    expect(ok.sitting()?.id).toBe('s1');
    TestBed.resetTestingModule();
    const ko = setup({ startSitting: () => throwError(() => ({ error: { message: 'Ya presentaste 3 convocatorias' } })) });
    expect(await ko.start('en', 'A1')).toBe(false);
    expect(ko.error()).toBe('Ya presentaste 3 convocatorias');
  });

  it('play cuenta una reproducción y devuelve un object URL', async () => {
    (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = () => 'blob:x';
    const f = setup();
    await f.start('en', 'A1');
    expect(await f.play()).toBe('blob:x');
    expect(f.sitting()?.sections.find((x) => x.skill === 'listening')?.plays).toBe(1);
  });
});
