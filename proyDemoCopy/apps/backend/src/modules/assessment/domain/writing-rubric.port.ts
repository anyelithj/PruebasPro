// [Port WritingRubric · 2026-11-22]: rúbrica MCER de una redacción propuesta por el LLM propio (FastAPI /grading/writing-rubric) sin que el caso de uso conozca HTTP
// [Patrón]: Port (Hexagonal) | [Principio]: DIP + ISP | [Paradigma]: POO

export const WRITING_RUBRIC = Symbol('WRITING_RUBRIC');

export interface RubricRequest {
  text: string;
  task: string;
  language: string;
  level: string;
  minWords: number;
  criteria: { key: string; nameEs: string; descriptorEs: string }[];
}

// [Contrato]: espejo de WritingRubricResponse de FastAPI (snake_case → camelCase lo traduce el adaptador)
export interface RubricProposal {
  criteria: { key: string; score: number | null; evidence: string; commentEs: string }[];
  percent: number | null;
  words: number;
  model: string; // «unavailable» = la IA no respondió
}

export interface WritingRubricPort {
  score(input: RubricRequest, token: string): Promise<RubricProposal>;
}
