// [ProfilePicture · 2026-11-26]: avatar humanoide (SVG) + foto del perfil (iniciales · avatar · foto) SIN dependencias de servidor
//   (antes vivía en AvatarCard junto a la Server Action → el resumen RSC y los tests arrastraban next/cache) | [Patrón]: Presentational Components | [Principio]: SRP + DRY
import type { ProfilePicture } from "@/lib/profile-api";

// `type` (TS union literal): accesorios posibles del avatar
export type Accessory = "none" | "glasses" | "headphones" | "cap" | "vr";

// `interface` (TS): configuración serializable del avatar (se guarda como JSON)
export interface AvatarConfig {
  skinColor: string;
  eyeColor: string;
  hairColor: string;
  clothesColor: string;
  accessory: Accessory;
  profilePicture?: ProfilePicture; // [2026-11-26]: qué se muestra como foto del perfil (iniciales · avatar · foto)
}

export const PRIMARY = "#6366F1"; // Índigo de marca (gorra / visor VR)
export const PRIMARY_DARK = "#4F46E5";

// ── Avatar SVG (mismas formas que el original) ──
// [2026-11-25]: exportado → el Dashboard muestra el MISMO avatar del alumno (guardado en la BD)
export function HumanoidAvatar({ config, className = "h-[145px] w-[88px]" }: { config: AvatarConfig; className?: string }) {
  const armStyle = { animation: "nl-arm-bob 2.2s infinite" }; // Keyframes definidos en globals.css (se desactiva con prefers-reduced-motion)
  return (
    <svg viewBox="0 0 100 165" className={className} style={{ filter: `drop-shadow(0 0 8px ${PRIMARY}33)` }} aria-hidden>
      {/* Cabeza + cabello */}
      <circle cx="50" cy="38" r="22" fill={config.skinColor} stroke={config.skinColor} strokeWidth="1.5" />
      <path d="M28 34 Q30 14 50 12 Q70 14 72 34 Q70 20 50 18 Q30 20 28 34 Z" fill={config.hairColor} />

      {/* Accesorio: gorra */}
      {config.accessory === "cap" && (
        <g>
          <ellipse cx="50" cy="22" rx="24" ry="8" fill={PRIMARY} />
          <path d="M26 22 Q26 10 50 8 Q74 10 74 22" fill={PRIMARY} />
          <rect x="26" y="20" width="48" height="6" rx="2" fill={PRIMARY_DARK} />
        </g>
      )}

      {/* Accesorio: casco VR (oculta los ojos) */}
      {config.accessory === "vr" && (
        <g>
          <rect x="30" y="26" width="40" height="20" rx="5" fill="#1A1A2E" stroke="#333" strokeWidth="1" />
          <rect x="32" y="28" width="36" height="16" rx="4" fill="#2A2A4E" />
          <line x1="50" y1="28" x2="50" y2="44" stroke="#444" strokeWidth="1" />
          <circle cx="42" cy="36" r="5" fill={PRIMARY} opacity="0.6" />
          <circle cx="58" cy="36" r="5" fill={PRIMARY} opacity="0.6" />
        </g>
      )}

      {config.accessory !== "vr" && (
        <>
          <circle cx="43" cy="36" r="3.5" fill={config.eyeColor} />
          <circle cx="57" cy="36" r="3.5" fill={config.eyeColor} />
        </>
      )}

      {/* Boca, cuello y cuerpo */}
      <path d="M44 48 Q50 53 56 48" fill="none" stroke="#7C3F1E" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="46" y="58" width="8" height="10" rx="3" fill={config.skinColor} />
      <path
        d="M30 76 Q28 98 29 112 L44 112 L45 90 L50 96 L55 90 L56 112 L71 112 Q72 98 70 76 Q61 68 50 67 Q39 68 30 76 Z"
        fill={config.clothesColor}
        stroke={config.clothesColor}
        strokeWidth="1"
      />

      {/* Brazos animados (desfase de 0.4s en el derecho) */}
      <path style={armStyle} d="M30 78 Q20 88 21 100 L27 99 Q27 88 35 80 Z" fill={config.clothesColor} />
      <path style={{ ...armStyle, animationDelay: "0.4s" }} d="M70 78 Q80 88 79 100 L73 99 Q73 88 65 80 Z" fill={config.clothesColor} />

      {/* Piernas */}
      <path d="M44 112 L42 148 L48 148 L50 128 L52 148 L58 148 L56 112 Z" fill="#1A1A2E" stroke="#333" strokeWidth="1" />

      {/* Accesorio: gafas */}
      {config.accessory === "glasses" && (
        <g>
          <rect x="37" y="30" width="26" height="10" rx="5" fill="#333" opacity="0.8" />
          <circle cx="43" cy="35" r="5" fill="none" stroke="#aaa" strokeWidth="1.5" />
          <circle cx="57" cy="35" r="5" fill="none" stroke="#aaa" strokeWidth="1.5" />
          <line x1="48" y1="35" x2="52" y2="35" stroke="#aaa" strokeWidth="1" />
        </g>
      )}

      {/* Accesorio: audífonos */}
      {config.accessory === "headphones" && (
        <g>
          <ellipse cx="24" cy="38" rx="4" ry="6" fill="#444" />
          <ellipse cx="76" cy="38" rx="4" ry="6" fill="#444" />
          <path d="M24 32 Q24 18 50 16 Q76 18 76 32" fill="none" stroke="#333" strokeWidth="3" />
        </g>
      )}
    </svg>
  );
}

// [ProfilePictureView · 2026-11-26]: pinta la foto del perfil elegida (foto → <img>, avatar → SVG, si no → iniciales)
// [Patrón]: Strategy por `kind` | [Principio]: DRY (resumen del perfil y tarjeta del avatar) | [Paradigma]: Declarativo
export function ProfilePictureView({ kind, photo, config, initials, className = "size-16" }: { kind?: ProfilePicture; photo?: string | null; config?: AvatarConfig | null; initials: string; className?: string }) {
  if (kind === "photo" && photo) {
    // eslint-disable-next-line @next/next/no-img-element -- data URL propia: next/image no optimiza data URLs
    return <img src={photo} alt="" className={`${className} shrink-0 rounded-full object-cover`} />;
  }
  if (kind === "avatar" && config) {
    return (
      <span aria-hidden className={`${className} grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#1E1B4B]`}>
        <HumanoidAvatar config={config} className="h-[160%] w-auto translate-y-[22%]" />
      </span>
    );
  }
  return <span aria-hidden className={`${className} grid shrink-0 place-items-center rounded-full bg-gradient-brand text-xl font-extrabold text-white`}>{initials}</span>;
}

