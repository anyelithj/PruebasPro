import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter'; // [2026-11-26]: aviso «nota validada» (Notifications escucha el evento)
import { SCORE_VALIDATED_EVENT, type ScoreValidatedEvent } from '../../domain/events/score-validated.event';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { bandOf, CEFR, gradeOf, toEad, type Anchors, type Cefr } from '../../domain/ead-scale';
import {
  AssessmentTask,
  FluencyBand,
  RubricDescriptor,
  ScaleAnchor,
  SkillScore,
  type CriterionResult,
  type Skill,
} from '../../domain/entities/assessment.entity';
import { WRITING_RUBRIC, type WritingRubricPort } from '../../domain/writing-rubric.port';
import { SPEAKING_RUBRIC, type SpeakingRubricPort } from '../../domain/speaking-rubric.port';
// [Casos de uso Assessment · 2026-11-22 · Fases 1–2 del diseño]: escala EAD, tareas, enviar una redacción (rúbrica IA provisional), mis resultados y revisión docente
// [Patrón]: Use Case (CQRS ligero: consultas y comandos separados por método) + Port (WritingRubricPort) | [Principio]: SRP + DIP + «la IA propone, el docente valida»
// [Seguridad]: todo lo «mío» filtra por el userId del JWT · revisar = TEACHER/ADMIN (@Roles en el controlador) | [Paradigma]: POO + async/await

export interface Actor {
  id: string;
  role: string;
}
const isStaff = (a: Actor) => a.role === 'TEACHER' || a.role === 'ADMIN';

// [ScaleService]: anclas de la BD → mapa nivel → inicio (lo usan los demás casos de uso) | [Principio]: SSOT
@Injectable()
export class ScaleService {
  constructor(@InjectRepository(ScaleAnchor) private readonly anchors: Repository<ScaleAnchor>) {}

  async anchorsMap(): Promise<Anchors> {
    const rows = await this.anchors.find();
    const map = Object.fromEntries(rows.map((r) => [r.level, r.start])) as Partial<Record<Cefr, number>>;
    if (CEFR.some((l) => map[l] === undefined)) throw new NotFoundException('Faltan anclas de la escala (ejecuta las migraciones)');
    return map as Anchors;
  }

  // [GET /assessment/scale]: bandas para pintar la escala en la UI
  async scale() {
    const a = await this.anchorsMap();
    return { max: 210, bands: CEFR.map((level) => ({ level, start: a[level] })) };
  }

  // [result]: % → EAD, banda y calificación (o todo null si no hay %)
  async result(percent: number | null, level: string) {
    if (percent === null) return { ead: null, band: null, grade: null };
    const a = await this.anchorsMap();
    const ead = toEad(percent, level as Cefr, a);
    return { ead, band: bandOf(ead, a), grade: gradeOf(ead, level as Cefr, a) };
  }
}

@Injectable()
export class AssessmentTasksUseCase {
  constructor(@InjectRepository(AssessmentTask) private readonly tasks: Repository<AssessmentTask>) {}

  list(f: { language?: string; level?: string; skill?: Skill }) {
    return this.tasks.find({
      where: { archivedAt: IsNull(), ...(f.language ? { language: f.language } : {}), ...(f.level ? { level: f.level } : {}), ...(f.skill ? { skill: f.skill } : {}) },
      order: { level: 'ASC', createdAt: 'DESC' },
      take: 200,
    });
  }

  create(actor: Actor, input: Pick<AssessmentTask, 'language' | 'level' | 'skill' | 'title' | 'prompt' | 'minWords' | 'maxWords'> & Partial<Pick<AssessmentTask, 'minSeconds' | 'maxSeconds' | 'passage' | 'questions' | 'timeMinutes'>>) {
    // [2026-11-26 · RF-154/155]: Reading/Listening = texto + preguntas cerradas con clave válida (sin ellas no hay corrección por regla)
    if (input.skill === 'reading' || input.skill === 'listening') {
      if (!input.passage?.trim()) throw new BadRequestException(input.skill === 'reading' ? 'Escribe el texto de lectura' : 'Escribe el texto que se escuchará');
      if (!input.questions?.length) throw new BadRequestException('Añade al menos una pregunta');
      if (input.questions.some((q) => q.answer >= q.options.length)) throw new BadRequestException('La respuesta correcta debe ser una de las opciones');
    }
    if (input.minSeconds && input.maxSeconds && input.maxSeconds < input.minSeconds) throw new BadRequestException('La duración máxima es menor que la mínima');
    if (input.maxWords && input.maxWords < input.minWords) throw new BadRequestException('El máximo de palabras es menor que el mínimo');
    return this.tasks.save(this.tasks.create({ ...input, createdBy: actor.id }));
  }

  // [archive]: soft delete (las notas que la usan se conservan) · el docente solo archiva las suyas; el ADMIN, todas
  async archive(actor: Actor, id: string) {
    const t = await this.tasks.findOneBy({ id, archivedAt: IsNull() });
    if (!t) throw new NotFoundException('Tarea no encontrada');
    if (actor.role !== 'ADMIN' && t.createdBy !== actor.id) throw new ForbiddenException('Solo puedes archivar tus tareas');
    t.archivedAt = new Date();
    await this.tasks.save(t);
    return { archived: true };
  }
}

@Injectable()
export class SubmitWritingUseCase {
  constructor(
    @InjectRepository(AssessmentTask) private readonly tasks: Repository<AssessmentTask>,
    @InjectRepository(RubricDescriptor) private readonly descriptors: Repository<RubricDescriptor>,
    @InjectRepository(SkillScore) private readonly scores: Repository<SkillScore>,
    private readonly scale: ScaleService,
    @Inject(WRITING_RUBRIC) private readonly rubric: WritingRubricPort,
  ) {}

  // [execute]: valida longitud → pide la rúbrica a la IA con los descriptores del nivel → guarda la nota PROVISIONAL
  async execute(actor: Actor, taskId: string, text: string, token: string): Promise<SkillScore> {
    const task = await this.tasks.findOneBy({ id: taskId, archivedAt: IsNull(), skill: 'writing' });
    if (!task) throw new NotFoundException('Tarea de escritura no encontrada');
    const words = text.split(/\s+/).filter(Boolean).length;
    if (task.maxWords && words > task.maxWords) throw new BadRequestException(`El texto tiene ${words} palabras y el máximo es ${task.maxWords}`);
    const criteria = await this.descriptors.find({ where: { skill: 'writing', level: task.level }, order: { position: 'ASC' } });
    if (!criteria.length) throw new NotFoundException(`No hay rúbrica de escritura para ${task.level}`);
    const ai = await this.rubric.score(
      { text, task: task.prompt, language: task.language, level: task.level, minWords: task.minWords, criteria: criteria.map((c) => ({ key: c.criterion, nameEs: c.nameEs, descriptorEs: c.descriptorEs })) },
      token,
    );
    const name = new Map(criteria.map((c) => [c.criterion, c.nameEs]));
    const rubric: CriterionResult[] = ai.criteria.map((c) => ({ ...c, nameEs: name.get(c.key) ?? c.key }));
    return this.scores.save(
      this.scores.create({
        userId: actor.id,
        taskId: task.id,
        skill: 'writing',
        language: task.language,
        level: task.level,
        response: text,
        rubric,
        aiRubric: rubric,
        percent: ai.percent,
        ...(await this.scale.result(ai.percent, task.level)),
        status: 'provisional',
        source: 'ai',
        model: ai.model,
      }),
    );
  }
}

@Injectable()
export class ScoresUseCase {
  constructor(
    @InjectRepository(SkillScore) private readonly scores: Repository<SkillScore>,
    @InjectRepository(AssessmentTask) private readonly tasks: Repository<AssessmentTask>,
    private readonly scale: ScaleService,
    @Optional() private readonly events?: EventEmitter2, // `@Optional` (NestJS): los tests sin bus siguen funcionando
  ) {}

  // [withTasks]: añade el título y la consigna de la tarea a cada nota (una consulta con `In`)
  private async withTasks(rows: SkillScore[]) {
    const tasks = await this.tasks.findBy({ id: In([...new Set(rows.map((r) => r.taskId))]) });
    const byId = new Map(tasks.map((t) => [t.id, t]));
    return rows.map((r) => ({ ...r, task: byId.get(r.taskId) ? { title: byId.get(r.taskId)!.title, prompt: byId.get(r.taskId)!.prompt } : null }));
  }

  // [mine]: resultados del alumno (más recientes primero)
  async mine(actor: Actor) {
    return this.withTasks(await this.scores.find({ where: { userId: actor.id }, order: { createdAt: 'DESC' }, take: 100 }));
  }

  // [queue]: cola de revisión docente (provisionales, las más antiguas primero)
  async queue() {
    return this.withTasks(await this.scores.find({ where: { status: 'provisional' }, order: { createdAt: 'ASC' }, take: 100 }));
  }

  async get(actor: Actor, id: string) {
    const s = await this.scores.findOneBy({ id });
    if (!s || (!isStaff(actor) && s.userId !== actor.id)) throw new NotFoundException('Resultado no encontrado');
    return (await this.withTasks([s]))[0];
  }

  // [validate]: el docente confirma o ajusta criterio a criterio · ajustar exige motivo · la propuesta IA queda en `aiRubric` (auditoría)
  async validate(actor: Actor, id: string, input: { scores?: Record<string, number>; note?: string }) {
    const s = await this.scores.findOneBy({ id });
    if (!s) throw new NotFoundException('Resultado no encontrado');
    // [Frontera]: solo criterios conocidos y notas enteras 0–5 | `Number.isInteger` (ES2015)
    for (const [k, v] of Object.entries(input.scores ?? {}))
      if (!s.rubric.some((c) => c.key === k) || !Number.isInteger(v) || v < 0 || v > 5) throw new BadRequestException(`Nota no válida en «${k}» (entero 0–5)`);
    // [Ajuste]: cambiar una nota que YA tenía valor exige motivo · rellenar una vacía (pronunciación, IA caída) no es ajuste
    const changed = Object.entries(input.scores ?? {}).some(([k, v]) => {
      const prev = s.rubric.find((c) => c.key === k)?.score;
      return prev !== null && prev !== undefined && prev !== v;
    });
    if (changed && !input.note?.trim()) throw new BadRequestException('Escribe el motivo del ajuste');
    const rubric = s.rubric.map((c) => (input.scores && c.key in input.scores ? { ...c, score: input.scores[c.key] } : c));
    if (rubric.some((c) => c.score === null)) throw new BadRequestException('Pon una nota (0–5) en todos los criterios');
    const percent = Math.round((1000 * rubric.reduce((n, c) => n + (c.score ?? 0), 0)) / (5 * rubric.length)) / 10;
    Object.assign(s, {
      rubric,
      percent,
      ...(await this.scale.result(percent, s.level)),
      status: 'validated',
      source: changed || s.model === 'unavailable' || s.rubric.some((c) => c.score === null) ? 'teacher' : s.source,
      reviewedBy: actor.id,
      reviewedAt: new Date(),
      reviewNote: input.note?.trim() ?? '',
    });
    const saved = await this.scores.save(s);
    // [Evento de dominio · 2026-11-26]: el alumno recibe «Tu Writing/Speaking fue revisado» (Gestión → Notificaciones automáticas decide si se envía)
    this.events?.emit(SCORE_VALIDATED_EVENT, { userId: saved.userId, scoreId: saved.id, skill: saved.skill, ead: saved.ead ?? null, note: saved.reviewNote } satisfies ScoreValidatedEvent);
    return saved;
  }
}


// [SubmitSpeakingUseCase · 2026-11-22 · Fase 3]: grabación → FastAPI transcribe, mide la fluidez (regla) y el LLM propone coherencia/alcance · pronunciación = docente
// [Patrón]: Use Case + Port (SpeakingRubricPort) | [Principio]: «la IA propone, el docente valida» (nace provisional) | [Privacidad]: se guarda la transcripción y las métricas, no el audio
@Injectable()
export class SubmitSpeakingUseCase {
  constructor(
    @InjectRepository(AssessmentTask) private readonly tasks: Repository<AssessmentTask>,
    @InjectRepository(RubricDescriptor) private readonly descriptors: Repository<RubricDescriptor>,
    @InjectRepository(FluencyBand) private readonly bands: Repository<FluencyBand>,
    @InjectRepository(SkillScore) private readonly scores: Repository<SkillScore>,
    private readonly scale: ScaleService,
    @Inject(SPEAKING_RUBRIC) private readonly rubric: SpeakingRubricPort,
  ) {}

  async execute(actor: Actor, taskId: string, audio: { buffer: Buffer; mime: string }, token: string): Promise<SkillScore> {
    const task = await this.tasks.findOneBy({ id: taskId, archivedAt: IsNull(), skill: 'speaking' });
    if (!task) throw new NotFoundException('Tarea oral no encontrada');
    const [criteria, band] = await Promise.all([
      this.descriptors.find({ where: { skill: 'speaking', level: task.level }, order: { position: 'ASC' } }),
      this.bands.findOneBy({ level: task.level }),
    ]);
    if (!criteria.length || !band) throw new NotFoundException(`No hay rúbrica oral para ${task.level} (ejecuta las migraciones)`);
    const ai = await this.rubric.score(
      {
        audio: audio.buffer,
        mime: audio.mime,
        task: task.prompt,
        language: task.language,
        level: task.level,
        criteria: criteria.map((c) => ({ key: c.criterion, nameEs: c.nameEs, descriptorEs: c.descriptorEs })),
        teacherOnly: criteria.filter((c) => c.teacherOnly).map((c) => c.criterion),
        targetWpm: band.targetWpm,
        maxPausesPerMin: band.maxPausesPerMin,
        minSeconds: task.minSeconds,
        maxSeconds: task.maxSeconds,
      },
      token,
    );
    const name = new Map(criteria.map((c) => [c.criterion, c.nameEs]));
    const rubric: CriterionResult[] = ai.criteria.map((c) => ({ ...c, nameEs: name.get(c.key) ?? c.key }));
    return this.scores.save(
      this.scores.create({
        userId: actor.id,
        taskId: task.id,
        skill: 'speaking',
        language: task.language,
        level: task.level,
        response: ai.transcript,
        metrics: ai.metrics,
        rubric,
        aiRubric: rubric,
        percent: ai.percent,
        ...(await this.scale.result(ai.percent, task.level)),
        status: 'provisional',
        source: 'ai',
        model: ai.model,
      }),
    );
  }
}
