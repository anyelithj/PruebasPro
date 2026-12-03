import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import type { RubricProposal, RubricRequest, WritingRubricPort } from '../../domain/writing-rubric.port';
// [Adapter WritingRubricClient · 2026-11-22]: HTTP hacia FastAPI /grading/writing-rubric con el JWT del alumno | [Patrón]: Adapter (implementa WritingRubricPort) + Null Object (IA caída → criterios sin nota)
// [Principio]: DIP + Fail-soft (la redacción se guarda igual y la puntúa el docente) | [Tecnología]: @nestjs/axios (mismo patrón que AlignmentClient)

type Wire = { criteria: { key: string; score: number | null; evidence: string; comment_es: string }[]; percent: number | null; words: number; model: string };

@Injectable()
export class WritingRubricClient implements WritingRubricPort {
  private readonly logger = new Logger(WritingRubricClient.name);
  private readonly url = `${(process.env.AI_SERVICE_URL ?? 'http://localhost:8000').replace(/\/$/, '')}/api/v1/grading/writing-rubric`;

  constructor(private readonly http: HttpService) {}

  async score(input: RubricRequest, token: string): Promise<RubricProposal> {
    try {
      const res = await firstValueFrom(
        this.http.post<Wire>(
          this.url,
          {
            text: input.text,
            task: input.task,
            language: input.language,
            level: input.level,
            min_words: input.minWords,
            criteria: input.criteria.map((c) => ({ key: c.key, name_es: c.nameEs, descriptor_es: c.descriptorEs })),
          },
          { timeout: 240_000, headers: { Authorization: `Bearer ${token}` } }, // Ollama en CPU: una redacción larga tarda
        ),
      );
      const d = res.data;
      return { ...d, criteria: d.criteria.map((c) => ({ key: c.key, score: c.score, evidence: c.evidence, commentEs: c.comment_es })) };
    } catch (err) {
      this.logger.warn(`Rúbrica IA no disponible: ${err instanceof Error ? err.message : String(err)}`);
      // [Null Object]: sin IA → todos los criterios sin nota; el docente los puntúa en la cola de revisión
      return { criteria: input.criteria.map((c) => ({ key: c.key, score: null, evidence: '', commentEs: '' })), percent: null, words: input.text.split(/\s+/).filter(Boolean).length, model: 'unavailable' };
    }
  }
}
