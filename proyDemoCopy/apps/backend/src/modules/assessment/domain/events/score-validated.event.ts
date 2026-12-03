// [Evento de dominio · 2026-11-26 · Notificaciones automáticas]: el docente validó (o ajustó) una nota de Writing o Speaking → Notifications avisa al alumno
// [Patrón]: Domain Event + Observer (EventEmitter2) | [Principio]: bajo acoplamiento (Assessment no conoce Notifications)
export const SCORE_VALIDATED_EVENT = 'assessment.score-validated';

export interface ScoreValidatedEvent {
  userId: string;
  scoreId: string;
  skill: string; // writing · speaking
  ead: number | null;
  note: string; // Motivo del ajuste ('' = sin cambios)
}
