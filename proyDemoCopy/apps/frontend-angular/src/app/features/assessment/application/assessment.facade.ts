import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AsyncState } from '@shared/utils/async-state';
import { AssessmentRepository } from '../domain/assessment.repository.port';
import type { AssessmentTask, NewTask, Scale, SkillScore, TaskSkill } from '../domain/models/assessment';
// [AssessmentFacade · Aplicación · 2026-11-22]: casos de uso «elegir tarea», «enviar redacción», «mis resultados», «crear tarea» y «revisar» (docente) | [Patrón]: Facade + State Machine (AsyncState) | [Principio]: SRP + DIP | [Paradigma]: Reactivo (signals) + async/await

@Injectable()
export class AssessmentFacade {
  private readonly repo = inject(AssessmentRepository);
  readonly scale = new AsyncState<Scale>(() => false);
  readonly tasks = new AsyncState<AssessmentTask[]>((t) => t.length === 0);
  readonly mine = new AsyncState<SkillScore[]>((s) => s.length === 0);
  readonly queue = new AsyncState<SkillScore[]>((s) => s.length === 0);
  readonly selected = signal<AssessmentTask | null>(null); // Tarea abierta para escribir
  readonly submitting = signal(false); // La IA está puntuando (puede tardar en CPU)
  readonly last = signal<SkillScore | null>(null); // Resultado recién enviado
  readonly error = signal<string | null>(null);
  readonly skill = signal<TaskSkill>('writing'); // [Fase 3]: pestaña Escritura / Expresión oral

  load(filter: { language?: string; level?: string }): void {
    void this.scale.run(this.repo.scale());
    void this.tasks.run(this.repo.tasks({ ...filter, skill: this.skill() }));
    void this.mine.run(this.repo.mine());
  }

  loadQueue(): Promise<SkillScore[] | null> {
    return this.queue.run(this.repo.reviewQueue());
  }

  filterTasks(filter: { language?: string; level?: string }): Promise<AssessmentTask[] | null> {
    return this.tasks.run(this.repo.tasks({ ...filter, skill: this.skill() }));
  }

  // [submit]: envía la redacción (texto) o la grabación (Blob) según la destreza de la tarea → el resultado (provisional) entra arriba de «Mis resultados»
  async submit(answer: string | Blob): Promise<boolean> {
    const task = this.selected();
    if (!task || this.submitting()) return false;
    this.submitting.set(true);
    this.error.set(null);
    try {
      const score = await firstValueFrom(typeof answer === 'string' ? this.repo.submitWriting(task.id, answer) : this.repo.submitSpeaking(task.id, answer));
      this.last.set(score);
      this.mine.set([score, ...(this.mine.data() ?? [])]);
      return true;
    } catch (err) {
      this.error.set(this.message(err));
      return false;
    } finally {
      this.submitting.set(false);
    }
  }

  async createTask(task: NewTask): Promise<boolean> {
    try {
      const created = await firstValueFrom(this.repo.createTask(task));
      this.tasks.set([created, ...(this.tasks.data() ?? [])]);
      return true;
    } catch (err) {
      this.error.set(this.message(err));
      return false;
    }
  }

  async archiveTask(id: string): Promise<void> {
    try {
      await firstValueFrom(this.repo.archiveTask(id));
      this.tasks.set((this.tasks.data() ?? []).filter((t) => t.id !== id));
    } catch (err) {
      this.error.set(this.message(err));
    }
  }

  // [validate]: el docente confirma/ajusta → sale de la cola
  async validate(id: string, scores: Record<string, number>, note: string): Promise<boolean> {
    try {
      await firstValueFrom(this.repo.validate(id, scores, note));
      this.queue.set((this.queue.data() ?? []).filter((s) => s.id !== id));
      return true;
    } catch (err) {
      this.error.set(this.message(err));
      return false;
    }
  }

  // [message]: error HTTP de NestJS ({ message }) o el del navegador
  private message(err: unknown): string {
    const body = (err as { error?: { message?: string | string[] } }).error;
    const m = body?.message;
    return Array.isArray(m) ? m.join(' · ') : m ?? (err instanceof Error ? err.message : String(err));
  }
}
