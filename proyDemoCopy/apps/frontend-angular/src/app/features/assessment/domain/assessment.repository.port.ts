import type { Observable } from 'rxjs';
import type { AssessmentTask, Availability, NewTask, Scale, Sitting, Skill, SkillScore, TaskSkill } from './models/assessment';
// [Puerto AssessmentRepository · Dominio · 2026-11-22]: escala, tareas, enviar redacción, mis resultados y revisión docente | [Patrón]: Port (Hexagonal) + Repository | [Principio]: DIP + ISP
// `abstract class` (TS): contrato + token de inyección de Angular

export abstract class AssessmentRepository {
  abstract scale(): Observable<Scale>;
  abstract tasks(filter: { language?: string; level?: string; skill?: TaskSkill }): Observable<AssessmentTask[]>;
  abstract createTask(task: NewTask): Observable<AssessmentTask>;
  abstract archiveTask(id: string): Observable<unknown>;
  abstract submitWriting(taskId: string, text: string, sittingId?: string): Observable<SkillScore>; // [2026-11-26]: `sittingId` = dentro de la convocatoria
  abstract submitSpeaking(taskId: string, audio: Blob, sittingId?: string): Observable<SkillScore>; // [Fase 3]: grabación (multipart)
  abstract mine(): Observable<SkillScore[]>;
  abstract reviewQueue(): Observable<SkillScore[]>;
  abstract validate(id: string, scores: Record<string, number>, note: string): Observable<SkillScore>;
  // [2026-11-26 · RF-154/155/159]: convocatoria del examen de nivel
  abstract availability(language: string, level: string): Observable<Availability>;
  abstract startSitting(language: string, level: string): Observable<Sitting>;
  abstract sitting(id: string): Observable<Sitting>;
  abstract mySittings(): Observable<Sitting[]>;
  abstract openSection(id: string, skill: Skill): Observable<Sitting>;
  abstract submitClosed(id: string, skill: 'reading' | 'listening', answers: (number | null)[]): Observable<Sitting>;
  abstract listeningAudio(id: string): Observable<Blob>; // Cada llamada = una reproducción (máx. 2)
}
