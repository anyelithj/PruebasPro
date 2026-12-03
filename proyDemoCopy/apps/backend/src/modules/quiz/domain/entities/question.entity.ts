import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Difficulty } from '../value-objects/difficulty.vo';
import { DEFAULT_LANGUAGE, Language } from '../value-objects/language.vo';
import { Quiz } from './quiz.entity';
// [Entity Question]: parte del agregado Quiz | [Patrón]: Entity (DDD) | [Principio]: SRP | [Paradigma]: POO

// [Tipos de pregunta]: alineados con AI service (grading_request.QuestionType)
export enum QuestionType {
  MULTIPLE_CHOICE = 'multiple_choice',
  TRUE_FALSE = 'true_false',
  OPEN_ANSWER = 'open_answer',
  // [2026-11-27 · «evaluar las 4 destrezas en el examen»]: Reading/Use of English → completar el espacio · Listening → audio + pregunta y dictado · Speaking → decir la frase
  FILL_BLANK = 'fill_blank', // Enunciado con «___»; la respuesta admite variantes separadas por «|»
  LISTENING = 'listening', // Se escucha `audioText` (voz del navegador) y se responde la pregunta
  DICTATION = 'dictation', // Se escucha `audioText` y se escribe tal cual
  SPEAKING = 'speaking', // Se lee/dice `audioText` en voz alta; el reconocimiento de voz lo transcribe
}

// [SKILL_OF · 2026-11-27]: destreza que mide cada tipo (desglose Reading · Listening · Speaking · Writing) | [Patrón]: Lookup Table | [Principio]: SSOT
export const SKILL_OF: Readonly<Record<QuestionType, 'reading' | 'listening' | 'speaking' | 'writing'>> = {
  [QuestionType.MULTIPLE_CHOICE]: 'reading',
  [QuestionType.TRUE_FALSE]: 'reading',
  [QuestionType.FILL_BLANK]: 'reading',
  [QuestionType.OPEN_ANSWER]: 'writing',
  [QuestionType.LISTENING]: 'listening',
  [QuestionType.DICTATION]: 'listening',
  [QuestionType.SPEAKING]: 'speaking',
};

@Entity({ name: 'questions' })
@Index(['quizId'])
export class Question {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'quiz_id' })
  quizId!: string;

  // [Relación inversa al agregado]: lookup eficiente | [Patrón]: ORM ManyToOne
  @ManyToOne(() => Quiz, (q) => q.questions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id' })
  quiz?: Relation<Quiz>; // `Relation<>` (TypeORM): sin metadatos de tipo en tiempo de carga → evita el ciclo Quiz↔Question con SWC

  @Column({ type: 'text' })
  text!: string;

  @Column({
    type: 'enum',
    enum: QuestionType,
    default: QuestionType.MULTIPLE_CHOICE,
  })
  type!: QuestionType;

  // [Opciones]: array para multiple choice; null en true/false y open answer
  @Column({ type: 'jsonb', nullable: true })
  options?: string[];

  // [Respuesta correcta]: texto exacto. Para abierta es referencia para similitud
  @Column({ type: 'text', name: 'correct_answer' })
  correctAnswer!: string;

  @Column({ type: 'enum', enum: Difficulty, default: Difficulty.MEDIUM })
  difficulty!: Difficulty;

  // [Idioma del enunciado y opciones]: hereda del Quiz pero se persiste por pregunta para queries directos | [Patrón]: Value Object embebido | [Principio]: SRP
  @Column({ type: 'enum', enum: Language, default: DEFAULT_LANGUAGE })
  language!: Language;

  // [Orden]: posición de la pregunta dentro del quiz
  @Column({ type: 'int', default: 0 })
  position!: number;

  // [Tiempo límite override]: si null, usa Quiz.timePerQuestionSeconds
  @Column({ type: 'int', nullable: true, name: 'time_limit_seconds' })
  timeLimitSeconds?: number;

  // [2026-11-27]: texto que se ESCUCHA (listening/dictado, voz del navegador) o que se DICE (speaking) · null en el resto
  @Column({ type: 'text', nullable: true, name: 'audio_text' })
  audioText?: string | null;

  // [Explicación]: razón académica por la cual la respuesta es correcta | [Principio]: SRP
  @Column({ type: 'text', nullable: true })
  explanation?: string;

  // [Feedback]: orientación pedagógica sobre el tema | [Principio]: SRP
  @Column({ type: 'text', nullable: true })
  feedback?: string;
}
