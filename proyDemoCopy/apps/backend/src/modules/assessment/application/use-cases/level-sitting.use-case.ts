import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { GetAudioUseCase } from '../../../audio/application/use-cases/get-audio.use-case';
import type { Language } from '../../../../shared/domain/language.vo';
import type { Cefr } from '../../domain/ead-scale';
import { AssessmentTask, LevelSitting, SkillScore, type Skill } from '../../domain/entities/assessment.entity';
import { LEVEL_CERTIFIED_EVENT, type LevelCertifiedEvent } from '../../domain/events/level-certified.event';
import { canStart, deadlineOf, gradeClosed, isLate, MAX_LISTENING_PLAYS, RECOMMENDATIONS, SECTIONS, sittingOutcome, type SectionState } from '../../domain/level-sitting';
import { ScaleService, type Actor } from './assessment.use-cases';
// [LevelSittingUseCase · 2026-11-26 · RF-154/155/159/161]: convocatoria ÚNICA del examen de nivel con las cuatro destrezas
//   start (máx. 3 cada 30 días · una consigna publicada por destreza) → abrir sección (el SERVIDOR fija el inicio del cronómetro) → entregar:
//   Reading/Listening por clave (nota validada al instante) · Writing/Speaking con los casos de uso existentes (provisional hasta que el docente valida)
//   → al tener las 4: nivel = destreza más baja; si todas ≥ inicio del nivel se emite el certificado (evento) con el desglose; si no, recomendaciones de la más débil
// [Patrón]: Use Case + State Machine (in_progress → pending_review → certified | not_certified) + Domain Event | [Principio]: SRP + DIP + «una provisional nunca certifica»
// [Seguridad]: todo filtra por el userId del JWT · la clave de las preguntas y el texto del audio NUNCA salen hacia el alumno | [Paradigma]: POO + async/await

const SKILL_ES: Readonly<Record<Skill, string>> = { reading: 'Reading & Use of English', listening: 'Listening', writing: 'Writing', speaking: 'Speaking' };
const isStaff = (a: Actor) => a.role === 'TEACHER' || a.role === 'ADMIN';

// [publicTask]: lo que el alumno ve de la consigna (sin `answer` ni el texto del audio) | Función pura
export function publicTask(t: AssessmentTask) {
  return {
    id: t.id,
    skill: t.skill,
    title: t.title,
    prompt: t.prompt,
    passage: t.skill === 'reading' ? t.passage : '', // Listening: el texto solo lo «dice» el motor de voz
    questions: (t.questions ?? []).map((q) => ({ prompt: q.prompt, options: q.options })),
    timeMinutes: t.timeMinutes,
    minWords: t.minWords,
    maxWords: t.maxWords,
    minSeconds: t.minSeconds,
    maxSeconds: t.maxSeconds,
  };
}

@Injectable()
export class LevelSittingUseCase {
  constructor(
    @InjectRepository(LevelSitting) private readonly sittings: Repository<LevelSitting>,
    @InjectRepository(AssessmentTask) private readonly tasks: Repository<AssessmentTask>,
    @InjectRepository(SkillScore) private readonly scores: Repository<SkillScore>,
    private readonly scale: ScaleService,
    private readonly audio: GetAudioUseCase, // [RF-55]: audio TTS cacheado
    private readonly events: EventEmitter2,
  ) {}

  // [latestTasks]: la consigna más reciente (no archivada) de cada destreza · Reading/Listening exigen texto y preguntas
  private async latestTasks(language: string, level: string): Promise<{ tasks: Partial<Record<Skill, AssessmentTask>>; missing: Skill[] }> {
    const rows = await this.tasks.find({ where: { language, level, archivedAt: IsNull() }, order: { createdAt: 'DESC' } });
    const tasks: Partial<Record<Skill, AssessmentTask>> = {};
    for (const t of rows) {
      const closed = t.skill === 'reading' || t.skill === 'listening';
      if (!tasks[t.skill] && (!closed || (t.passage.trim() && t.questions?.length))) tasks[t.skill] = t;
    }
    return { tasks, missing: SECTIONS.filter((s) => !tasks[s]) };
  }

  // [availability]: ¿se puede presentar? (consignas de las 4 destrezas + convocatorias restantes) → la UI lo explica antes de empezar
  async availability(actor: Actor, language: string, level: string) {
    const [{ missing }, prev, open] = await Promise.all([
      this.latestTasks(language, level),
      this.sittings.find({ where: { userId: actor.id, language, level }, select: { id: true, createdAt: true } }),
      this.sittings.findOne({ where: { userId: actor.id, language, level, status: 'in_progress' }, order: { createdAt: 'DESC' } }),
    ]);
    const gate = canStart(prev.map((p) => p.createdAt));
    return { missing, canStart: gate.ok, nextAt: gate.next, openSittingId: open?.id ?? null };
  }

  // [start]: reanuda la convocatoria abierta o crea una nueva (regla de 3 en 30 días) | `ConflictException` (NestJS) → 409 con el motivo
  async start(actor: Actor, language: string, level: string) {
    const open = await this.sittings.findOne({ where: { userId: actor.id, language, level, status: 'in_progress' }, order: { createdAt: 'DESC' } });
    if (open) return this.view(open);
    const prev = await this.sittings.find({ where: { userId: actor.id, language, level }, select: { id: true, createdAt: true } });
    const gate = canStart(prev.map((p) => p.createdAt));
    if (!gate.ok) throw new ConflictException(`Ya presentaste 3 convocatorias de ${level} en los últimos 30 días. Podrás volver a presentarte el ${gate.next!.toISOString().slice(0, 10)}.`);
    const { tasks, missing } = await this.latestTasks(language, level);
    if (missing.length) throw new NotFoundException(`Aún no hay consignas de ${missing.map((s) => SKILL_ES[s]).join(', ')} para ${level}. Un docente las crea en Gestión → Exámenes → Consignas del examen de nivel.`);
    const sections = Object.fromEntries(SECTIONS.map((s) => [s, { taskId: tasks[s]!.id } satisfies SectionState])) as Record<Skill, SectionState>;
    return this.view(await this.sittings.save(this.sittings.create({ userId: actor.id, language, level, status: 'in_progress', sections })));
  }

  // [own]: la convocatoria del alumno (o cualquiera para docente/admin) | 404 si no es suya (no revela que existe)
  private async own(actor: Actor, id: string): Promise<LevelSitting> {
    const s = await this.sittings.findOneBy({ id });
    if (!s || (s.userId !== actor.id && !isStaff(actor))) throw new NotFoundException('Convocatoria no encontrada');
    return s;
  }

  async get(actor: Actor, id: string) {
    return this.view(await this.own(actor, id));
  }

  async mine(actor: Actor) {
    const rows = await this.sittings.find({ where: { userId: actor.id }, order: { createdAt: 'DESC' }, take: 30 });
    return Promise.all(rows.map((s) => this.view(s)));
  }

  // [openSection · RF-154]: abre la sección en orden (las anteriores entregadas) y fija su inicio en el SERVIDOR → el cronómetro no se reinicia recargando
  async openSection(actor: Actor, id: string, skill: Skill) {
    const s = await this.own(actor, id);
    if (s.userId !== actor.id) throw new ForbiddenException('Solo el alumno presenta su convocatoria');
    if (s.status !== 'in_progress') throw new ConflictException('La convocatoria ya terminó');
    const before = SECTIONS.slice(0, SECTIONS.indexOf(skill));
    if (before.some((b) => !s.sections[b]?.submittedAt)) throw new ConflictException('Termina primero las secciones anteriores');
    const sec = s.sections[skill]!;
    if (!sec.startedAt) {
      s.sections = { ...s.sections, [skill]: { ...sec, startedAt: new Date().toISOString() } }; // Objeto nuevo → TypeORM detecta el cambio del jsonb
      await this.sittings.save(s);
    }
    return this.view(s);
  }

  // [assertOpen]: la sección está abierta y en plazo (Writing/Speaking lo comprueban ANTES de llamar a la IA)
  async assertOpen(actor: Actor, id: string, skill: Skill): Promise<{ sitting: LevelSitting; task: AssessmentTask }> {
    const s = await this.own(actor, id);
    if (s.userId !== actor.id || s.status !== 'in_progress') throw new ConflictException('La convocatoria no está abierta');
    const sec = s.sections[skill];
    if (!sec?.startedAt) throw new ConflictException('Abre la sección antes de responder');
    if (sec.submittedAt) throw new ConflictException('Esta sección ya se entregó');
    const task = await this.tasks.findOneBy({ id: sec.taskId });
    if (!task) throw new NotFoundException('Consigna no encontrada');
    if (isLate(sec, task.timeMinutes)) throw new ConflictException('Se acabó el tiempo de esta sección');
    return { sitting: s, task };
  }

  // [submitClosed · Reading/Listening]: corrección por CLAVE (sin LLM) → nota validada al instante | fuera de plazo (pasado el margen) = sin respuestas
  async submitClosed(actor: Actor, id: string, skill: 'reading' | 'listening', answers: (number | null)[]) {
    const s = await this.own(actor, id);
    const sec = s.sections[skill];
    if (s.userId !== actor.id || s.status !== 'in_progress' || !sec?.startedAt) throw new ConflictException('Abre la sección antes de responder');
    if (sec.submittedAt) throw new ConflictException('Esta sección ya se entregó');
    const task = await this.tasks.findOneBy({ id: sec.taskId });
    if (!task) throw new NotFoundException('Consigna no encontrada');
    const given = isLate(sec, task.timeMinutes) ? [] : answers;
    const percent = gradeClosed(task.questions, given);
    const score = await this.scores.save(
      this.scores.create({ userId: actor.id, taskId: task.id, skill, language: s.language, level: s.level, response: JSON.stringify(given), rubric: [], percent, ...(await this.scale.result(percent, s.level)), status: 'validated', source: 'rule', model: '' }),
    );
    return this.attachScore(s, skill, score.id);
  }

  // [attach · Writing/Speaking]: enlaza la nota provisional que creó el caso de uso de la destreza
  async attach(actor: Actor, id: string, skill: 'writing' | 'speaking', scoreId: string) {
    const s = await this.own(actor, id);
    return this.attachScore(s, skill, scoreId);
  }

  private async attachScore(s: LevelSitting, skill: Skill, scoreId: string) {
    s.sections = { ...s.sections, [skill]: { ...s.sections[skill]!, scoreId, submittedAt: new Date().toISOString() } };
    await this.sittings.save(s);
    return this.view(await this.evaluate(s));
  }

  // [listeningAudio · RF-155]: cada petición = UNA reproducción (máx. 2) · el texto se convierte en audio en el servidor (el alumno nunca lo ve)
  async listeningAudio(actor: Actor, id: string, token: string) {
    const { sitting, task } = await this.assertOpen(actor, id, 'listening');
    const sec = sitting.sections.listening!;
    const plays = sec.plays ?? 0;
    if (plays >= MAX_LISTENING_PLAYS) throw new ConflictException(`El audio ya se escuchó ${MAX_LISTENING_PLAYS} veces`);
    const handle = await this.audio.execute({ text: task.passage, language: sitting.language as Language }, token);
    sitting.sections = { ...sitting.sections, listening: { ...sec, plays: plays + 1 } };
    await this.sittings.save(sitting);
    return { handle, plays: plays + 1 };
  }

  // [onValidated]: el docente validó una nota → se recalcula la convocatoria que la contiene | `->>` (PostgreSQL jsonb) · `$1` parametrizado
  async onValidated(scoreId: string): Promise<void> {
    const rows: { id: string }[] = await this.sittings.query(
      `SELECT id FROM level_sittings WHERE status IN ('in_progress', 'pending_review') AND (sections->'writing'->>'scoreId' = $1 OR sections->'speaking'->>'scoreId' = $1)`,
      [scoreId],
    );
    for (const r of rows) {
      const s = await this.sittings.findOneBy({ id: r.id });
      if (s) await this.evaluate(s);
    }
  }

  // [evaluate · RF-159]: con las 4 notas → estado, nivel (la más baja), EAD global y destreza más débil · certificada → evento para Certificates
  private async evaluate(s: LevelSitting): Promise<LevelSitting> {
    const ids = SECTIONS.map((k) => s.sections[k]?.scoreId).filter((x): x is string => !!x);
    const rows = ids.length ? await this.scores.findBy({ id: In(ids) }) : [];
    const anchors = await this.scale.anchorsMap();
    const out = sittingOutcome(rows.map((r) => ({ skill: r.skill, ead: r.ead, status: r.status })), s.level as Cefr, anchors);
    Object.assign(s, { status: out.status, globalEad: out.globalEad, certifiedLevel: out.certified, weakest: out.weakest });
    const saved = await this.sittings.save(s);
    if (out.status === 'certified' && !s.certificateId) {
      const event: LevelCertifiedEvent = {
        userId: s.userId,
        sittingId: s.id,
        language: s.language,
        level: s.level,
        globalEad: out.globalEad ?? 0,
        skills: SECTIONS.map((k) => rows.find((r) => r.skill === k)!).map((r) => ({ skill: r.skill, ead: r.ead ?? 0, percent: r.percent, band: r.band, grade: r.grade })),
      };
      await this.events.emitAsync(LEVEL_CERTIFIED_EVENT, event); // `emitAsync` (EventEmitter2): espera a que Certificates emita el PDF
      return (await this.sittings.findOneBy({ id: s.id })) ?? saved;
    }
    return saved;
  }

  // [view]: convocatoria + consignas públicas + nota de cada destreza + recomendaciones (RF-161)
  private async view(s: LevelSitting) {
    const taskIds = SECTIONS.map((k) => s.sections[k]?.taskId).filter((x): x is string => !!x);
    const scoreIds = SECTIONS.map((k) => s.sections[k]?.scoreId).filter((x): x is string => !!x);
    const [tasks, scores] = await Promise.all([
      taskIds.length ? this.tasks.findBy({ id: In(taskIds) }) : Promise.resolve([]),
      scoreIds.length ? this.scores.findBy({ id: In(scoreIds) }) : Promise.resolve([]),
    ]);
    return {
      id: s.id,
      language: s.language,
      level: s.level,
      status: s.status,
      globalEad: s.globalEad,
      certifiedLevel: s.certifiedLevel,
      weakest: s.weakest,
      certificateId: s.certificateId,
      createdAt: s.createdAt,
      recommendations: s.weakest && s.status !== 'certified' ? RECOMMENDATIONS[s.weakest] : s.weakest ? RECOMMENDATIONS[s.weakest].slice(0, 1) : [],
      sections: SECTIONS.map((skill) => {
        const sec = s.sections[skill];
        const task = tasks.find((t) => t.id === sec?.taskId);
        const score = scores.find((r) => r.id === sec?.scoreId);
        return {
          skill,
          task: task ? publicTask(task) : null,
          startedAt: sec?.startedAt ?? null,
          submittedAt: sec?.submittedAt ?? null,
          deadline: sec && task ? (deadlineOf(sec, task.timeMinutes)?.toISOString() ?? null) : null,
          plays: sec?.plays ?? 0,
          score: score ? { id: score.id, percent: score.percent, ead: score.ead, band: score.band, grade: score.grade, status: score.status } : null,
        };
      }),
    };
  }
}

// [assertAnswers]: frontera de confianza de las respuestas cerradas (índices enteros o null) | Función pura
export function assertAnswers(a: unknown): (number | null)[] {
  if (!Array.isArray(a) || a.length > 200 || a.some((x) => x !== null && (!Number.isInteger(x) || x < 0 || x > 20))) throw new BadRequestException('Respuestas no válidas');
  return a as (number | null)[];
}
