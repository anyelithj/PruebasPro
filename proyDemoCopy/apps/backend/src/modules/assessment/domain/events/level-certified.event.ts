// [Evento de dominio · 2026-11-26 · RF-159]: convocatoria de nivel con las 4 destrezas validadas ≥ inicio del nivel → Certificates emite el certificado de nivel
//   (PDF, SHA-256, anclaje en Sepolia y verificación pública) con el desglose por destreza | [Patrón]: Domain Event + Observer (EventEmitter2) | [Principio]: bajo acoplamiento (Assessment no conoce Certificates)
export const LEVEL_CERTIFIED_EVENT = 'assessment.level-certified';

// [SkillBreakdown]: una fila del desglose (igual en el PDF, la verificación pública y «Mis certificados»)
export interface SkillBreakdown {
  skill: 'reading' | 'listening' | 'writing' | 'speaking';
  ead: number;
  percent: number | null;
  band: string | null;
  grade: string | null; // A · B · C (null = por debajo del inicio de la banda)
}

export interface LevelCertifiedEvent {
  userId: string;
  sittingId: string;
  language: string;
  level: string;
  globalEad: number;
  skills: SkillBreakdown[];
}
