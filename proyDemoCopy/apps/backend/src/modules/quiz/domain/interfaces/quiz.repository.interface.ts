import { Quiz } from '../entities/quiz.entity';
import { Question } from '../entities/question.entity';
import {
  QuizSession,
  SessionAnswer,
  SessionStatus,
} from '../entities/quiz-session.entity';
import { Category } from '../value-objects/category.vo';
import { Difficulty } from '../value-objects/difficulty.vo';
import { Language } from '../value-objects/language.vo';
import type { ExamStatsRaw } from '../exam-stats'; // [2026-11-19]: conteos de las tarjetas de Gestión → Exámenes
// [Port repositorio Quiz/Session]: contrato Domain → Infrastructure | [Patrón]: Repository + Port (Hexagonal) | [Principio]: DIP + ISP | [Paradigma]: POO

export const QUIZ_REPOSITORY = Symbol('QUIZ_REPOSITORY');

// [Input crear quiz]: subset mínimo para persistir
export interface CreateQuizInput {
  title: string;
  description?: string;
  category: Category;
  difficulty: Difficulty;
  // [Idioma]: aplica a Quiz y propaga default a cada Question si no trae override | [Principio]: DRY
  language?: Language;
  authorId: string;
  source?: string;
  timePerQuestionSeconds?: number;
  isPublished?: boolean;
  // [2026-11-06 · Exámenes]: ver Quiz.kind (por defecto practice)
  exam?: Pick<Quiz, 'kind' | 'courseId' | 'cefrLevel' | 'passScore' | 'timeLimitMinutes' | 'questionsPerAttempt'>;
  questions: Omit<Question, 'id' | 'quiz' | 'quizId'>[];
}

// [Opciones de listado]: paginación + filtros opcionales | [Principio]: ISP
export interface ListQuizzesOptions {
  page?: number;
  limit?: number;
  category?: Category;
  difficulty?: Difficulty;
  authorId?: string;
  publishedOnly?: boolean;
  language?: Language; // [2026-10-27]: filtro por idioma objetivo (pestañas de idioma, como en Cursos)
  search?: string; // [2026-10-30]: «Buscar» de Gestión (título o descripción, sin distinguir mayúsculas)
  status?: 'published' | 'draft'; // [2026-10-30]: filtro «Estado» (solo con publishedOnly=false)
  kind?: 'practice' | 'final' | 'level' | 'all'; // [2026-11-06]: por defecto solo practice (los exámenes se abren desde su curso o nivel)
}

export interface PaginatedQuizzes {
  data: Quiz[];
  total: number;
  page: number;
  limit: number;
}

export interface IQuizRepository {
  // ===== Quiz =====
  createQuiz(input: CreateQuizInput): Promise<Quiz>;
  findQuizById(id: string, withQuestions?: boolean): Promise<Quiz | null>;
  listQuizzes(options: ListQuizzesOptions): Promise<PaginatedQuizzes>;
  updateQuiz(id: string, partial: Partial<Quiz>): Promise<Quiz>;
  deleteQuiz(id: string): Promise<void>;
  // [Reemplazo total de preguntas]: borra todas e inserta nuevo set | [Patrón]: Full Replace
  replaceQuestions(
    quizId: string,
    questions: Omit<Question, 'id' | 'quiz' | 'quizId'>[],
  ): Promise<Quiz>;

  // ===== QuizSession =====
  createSession(userId: string, quizId: string, questionIds?: string[] | null): Promise<QuizSession>;
  findSessionById(id: string): Promise<QuizSession | null>;
  appendSessionAnswer(
    sessionId: string,
    answer: SessionAnswer,
  ): Promise<QuizSession>;
  finalizeSession(
    sessionId: string,
    status: SessionStatus,
    totalScore: number,
    correctCount: number,
    exam?: { percent: number; passed: boolean | null },
  ): Promise<QuizSession>;
  // [2026-11-06 · Exámenes]: intentos de un usuario en un quiz (más reciente primero) y examen por curso o nivel
  listAttempts(userId: string, quizId: string): Promise<QuizSession[]>;
  findExam(where: { kind: 'final'; courseId: string } | { kind: 'level'; language: Language; cefrLevel: string }): Promise<Quiz | null>;
  listSessionsByUser(userId: string, limit?: number): Promise<QuizSession[]>;
  // [2026-11-19]: conteos agregados para Gestión → Exámenes (un solo viaje por tabla, `COUNT(*) FILTER` de PostgreSQL)
  examStatsRaw(): Promise<ExamStatsRaw>;
}
