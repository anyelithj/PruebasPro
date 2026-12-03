// [answer-match · 2026-11-27 · examen por destrezas]: corrección local SIN IA de los tipos nuevos | [Patrón]: Strategy por tipo (tabla) | [Principio]: determinístico primero + SRP
// [Paradigma]: Funcional (funciones puras, testeadas en __tests__/unit/quiz/answer-match.spec.ts)
import { QuestionType } from './entities/question.entity';

// [norm]: sin tildes, mayúsculas ni signos → «¿Dónde está?» = «donde esta» | `normalize('NFD')` (JS) + `\p{M}` (regex Unicode)
export const norm = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim();

// [wordOverlap]: proporción de palabras esperadas presentes en lo dicho/escrito (dictado y speaking toleran pequeños fallos del reconocimiento)
export function wordOverlap(expected: string, got: string): number {
  const want = norm(expected).split(' ').filter(Boolean);
  const have = new Set(norm(got).split(' ').filter(Boolean)); // `Set` (ES2015): búsqueda O(1)
  return want.length ? want.filter((w) => have.has(w)).length / want.length : 0;
}

export const OVERLAP_OK = 0.8; // ponytail: umbral fijo 80 %; si hay quejas, hacerlo configurable por examen

// [isCorrectLocal]: true/false para MC, V/F, completar, listening, dictado y speaking (la abierta va a la IA)
export function isCorrectLocal(type: QuestionType, correct: string, user: string): boolean {
  if (type === QuestionType.DICTATION || type === QuestionType.SPEAKING) return wordOverlap(correct, user) >= OVERLAP_OK;
  if (type === QuestionType.FILL_BLANK || type === QuestionType.LISTENING)
    return correct.split('|').some((alt) => !!norm(alt) && norm(alt) === norm(user)); // «|»: variantes aceptadas («don't|do not»)
  return correct.trim().toLowerCase() === user.trim().toLowerCase(); // MC/TF: coincidencia exacta (comportamiento anterior)
}
