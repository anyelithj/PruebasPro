import type { Metadata } from "next"; // [Next.js]: tipo de la Metadata API (SEO) | `import type` (TS): se borra al compilar
import Link from "next/link"; // [Next.js]: navegación cliente con prefetch
import { redirect } from "next/navigation"; // [Next.js]: redirección server-side (lanza y corta el render)
import { getMyAvatarUnlocks, getMyProfile, getTwoFactor, type ProfileData } from "@/lib/profile-api"; // [Facade]: GET /profile/me con cookie httpOnly
import { getLocale, getServerDictionary } from "@/lib/i18n-server";
import { apiFetch } from "@/lib/api-client";
import { getCurrentAccessToken } from "@/lib/auth";
import { ProfileOverview } from "./ProfileOverview"; // [2026-11-22 · diseño 1.1]: resumen, información de la cuenta y actividad ENCIMA de los formularios
import { toPortalRole } from "@/components/portal/portal-role";
import { ProfileEditForm } from "./ProfileEditForm"; // [Presentational]: tarjeta de datos personales
import { AvatarCard } from "./AvatarCard"; // [Presentational]: tarjeta del avatar
import { ChangePasswordForm } from "./ChangePasswordForm"; // [Presentational]: cambio de contraseña (2026-10-23)
import { TwoFactorCard } from "./TwoFactorCard"; // [Presentational]: verificación en dos pasos (2026-11-16)
// [Página /profile/edit]: "Mi Perfil" de NeuroLearning — datos personales (izq.) + avatar (der.) | [Patrón]: Container/Presentational | [Principio]: SRP | [Paradigma]: RSC + Server Fetch

// `export const metadata` (Next.js): título/descr. para la pestaña; noindex porque es privada | [SEO]
export const metadata: Metadata = {
  title: "Mi perfil",
  description: "Datos personales y personalización del avatar.",
  robots: { index: false, follow: false },
};

// `export const dynamic` (Next.js): render por petición, depende de la sesión del usuario
export const dynamic = "force-dynamic";

// `export default async function` (React Server Component): corre en el servidor y puede usar await
export default async function ProfileEditPage() {
  let profile: ProfileData; // `let` (ES2015): se asigna dentro del try
  try {
    profile = await getMyProfile(); // `await` (ES2017): espera la respuesta del backend NestJS
  } catch {
    redirect("/login?from=/profile/edit"); // [Fail-safe]: sesión inválida → login y volver aquí
  }
  const t = await getServerDictionary();
  // [2FA · 2026-11-16]: si el backend falla se muestra «desactivada» (fail-soft); el cambio real siempre lo valida NestJS | `.catch` (Promise)
  // [2026-11-22]: 2FA, certificados propios (GET /certificates/me → { items }) e idioma en paralelo | `Promise.all` (ES2015) · cada uno fail-soft
  const [twoFactor, certs, locale, unlocks] = await Promise.all([
    getTwoFactor().catch(() => ({ enabled: false })),
    getCurrentAccessToken().then((b) => apiFetch<{ items: unknown[] }>("/certificates/me", { bearer: b ?? undefined })).catch(() => null),
    getLocale(),
    getMyAvatarUnlocks().catch(() => []), // [2026-11-25]: accesorios ganados por logros (sin datos → todos según el backend al guardar)
  ]);
  const roleLabel = t.roles[toPortalRole(profile.role)]; // USER/TEACHER/ADMIN → "Estudiante"/"Docente"/…

  return (
    // [Semántica]: <section> (el <main> ya lo pone el layout del portal) | fade-in: animación de entrada del original
    <section className="fade-in w-full space-y-5 py-4" aria-labelledby="profile-title">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 id="profile-title" className="title-page">
            {t.profile.title}
          </h1>
          <p className="mt-1 text-muted-foreground">{t.profile.intro}</p>
        </div>
        <Link
          href="/profile"
          className="btn btn-outline self-start"
        >
          {t.profile.viewProgress}
        </Link>
      </header>

      {/* [Resumen · 2026-11-22 · diseño 1.1]: lo que faltaba de la plantilla; los formularios de abajo no cambian */}
      <ProfileOverview profile={profile} roleLabel={roleLabel} twoFactor={twoFactor.enabled} certificates={certs ? certs.items.length : null} t={t} locale={locale} />

      {/* [Responsive]: 1 columna en móvil/tablet, 2 columnas desde lg (igual al original) */}
      {/* [2026-11-25 · pedido del usuario]: MISMA rejilla 2/3 + 1/3 que el resumen de arriba → «Avatar del usuario» queda con el ancho exacto de «Información de la cuenta» */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ProfileEditForm
          firstName={profile.firstName}
          lastName={profile.lastName}
          email={profile.email}
          roleLabel={roleLabel}
          section={profile.section}
          phone={profile.phone}
          isStudent={profile.role === "USER"} // [Regla de negocio]: sección, cursos y nivel solo aplican a estudiantes
          bio={profile.bio}
          timezone={profile.timezone}
          preferredLanguage={profile.preferredLanguage}
          social={profile} // [2026-10-28]: linkedinUrl/twitterUrl/spotifyUrl/youtubeUrl (el form solo lee esas claves)
          enrolledCourses={profile.enrolledCourses}
          level={profile.level}
          picture={{ kind: profile.avatarConfig?.profilePicture, photo: profile.profilePhoto ?? null, config: profile.avatarConfig ?? null }} // [2026-11-27]
        />
        {/* [2026-11-26 · pedido del usuario]: columna derecha = solo «Avatar del usuario» (estirada a la altura de la fila) · debajo, a todo el ancho,
            «Cambiar contraseña» y luego «Verificación en dos pasos (2FA)» */}
        <AvatarCard
          storageKey={`profile-avatar:${profile.id}`}
          badge={roleLabel}
          initial={profile.avatarConfig ?? undefined}
          unlocks={unlocks}
          photo={profile.profilePhoto ?? null}
          initials={`${profile.firstName[0] ?? ""}${profile.lastName[0] ?? ""}`.toUpperCase()}
        />
        <div className="lg:col-span-2">
          <ChangePasswordForm />
        </div>
        <div className="lg:col-span-2">
          <TwoFactorCard initialEnabled={twoFactor.enabled} />
        </div>
      </div>
    </section>
  );
}
