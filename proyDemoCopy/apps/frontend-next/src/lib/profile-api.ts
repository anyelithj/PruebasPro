import { apiFetch } from "./api-client";
import { getCurrentAccessToken } from "./auth";
import type { SocialUrlField } from "@/types/profile"; // [2026-10-28]: linkedinUrl/twitterUrl/spotifyUrl/youtubeUrl

export type ProfileData = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  section: string | null;
  bio: string | null; // [2026-10-23]: preferencias del perfil guardadas en BD
  phone: string | null; // [2026-10-24]
  timezone: string | null;
  preferredLanguage: string | null;
  enrolledCourses: number; // Cursos con acceso
  level: string | null; // Nivel MCER (A1…C2) o null
  isActive: boolean;
  createdAt: string;
  avatarConfig?: AvatarConfigData | null; // [2026-11-25]: avatar guardado en la BD (null = por defecto)
  profilePhoto?: string | null; // [2026-11-26]: foto del perfil (data URL) · solo la recibe su dueño
} & Partial<Record<SocialUrlField, string | null>>;

// [AvatarConfigData · 2026-11-25]: espejo de UpdateAvatarDto de NestJS (colores #RRGGBB + accesorio)
export type AvatarConfigData = { skinColor: string; eyeColor: string; hairColor: string; clothesColor: string; accessory: "none" | "glasses" | "headphones" | "cap" | "vr"; showOnCredential?: boolean; profilePicture?: ProfilePicture };
// [ProfilePicture · 2026-11-26]: qué se muestra como foto del perfil | `type` (TS union literal)
export type ProfilePicture = "initials" | "avatar" | "photo";
// [AvatarUnlock · 2026-11-25]: accesorio + si ya se ganó + qué logro falta (espejo de avatar-achievements.vo de NestJS)
export type AvatarUnlock = { accessory: AvatarConfigData["accessory"]; unlocked: boolean; requirement: string };

// [getMyAvatarUnlocks · 2026-11-25]: GET /profile/me/avatar → accesorios desbloqueados por logros reales (certificados, lecturas, Listening validado)
export async function getMyAvatarUnlocks(): Promise<AvatarUnlock[]> {
  const token = await getCurrentAccessToken();
  return (await apiFetch<{ unlocks: AvatarUnlock[] }>("/profile/me/avatar", { bearer: token ?? undefined })).unlocks;
}

// [saveMyAvatar · 2026-11-25]: PATCH /profile/me/avatar → el avatar queda en la BD (acompaña al usuario en cualquier equipo) | [Patrón]: Facade
export async function saveMyAvatar(config: AvatarConfigData & { photo?: string }): Promise<void> {
  const token = await getCurrentAccessToken();
  await apiFetch("/profile/me/avatar", { method: "PATCH", body: config, bearer: token ?? undefined });
} // [2026-10-28]: redes sociales (null = sin configurar) | `Partial`: backend anterior sin los campos

export async function getMyProfile(): Promise<ProfileData> {
  const token = await getCurrentAccessToken();
  return apiFetch<ProfileData>("/profile/me", {
    bearer: token ?? undefined,
  });
}

export type UpdateProfileInput = {
  firstName?: string;
  lastName?: string;
  section?: string;
  bio?: string;
  phone?: string;
  timezone?: string;
  preferredLanguage?: string;
} & Partial<Record<SocialUrlField, string>>; // [2026-10-28]: "" = borrar el enlace (igual que bio/teléfono)

export async function updateMyProfile(input: UpdateProfileInput): Promise<ProfileData> {
  const token = await getCurrentAccessToken();
  return apiFetch<ProfileData>("/profile/me", {
    method: "PATCH",
    body: input,
    bearer: token ?? undefined,
  });
}

// [changeMyPassword · 2026-10-23]: POST /profile/me/password (verifica la actual en el backend) | [Patrón]: Facade
export async function changeMyPassword(currentPassword: string, newPassword: string): Promise<void> {
  const token = await getCurrentAccessToken();
  await apiFetch("/profile/me/password", {
    method: "POST",
    body: { currentPassword, newPassword },
    bearer: token ?? undefined,
  });
}

// [getTwoFactor · 2026-11-16]: GET /auth/2fa → estado del segundo factor del usuario actual | [Patrón]: Facade
export async function getTwoFactor(): Promise<{ enabled: boolean }> {
  const token = await getCurrentAccessToken();
  return apiFetch<{ enabled: boolean }>("/auth/2fa", { bearer: token ?? undefined });
}

// [setTwoFactor · 2026-11-16]: PATCH /auth/2fa (NestJS exige la contraseña actual) | [Seguridad]: reautenticación
export async function setTwoFactor(enabled: boolean, password: string): Promise<{ enabled: boolean }> {
  const token = await getCurrentAccessToken();
  return apiFetch<{ enabled: boolean }>("/auth/2fa", {
    method: "PATCH",
    body: { enabled, password },
    bearer: token ?? undefined,
  });
}

// [getMyProgress · 2026-11-26 · diseño 36]: GET /profile/me/progress → indicadores del alumno calculados en NestJS con datos de la BD | [Patrón]: Facade
export interface MyProgress {
  assimilation: { mine: number; platform: number; deltaPct: number } | null;
  speech: { wordsPerMinute: number; pausesPerAttempt: number; attempts: number } | null;
  lexical: { consolidated: number; studying: number };
  skills: Array<{ skill: string; ead: number | null; percent: number | null; band: string | null; grade: string | null; level: string; status: string }>;
  levels: Array<{ level: string; courses: number; hours: number; hoursDone: number; progress: number; completed: number; certified: boolean }>;
  badges: { total: number; recent: Array<{ code: string; title: string; unlockedAt: string }> };
}
export async function getMyProgress(): Promise<MyProgress> {
  const token = await getCurrentAccessToken();
  return apiFetch<MyProgress>("/profile/me/progress", { bearer: token ?? undefined });
}
