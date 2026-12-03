// [Value Object · avatar-achievements · 2026-11-25 · pedido del usuario «ligar accesorios del avatar a logros reales»]: cada accesorio se desbloquea con EVIDENCIA de la BD
//   (certificados emitidos, lecturas terminadas, Listening validado por un docente) → gamificación sin datos inventados
// [Patrón]: Specification (una regla por accesorio) + Lookup Table | [Principio]: SSOT (perfil, PATCH y vista usan la misma tabla) + OCP (accesorio nuevo = una fila)
// [Paradigma]: Funcional (funciones puras, testeadas)

export const AVATAR_ACCESSORIES = ['none', 'glasses', 'headphones', 'cap', 'vr'] as const;
export type AvatarAccessory = (typeof AVATAR_ACCESSORIES)[number];

// [AvatarStats]: lo que la consulta lee de la BD para un usuario
export interface AvatarStats {
  certificates: number; // Certificados emitidos (no revocados)
  topCertificateLevel: string | null; // Banda MCER más alta certificada (A1…C2)
  readingsFinished: number; // Lecturas terminadas (reading_progress.finished)
  listeningB1: boolean; // Hay un Listening VALIDADO con EAD ≥ 140 (inicio de B1)
}

// [AvatarUnlock]: estado de un accesorio para la UI (bloqueado → explica qué logro falta)
export interface AvatarUnlock {
  accessory: AvatarAccessory;
  unlocked: boolean;
  requirement: string; // Qué hay que lograr (español)
}

// `Record<AvatarAccessory, …>` (TS): una regla por accesorio, el compilador exige todas
const RULES: Readonly<Record<AvatarAccessory, { requirement: string; met: (s: AvatarStats) => boolean }>> = {
  none: { requirement: 'Disponible siempre', met: () => true },
  cap: { requirement: 'Obtén tu primer certificado', met: (s) => s.certificates >= 1 },
  glasses: { requirement: 'Termina 10 lecturas', met: (s) => s.readingsFinished >= 10 },
  headphones: { requirement: 'Aprueba Listening B1 (validado por un docente)', met: (s) => s.listeningB1 },
  vr: { requirement: 'Certifica un nivel C1 o C2', met: (s) => /^C[12]$/.test(s.topCertificateLevel ?? '') },
};

// [avatarUnlocks]: estado de todos los accesorios | Función pura
export const avatarUnlocks = (s: AvatarStats): AvatarUnlock[] =>
  AVATAR_ACCESSORIES.map((accessory) => ({ accessory, unlocked: RULES[accessory].met(s), requirement: RULES[accessory].requirement }));

// [isUnlocked]: ¿puede usar este accesorio? | Función pura
export const isUnlocked = (accessory: string, s: AvatarStats): boolean =>
  (AVATAR_ACCESSORIES as readonly string[]).includes(accessory) && RULES[accessory as AvatarAccessory].met(s);
