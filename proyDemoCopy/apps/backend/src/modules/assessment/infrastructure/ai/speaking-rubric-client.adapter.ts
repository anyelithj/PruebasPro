import { HttpService } from '@nestjs/axios';
import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import type { SpeakingProposal, SpeakingRequest, SpeakingRubricPort } from '../../domain/speaking-rubric.port';
// [Adapter SpeakingRubricClient · 2026-11-22 · Fase 3]: multipart hacia FastAPI /grading/speaking-rubric con el JWT del alumno (mismo patrón que AlignmentClient)
// [Patrón]: Adapter (implementa SpeakingRubricPort) | [Principio]: DIP + SRP | [Tecnología]: @nestjs/axios + FormData/Blob nativos de Node 22 | [Privacidad]: el audio viaja en memoria y no se guarda
// [Errores]: 400/422 de FastAPI (sin voz, demasiado corta…) → 400 con SU mensaje (el alumno repite sin gastar intento) · sin servicio → 503 (sin transcripción no hay nada que guardar)

type Wire = Omit<SpeakingProposal, 'criteria'> & { criteria: { key: string; score: number | null; evidence: string; comment_es: string }[] };

@Injectable()
export class SpeakingRubricClient implements SpeakingRubricPort {
  private readonly logger = new Logger(SpeakingRubricClient.name);
  private readonly url = `${(process.env.AI_SERVICE_URL ?? 'http://localhost:8000').replace(/\/$/, '')}/api/v1/grading/speaking-rubric`;

  constructor(private readonly http: HttpService) {}

  async score(input: SpeakingRequest, token: string): Promise<SpeakingProposal> {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(input.audio)], { type: input.mime }), 'audio');
    form.append(
      'meta',
      JSON.stringify({
        task: input.task,
        language: input.language,
        level: input.level,
        criteria: input.criteria.map((c) => ({ key: c.key, name_es: c.nameEs, descriptor_es: c.descriptorEs })),
        teacher_only: input.teacherOnly,
        target_wpm: input.targetWpm,
        max_pauses_per_min: input.maxPausesPerMin,
        min_seconds: input.minSeconds,
        max_seconds: input.maxSeconds,
      }),
    );
    try {
      const res = await firstValueFrom(this.http.post<Wire>(this.url, form, { timeout: 300_000, headers: { Authorization: `Bearer ${token}` } }));
      const d = res.data;
      return { ...d, criteria: d.criteria.map((c) => ({ key: c.key, score: c.score, evidence: c.evidence, commentEs: c.comment_es })) };
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      const detail = isAxiosError(err) ? (err.response?.data as { message?: string; detail?: string } | undefined) : undefined;
      if (status === 400 || status === 422) throw new BadRequestException(detail?.message ?? detail?.detail ?? 'La grabación no es válida: repítela');
      this.logger.warn(`Speaking no disponible (${status ?? 'sin respuesta'})`);
      throw new ServiceUnavailableException('La evaluación oral no está disponible ahora; inténtalo más tarde');
    }
  }
}
