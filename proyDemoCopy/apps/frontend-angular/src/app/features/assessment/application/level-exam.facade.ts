import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import { AsyncState } from '@shared/utils/async-state';
import { AssessmentRepository } from '../domain/assessment.repository.port';
import type { Availability, Scale, Sitting, Skill } from '../domain/models/assessment';
// [LevelExamFacade · Aplicación · 2026-11-26 · RF-154/155/159/161]: estado de la convocatoria del examen de nivel (4 destrezas)
//   disponibilidad → iniciar/reanudar → abrir sección (cronómetro del servidor) → entregar (Reading/Listening por clave · Writing/Speaking con la IA) → resultado
// [Patrón]: Facade + State (signals) + AsyncState | [Principio]: SRP (la página solo pinta) + DIP (puerto del repositorio) | [Paradigma]: Reactivo + async/await

@Injectable()
export class LevelExamFacade {
  private readonly repo = inject(AssessmentRepository);
  readonly availability = new AsyncState<Availability>(() => false);
  readonly history = new AsyncState<Sitting[]>((s) => s.length === 0);
  readonly scale = new AsyncState<Scale>(() => false); // [2026-11-26 · diseño 33.3]: anclas EAD de la BD → leyenda «Target / Exceptional»
  readonly sitting = signal<Sitting | null>(null);
  readonly busy = signal(false); // Petición en curso (la IA de Writing/Speaking puede tardar minutos en CPU)
  readonly error = signal<string | null>(null);

  check(language: string, level: string): void {
    void this.availability.run(this.repo.availability(language, level));
    void this.history.run(this.repo.mySittings());
    if (this.scale.status() !== 'success') void this.scale.run(this.repo.scale());
  }

  // [run]: ejecuta una petición que devuelve la convocatoria actualizada | `firstValueFrom` (RxJS) | errores → mensaje de NestJS | [Principio]: DRY
  private async run(req: () => Observable<Sitting>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.sitting.set(await firstValueFrom(req()));
      return true;
    } catch (err) {
      this.error.set(this.message(err));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  start(language: string, level: string): Promise<boolean> {
    return this.run(() => this.repo.startSitting(language, level));
  }

  load(id: string): Promise<boolean> {
    return this.run(() => this.repo.sitting(id));
  }

  open(skill: Skill): Promise<boolean> {
    const s = this.sitting();
    return s ? this.run(() => this.repo.openSection(s.id, skill)) : Promise.resolve(false);
  }

  submitClosed(skill: 'reading' | 'listening', answers: (number | null)[]): Promise<boolean> {
    const s = this.sitting();
    return s ? this.run(() => this.repo.submitClosed(s.id, skill, answers)) : Promise.resolve(false);
  }

  // [submitProductive]: Writing (texto) o Speaking (grabación) con la consigna de SU sección → luego se recarga la convocatoria con la nota enlazada
  async submitProductive(skill: 'writing' | 'speaking', answer: string | Blob): Promise<boolean> {
    const s = this.sitting();
    const taskId = s?.sections.find((x) => x.skill === skill)?.task?.id;
    if (!s || !taskId || this.busy()) return false;
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(typeof answer === 'string' ? this.repo.submitWriting(taskId, answer, s.id) : this.repo.submitSpeaking(taskId, answer, s.id));
      this.sitting.set(await firstValueFrom(this.repo.sitting(s.id)));
      return true;
    } catch (err) {
      this.error.set(this.message(err));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  // [play · RF-155]: pide el audio (cuenta una reproducción en el servidor) y devuelve su object URL | `URL.createObjectURL` (Web API)
  async play(): Promise<string | null> {
    const s = this.sitting();
    if (!s || this.busy()) return null;
    this.busy.set(true);
    this.error.set(null);
    try {
      const blob = await firstValueFrom(this.repo.listeningAudio(s.id));
      this.sitting.set({ ...s, sections: s.sections.map((x) => (x.skill === 'listening' ? { ...x, plays: x.plays + 1 } : x)) }); // Contador local = el del servidor
      return URL.createObjectURL(blob);
    } catch (err) {
      this.error.set(this.message(err));
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  private message(err: unknown): string {
    const body = (err as { error?: { message?: string | string[] } }).error;
    const m = body?.message;
    return Array.isArray(m) ? m.join(' · ') : (m ?? (err instanceof Error ? err.message : String(err)));
  }
}
