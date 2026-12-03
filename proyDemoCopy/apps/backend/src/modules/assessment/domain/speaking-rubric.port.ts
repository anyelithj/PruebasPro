// [Port SpeakingRubric · 2026-11-22 · Fase 3]: transcripción + métricas de fluidez + rúbrica propuesta (FastAPI /grading/speaking-rubric) sin que el caso de uso conozca HTTP
// [Patrón]: Port (Hexagonal) | [Principio]: DIP + ISP | [Paradigma]: POO
import type { RubricProposal } from './writing-rubric.port';

export const SPEAKING_RUBRIC = Symbol('SPEAKING_RUBRIC');

export interface SpeakingRequest {
  audio: Buffer;
  mime: string;
  task: string;
  language: string;
  level: string;
  criteria: { key: string; nameEs: string; descriptorEs: string }[];
  teacherOnly: string[];
  targetWpm: number;
  maxPausesPerMin: number;
  minSeconds: number;
  maxSeconds: number;
}

export interface SpeakingProposal extends RubricProposal {
  transcript: string;
  duration: number;
  metrics: Record<string, number>;
}

export interface SpeakingRubricPort {
  score(input: SpeakingRequest, token: string): Promise<SpeakingProposal>;
}
