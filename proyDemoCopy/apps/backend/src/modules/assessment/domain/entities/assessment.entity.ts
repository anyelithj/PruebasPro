import { Column, CreateDateColumn, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';
import type { ClosedQuestion, SectionState, SittingStatus } from '../level-sitting'; // [2026-11-26]: convocatoria de nivel
// [Entidades Assessment · 2026-11-22 · docs/diseno_evaluacion_competencias.md §6]: escala, rúbrica, tareas y notas por destreza (Fases 1–2)
// [Patrón]: Entity (TypeORM) + Data-Driven Configuration (anclas y descriptores en BD, editables) | [Principio]: SSOT + SRP | [Tecnología]: TypeORM + PostgreSQL

export type Skill = 'reading' | 'listening' | 'writing' | 'speaking';
export type ScoreStatus = 'provisional' | 'validated';
export type ScoreSource = 'rule' | 'ai' | 'teacher';

// [ScaleAnchor]: inicio de cada banda EAD (A1 100 … C2 200) → `toEad` y `bandOf` (domain/ead-scale.ts)
@Entity({ name: 'scale_anchors' })
export class ScaleAnchor {
  @PrimaryColumn({ type: 'varchar', length: 2 })
  level!: string;

  @Column({ type: 'int' })
  start!: number;
}

// [FluencyBand · 2026-11-22 · Fase 3]: velocidad objetivo y pausas máximas por nivel → la FLUIDEZ se puntúa por regla (no por el LLM)
@Entity({ name: 'fluency_bands' })
export class FluencyBand {
  @PrimaryColumn({ type: 'varchar', length: 2 })
  level!: string;

  @Column({ type: 'real', name: 'target_wpm' })
  targetWpm!: number;

  @Column({ type: 'real', name: 'max_pauses_per_min' })
  maxPausesPerMin!: number;
}

// [RubricDescriptor]: qué significa un 5 en cada criterio y nivel (descriptores MCER) · se envían a FastAPI → el LLM no inventa la rúbrica
@Entity({ name: 'rubric_descriptors' })
@Index(['skill', 'level'])
export class RubricDescriptor {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 12 })
  skill!: Skill;

  @Column({ type: 'varchar', length: 2 })
  level!: string;

  @Column({ type: 'varchar', length: 40 })
  criterion!: string; // Clave estable: task · coherence · range · accuracy

  @Column({ type: 'varchar', length: 80, name: 'name_es' })
  nameEs!: string;

  @Column({ type: 'text', name: 'descriptor_es' })
  descriptorEs!: string;

  @Column({ type: 'int', default: 0 })
  position!: number; // Orden de los criterios en la UI

  @Column({ type: 'boolean', name: 'teacher_only', default: false })
  teacherOnly!: boolean; // [Fase 3]: lo puntúa siempre el docente (p. ej. pronunciación) → la IA no lo propone
}

// [AssessmentTask]: consigna de evaluación por idioma, nivel y destreza (la crea un docente)
@Entity({ name: 'assessment_tasks' })
@Index(['language', 'level', 'skill'])
export class AssessmentTask {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 2 })
  language!: string;

  @Column({ type: 'varchar', length: 2 })
  level!: string;

  @Column({ type: 'varchar', length: 12 })
  skill!: Skill;

  @Column({ type: 'varchar', length: 160 })
  title!: string;

  @Column({ type: 'text' })
  prompt!: string; // Consigna que ve el alumno

  @Column({ type: 'int', name: 'min_words', default: 0 })
  minWords!: number;

  @Column({ type: 'int', name: 'max_words', default: 0 })
  maxWords!: number; // 0 = sin máximo

  @Column({ type: 'int', name: 'min_seconds', default: 15 })
  minSeconds!: number; // [Fase 3 · Speaking]: duración mínima hablando

  @Column({ type: 'int', name: 'max_seconds', default: 180 })
  maxSeconds!: number;

  // [2026-11-26 · RF-154/155]: Reading = texto que se LEE · Listening = texto que el motor de voz convierte en audio (NUNCA se envía al alumno)
  @Column({ type: 'text', default: '' })
  passage!: string;

  // [2026-11-26]: preguntas cerradas de Reading/Listening con su clave (`answer`) → corrección por regla, sin LLM
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  questions!: ClosedQuestion[];

  // [2026-11-26 · RF-154]: cronómetro de la sección en la convocatoria (minutos)
  @Column({ type: 'int', name: 'time_minutes', default: 20 })
  timeMinutes!: number;

  @Column({ type: 'uuid', name: 'created_by' })
  createdBy!: string;

  @Column({ type: 'timestamptz', name: 'archived_at', nullable: true })
  archivedAt!: Date | null; // Soft delete

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

// [CriterionResult]: nota de un criterio con su evidencia (cita del texto del alumno)
export interface CriterionResult {
  key: string;
  nameEs: string;
  score: number | null; // null = sin nota válida (el docente la pone)
  evidence: string;
  commentEs: string;
}

// [SkillScore]: resultado de un alumno en una destreza · nace `provisional` (IA) y certifica solo `validated` (docente)
@Entity({ name: 'skill_scores' })
@Index(['userId', 'createdAt'])
@Index(['status'])
export class SkillScore {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId!: string;

  @Column({ type: 'uuid', name: 'task_id' })
  taskId!: string;

  @Column({ type: 'varchar', length: 12 })
  skill!: Skill;

  @Column({ type: 'varchar', length: 2 })
  language!: string;

  @Column({ type: 'varchar', length: 2 })
  level!: string;

  @Column({ type: 'text' })
  response!: string; // Texto del alumno (Writing) o transcripción (Speaking, fase 3)

  @Column({ type: 'jsonb' })
  rubric!: CriterionResult[];

  @Column({ type: 'real', nullable: true })
  percent!: number | null;

  @Column({ type: 'int', nullable: true })
  ead!: number | null;

  @Column({ type: 'varchar', length: 6, nullable: true })
  band!: string | null;

  @Column({ type: 'varchar', length: 1, nullable: true })
  grade!: string | null;

  @Column({ type: 'varchar', length: 12, default: 'provisional' })
  status!: ScoreStatus;

  @Column({ type: 'varchar', length: 8 })
  source!: ScoreSource;

  @Column({ type: 'varchar', length: 60, default: '' })
  model!: string; // Modelo que propuso la rúbrica («unavailable» si la IA no respondió)

  @Column({ type: 'uuid', name: 'reviewed_by', nullable: true })
  reviewedBy!: string | null;

  @Column({ type: 'timestamptz', name: 'reviewed_at', nullable: true })
  reviewedAt!: Date | null;

  @Column({ type: 'text', name: 'review_note', default: '' })
  reviewNote!: string; // Motivo del docente al ajustar (auditoría)

  @Column({ type: 'jsonb', nullable: true })
  metrics!: Record<string, number> | null; // [Fase 3 · Speaking]: palabras/min, pausas, racha más larga, tiempo hablando

  @Column({ type: 'jsonb', name: 'ai_rubric', nullable: true })
  aiRubric!: CriterionResult[] | null; // Propuesta original de la IA (se conserva aunque el docente ajuste)

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

// [LevelSitting · 2026-11-26 · RF-154/159/161]: convocatoria ÚNICA del examen de nivel con las cuatro destrezas (Reading · Listening · Writing · Speaking)
//   `sections` (jsonb): tarea, inicio fijado por el servidor (cronómetro), entrega, nota y reproducciones del audio por destreza
//   `status`: in_progress → pending_review (Writing/Speaking provisionales) → certified | not_certified | [Patrón]: Entity + State Machine | [Tecnología]: TypeORM + PostgreSQL
@Entity({ name: 'level_sittings' })
@Index(['userId', 'language', 'level', 'createdAt'])
export class LevelSitting {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId!: string;

  @Column({ type: 'varchar', length: 2 })
  language!: string;

  @Column({ type: 'varchar', length: 2 })
  level!: string;

  @Column({ type: 'varchar', length: 16, default: 'in_progress' })
  status!: SittingStatus;

  @Column({ type: 'jsonb' })
  sections!: Partial<Record<Skill, SectionState>>;

  @Column({ type: 'real', name: 'global_ead', nullable: true })
  globalEad!: number | null; // Media de las 4 destrezas (informativa)

  @Column({ type: 'varchar', length: 6, name: 'certified_level', nullable: true })
  certifiedLevel!: string | null; // Banda de la destreza más baja

  @Column({ type: 'varchar', length: 12, nullable: true })
  weakest!: Skill | null; // [RF-161]: destreza a reforzar

  @Column({ type: 'uuid', name: 'certificate_id', nullable: true })
  certificateId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
