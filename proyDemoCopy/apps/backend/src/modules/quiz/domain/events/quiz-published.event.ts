// [Domain Event QuizPublished · 2026-11-26 · Notificaciones automáticas]: un examen pasa a publicado (al crearlo ya publicado o al publicarlo después)
//   → Notifications avisa: examen final = estudiantes inscritos en su curso · examen de nivel o de práctica = estudiantes activos
// [Patrón]: Domain Event + Observer (EventEmitter2) | [Principio]: bajo acoplamiento (Quiz no conoce Notifications)
export const QUIZ_PUBLISHED_EVENT = 'quiz.published';

export interface QuizPublishedEvent {
  quizId: string;
  title: string;
  kind: 'practice' | 'final' | 'level';
  courseId: string | null; // Solo kind = final
}
