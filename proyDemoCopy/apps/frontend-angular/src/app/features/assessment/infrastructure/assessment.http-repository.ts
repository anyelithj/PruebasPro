import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import * as z from 'zod';
import { API_URL } from '@core/http/api-url.token';
import { AssessmentRepository } from '../domain/assessment.repository.port';
import { AvailabilitySchema, ScaleSchema, ScoreSchema, SittingSchema, TaskSchema, type AssessmentTask, type Availability, type NewTask, type Scale, type Sitting, type Skill, type SkillScore, type TaskSkill } from '../domain/models/assessment';
// [AssessmentHttpRepository · Infraestructura · 2026-11-22]: implementa el puerto con HttpClient contra el BFF (/api/assessment/*) | [Patrón]: Adapter + Repository | [Principio]: SRP (único lugar con HTTP) + DIP
// [Seguridad]: cada respuesta se valida con Zod antes de llegar a la UI

@Injectable()
export class AssessmentHttpRepository extends AssessmentRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/assessment`;

  scale(): Observable<Scale> {
    return this.http.get<unknown>(`${this.base}/scale`).pipe(map((r) => ScaleSchema.parse(r)));
  }

  tasks(filter: { language?: string; level?: string; skill?: TaskSkill }): Observable<AssessmentTask[]> {
    // `HttpParams` (Angular): solo los filtros con valor (destreza por defecto: escritura)
    const params = new HttpParams({ fromObject: { skill: 'writing', ...Object.fromEntries(Object.entries(filter).filter(([, v]) => v)) } });
    return this.http.get<unknown>(`${this.base}/tasks`, { params }).pipe(map((r) => z.array(TaskSchema).parse(r)));
  }

  createTask(task: NewTask): Observable<AssessmentTask> {
    return this.http.post<unknown>(`${this.base}/tasks`, task).pipe(map((r) => TaskSchema.parse(r)));
  }

  archiveTask(id: string): Observable<unknown> {
    return this.http.delete(`${this.base}/tasks/${encodeURIComponent(id)}`);
  }

  // [2026-11-26]: `sittingId` → la respuesta pertenece a la convocatoria del examen de nivel
  submitWriting(taskId: string, text: string, sittingId?: string): Observable<SkillScore> {
    return this.http.post<unknown>(`${this.base}/writing`, { taskId, text, ...(sittingId ? { sittingId } : {}) }).pipe(map((r) => ScoreSchema.parse(r)));
  }

  // [submitSpeaking · Fase 3]: `FormData` (Web API) → multipart; el navegador pone el boundary (no se fija Content-Type)
  submitSpeaking(taskId: string, audio: Blob, sittingId?: string): Observable<SkillScore> {
    const form = new FormData();
    form.append('taskId', taskId);
    if (sittingId) form.append('sittingId', sittingId); // [2026-11-26]: respuesta dentro de la convocatoria
    form.append('file', audio, 'respuesta.webm');
    return this.http.post<unknown>(`${this.base}/speaking`, form).pipe(map((r) => ScoreSchema.parse(r)));
  }

  mine(): Observable<SkillScore[]> {
    return this.http.get<unknown>(`${this.base}/me`).pipe(map((r) => z.array(ScoreSchema).parse(r)));
  }

  reviewQueue(): Observable<SkillScore[]> {
    return this.http.get<unknown>(`${this.base}/review`).pipe(map((r) => z.array(ScoreSchema).parse(r)));
  }

  validate(id: string, scores: Record<string, number>, note: string): Observable<SkillScore> {
    return this.http.patch<unknown>(`${this.base}/scores/${encodeURIComponent(id)}`, { scores, note }).pipe(map((r) => ScoreSchema.parse(r)));
  }

  // ───── Convocatoria del examen de nivel · 2026-11-26 · RF-154/155/159 ─────
  availability(language: string, level: string): Observable<Availability> {
    return this.http.get<unknown>(`${this.base}/sittings/availability`, { params: { language, level } }).pipe(map((r) => AvailabilitySchema.parse(r)));
  }

  startSitting(language: string, level: string): Observable<Sitting> {
    return this.http.post<unknown>(`${this.base}/sittings`, { language, level }).pipe(map((r) => SittingSchema.parse(r)));
  }

  sitting(id: string): Observable<Sitting> {
    return this.http.get<unknown>(`${this.base}/sittings/${encodeURIComponent(id)}`).pipe(map((r) => SittingSchema.parse(r)));
  }

  mySittings(): Observable<Sitting[]> {
    return this.http.get<unknown>(`${this.base}/sittings/me`).pipe(map((r) => z.array(SittingSchema).parse(r)));
  }

  openSection(id: string, skill: Skill): Observable<Sitting> {
    return this.http.post<unknown>(`${this.base}/sittings/${encodeURIComponent(id)}/sections/${skill}/open`, {}).pipe(map((r) => SittingSchema.parse(r)));
  }

  submitClosed(id: string, skill: 'reading' | 'listening', answers: (number | null)[]): Observable<Sitting> {
    return this.http.post<unknown>(`${this.base}/sittings/${encodeURIComponent(id)}/sections/${skill}/answers`, { answers }).pipe(map((r) => SittingSchema.parse(r)));
  }

  // `responseType: 'blob'` (HttpClient): audio WAV completo → se reproduce desde un object URL (sin volver a pedirlo: cada GET cuenta una reproducción)
  listeningAudio(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/sittings/${encodeURIComponent(id)}/listening/audio`, { responseType: 'blob' });
  }
}
