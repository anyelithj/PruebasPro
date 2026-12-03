import Link from "next/link";
import { Award, BadgeCheck, BookOpen, CalendarDays, CircleHelp, GraduationCap, Mail, Phone, ShieldCheck, ShieldOff } from "lucide-react"; // Iconos SVG decorativos (el texto ya nombra cada dato)
import { fmt, type Dictionary } from "@aula/shared-i18n";
import { levelTint } from "@/lib/level-tint";
import type { ProfileData } from "@/lib/profile-api";
import { ExportProfileButton } from "./ExportProfileButton";
import { ProfilePictureView } from "./ProfilePicture"; // [2026-11-26]: foto del perfil = iniciales, avatar o foto (Client Component reutilizado)
// [ProfileOverview · 2026-11-22 · diseño 1.1_mi_perfil_ver_detalle]: lo que faltaba de la plantilla ENCIMA de los formularios (que no cambian)
//   cabecera con chips (idioma de la interfaz · nivel MCER · estado) · «Datos de mi perfil» (resumen de solo lectura) · «Información de la cuenta» (estado, miembro desde + antigüedad, 2FA)
//   · «Mi actividad académica» (cursos, nivel, certificados) · «Exportar datos del perfil» y «Centro de ayuda»
// [Datos]: SOLO GET /profile/me, GET /auth/2fa y GET /certificates/me (nada inventado: sin IP, dispositivos ni métricas que la BD no guarda)
// [Patrón]: Presentational (RSC) | [Principio]: SRP + DRY (diccionario @aula/shared-i18n, levelTint) | [Paradigma]: Declarativo | [A11y]: <dl> para pares dato/valor, un <h2> por bloque, estado en texto

export interface ProfileOverviewProps {
  profile: ProfileData;
  roleLabel: string;
  twoFactor: boolean;
  certificates: number | null; // null = el servicio no respondió → se muestra «—»
  t: Dictionary;
  locale: string;
}

// [seniority]: meses desde el alta → «2 año(s) · 6 mes(es)» | Función pura
export function seniority(since: Date, t: Dictionary["profile"], now = new Date()): string {
  const total = Math.max(0, (now.getFullYear() - since.getFullYear()) * 12 + now.getMonth() - since.getMonth());
  const [y, m] = [Math.floor(total / 12), total % 12];
  return [y && fmt(t.years, { n: y }), (m || !y) && fmt(t.months, { n: m })].filter(Boolean).join(" · ");
}

export function ProfileOverview({ profile, roleLabel, twoFactor, certificates, t, locale }: ProfileOverviewProps) {
  const p = t.profile;
  const name = `${profile.firstName} ${profile.lastName}`.trim();
  const initials = `${profile.firstName[0] ?? ""}${profile.lastName[0] ?? ""}`.toUpperCase();
  const since = new Date(profile.createdAt);
  const lang = profile.preferredLanguage ?? locale;
  const langName = t.languageNames[lang] ?? lang.toUpperCase();

  return (
    <>
      {/* ── Cabecera: nombre + chips (plantilla 1.1) ── */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge bg-muted text-foreground"><span className="font-mono text-[10px] font-bold">{lang.toUpperCase()}</span> {langName}</span>
        {profile.level && (
          <span className="badge text-white" style={{ ...levelTint(profile.level), background: "var(--lvl)" }}>
            <GraduationCap aria-hidden className="size-3.5" /> {profile.level}
          </span>
        )}
        <span className={`badge ${profile.isActive ? "bg-tone-brand-soft text-tone-brand" : "bg-tone-danger-soft text-tone-danger"}`}>
          <BadgeCheck aria-hidden className="size-3.5" /> {profile.isActive ? p.accountActive : p.accountInactive}
        </span>
      </div>

      {/* [2026-11-26 · pedido del usuario]: items-stretch → «Información de la cuenta» con la MISMA altura que «Datos de mi perfil» (CSS Grid) */}
      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* ── Datos de mi perfil (solo lectura) + actividad ── */}
        <section aria-labelledby="overview-h" className="surface space-y-5 p-5 sm:p-6">
          <div>
            <h2 id="overview-h" className="title-section">{p.summaryTitle}</h2>
            <p className="type-meta text-muted-foreground">{p.summaryIntro}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-muted/50 p-4">
            {/* [2026-11-26 · pedido del usuario]: en lugar de solo las iniciales, la foto o el avatar que el alumno eligió en «Avatar del usuario» */}
            <ProfilePictureView kind={profile.avatarConfig?.profilePicture} photo={profile.profilePhoto} config={profile.avatarConfig} initials={initials} />
            <div className="min-w-0 space-y-1">
              <p className="text-lg font-bold">{name}</p>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><Mail aria-hidden className="size-4" /> {profile.email}</p>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className="badge bg-tone-brand-soft text-tone-brand">{roleLabel}</span>
                {profile.section && <span className="text-muted-foreground">{profile.section}</span>}
                {profile.phone && <span className="inline-flex items-center gap-1 text-muted-foreground"><Phone aria-hidden className="size-3.5" /> {profile.phone}</span>}
              </p>
            </div>
          </div>

          {/* [Actividad académica]: tres datos reales (cursos con acceso, nivel MCER y certificados) */}
          <div>
            <h3 className="title-card mb-3">{p.activityTitle}</h3>
            <dl className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border p-4">
                <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground"><BookOpen aria-hidden className="size-4" /> {p.enrolledCourses}</dt>
                <dd className="mt-1 text-2xl font-extrabold">{profile.enrolledCourses}</dd>
              </div>
              <div className="rounded-xl border border-border p-4">
                <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground"><GraduationCap aria-hidden className="size-4" /> {p.level}</dt>
                <dd className="mt-1 text-2xl font-extrabold">{profile.level ?? <span className="text-base font-semibold text-muted-foreground">{p.noLevel}</span>}</dd>
              </div>
              <div className="rounded-xl border border-border p-4">
                <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground"><Award aria-hidden className="size-4" /> {p.certificates}</dt>
                <dd className="mt-1 text-2xl font-extrabold">{certificates ?? "—"}</dd>
              </div>
            </dl>
          </div>
          <ExportProfileButton label={p.exportData} data={{ ...profile, profilePhoto: undefined, role: roleLabel }} />
        </section>

        {/* ── Información de la cuenta (plantilla 1.1, columna derecha) ── */}
        <aside aria-labelledby="account-h" className="surface space-y-5 p-5 sm:p-6">
          <h2 id="account-h" className="title-section">{p.accountTitle}</h2>
          <p className={`flex items-center justify-between gap-2 rounded-xl p-3 text-sm font-semibold ${profile.isActive ? "bg-tone-brand-soft text-tone-brand" : "bg-tone-danger-soft text-tone-danger"}`}>
            {p.accountStatus}: {profile.isActive ? p.accountActive : p.accountInactive}
            <BadgeCheck aria-hidden className="size-5" />
          </p>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{p.memberSince}</dt>
              <dd className="mt-1 flex items-center gap-2 font-semibold">
                <CalendarDays aria-hidden className="size-4" />
                {/* `Intl.DateTimeFormat` (ECMA-402): fecha larga en el idioma activo */}
                <time dateTime={profile.createdAt}>{new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(since)}</time>
              </dd>
              <dd className="type-meta text-muted-foreground">{fmt(p.seniority, { value: seniority(since, p) })}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{p.twoFactorTitle}</dt>
              <dd className="mt-1 flex items-center gap-2 font-semibold">
                {twoFactor ? <ShieldCheck aria-hidden className="size-4 text-tone-brand" /> : <ShieldOff aria-hidden className="size-4 text-muted-foreground" />}
                {twoFactor ? p.twoFactorOn : p.twoFactorOff}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{p.interfaceLanguage}</dt>
              <dd className="mt-1 font-semibold">{langName}</dd>
            </div>
          </dl>
          <Link href="/ayuda/faq" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            <CircleHelp aria-hidden className="size-4" /> {p.helpCenter}
          </Link>
        </aside>
      </div>
    </>
  );
}
