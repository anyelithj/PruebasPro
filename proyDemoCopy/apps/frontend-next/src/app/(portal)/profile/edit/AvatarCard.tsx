"use client"; // [Next.js]: Client Component → selección interactiva y persistencia en localStorage
import { useEffect, useState, useTransition } from "react";
import { saveAvatarAction } from "./actions"; // [2026-11-25]: guardar el avatar en la BD
import type { AvatarUnlock } from "@/lib/profile-api";
// [2026-11-26]: SVG del avatar y foto del perfil en su propio módulo (sin Server Actions) → el resumen del perfil (RSC) y los tests lo importan sin arrastrar next/cache
import { HumanoidAvatar, PRIMARY, ProfilePictureView, type Accessory, type AvatarConfig } from "./ProfilePicture";
export { HumanoidAvatar, ProfilePictureView, type AvatarConfig } from "./ProfilePicture"; // Re-export: Dashboard, Ranking y Leaderboard ya importan desde aquí
import { useLocalStorage } from "@/hooks/useLocalStorage"; // [Custom Hook existente]: estado persistido y sincronizado entre pestañas | [Principio]: DRY
import { usePreferences } from "@/components/layout/PreferencesProvider";
// [AvatarCard]: personalización del avatar humanoide (réplica de NeuroLearning) | [Patrón]: Presentational + Custom Hook (persistencia) + Composite (ColorSelector/OptionSelect) | [Principio]: SRP | [Paradigma]: Declarativo

// `{ color, key }`: `key` = clave de traducción en t.profile.options | `as const` (TS): tuplas inmutables
const EYE_COLORS = [
  { color: "#6366F1", key: "violet" }, // Violeta de marca (antes azul en el original)
  { color: "#1A8A9A", key: "cyan" },
  { color: "#22C55E", key: "green" },
  { color: "#F59E0B", key: "amber" },
  { color: "#FF6B6B", key: "red" },
  { color: "#6B7280", key: "gray" },
] as const;

const SKIN_COLORS = [
  { color: "#FDBCB4", key: "light" },
  { color: "#D4956A", key: "mediumLight" },
  { color: "#A0623A", key: "medium" },
  { color: "#7C3F1E", key: "dark" },
  { color: "#4A2010", key: "veryDark" },
] as const;

const HAIR_OPTIONS = [
  { value: "#4A2010", key: "darkStraight" },
  { value: "#8B4513", key: "brown" },
  { value: "#D4A017", key: "blond" },
  { value: "#FF6B6B", key: "red" },
  { value: "#6B7280", key: "grayHair" },
  { value: "#1A1A1A", key: "black" },
] as const;

const CLOTHES_OPTIONS = [
  { value: "#8B5CF6", key: "casual" }, // Violeta de marca
  { value: "#007BFF", key: "academic" },
  { value: "#28A745", key: "sport" },
  { value: "#6B7280", key: "formal" },
  { value: "#E83E8C", key: "creative" },
] as const;

// [Muestras · 2026-11-26]: cabello y ropa con la forma { color, key } del ColorSelector | `map` (ES5) → sin duplicar la lista
const HAIR_SWATCHES = HAIR_OPTIONS.map((o) => ({ color: o.value, key: o.key }));
const CLOTHES_SWATCHES = CLOTHES_OPTIONS.map((o) => ({ color: o.value, key: o.key }));

const ACCESSORY_OPTIONS = [
  { value: "none", key: "none" },
  { value: "glasses", key: "glasses" },
  { value: "headphones", key: "headphones" },
  { value: "cap", key: "cap" },
  { value: "vr", key: "vr" },
] as const;

// [Config por defecto]: `Object.freeze` (JS) → inmutable; referencia estable para useLocalStorage
const DEFAULT_AVATAR: AvatarConfig = Object.freeze({
  skinColor: "#D4956A",
  eyeColor: "#6366F1",
  hairColor: "#4A2010",
  clothesColor: "#8B5CF6",
  accessory: "none",
});

// [ColorSelector]: grupo de radios visuales (círculos de color) | [WAI-ARIA]: role="radiogroup" + aria-checked → navegable y anunciado
function ColorSelector({
  label,
  colors,
  selected,
  onChange,
  labelFor,
}: {
  label: string;
  colors: ReadonlyArray<{ color: string; key: string }>;
  selected: string;
  onChange: (color: string) => void;
  labelFor: (key: string) => string; // Traduce la clave de la opción
}) {
  return (
    <div role="radiogroup" aria-label={label}>
      <div className="mb-[5px] text-[10px] font-bold uppercase text-muted-foreground">{label}</div>
      <div className="flex flex-wrap gap-[5px]">
        {colors.map((opt) => {
          const isSelected = selected === opt.color;
          return (
            <button
              key={opt.color}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={labelFor(opt.key)}
              title={labelFor(opt.key)}
              onClick={() => onChange(opt.color)}
              className="size-[22px] cursor-pointer rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
              style={{
                background: opt.color,
                border: `2px solid ${isSelected ? opt.color : "var(--nl-brd)"}`,
                boxShadow: isSelected ? `0 0 5px ${opt.color}` : "none",
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

// [OptionSelect]: <select> nativo etiquetado | `<T extends string>` (TS Generics): tipa el valor devuelto | [Principio]: DRY (3 selects iguales)
function OptionSelect<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  labelFor,
  locked,
}: {
  id: string;
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; key: string }>;
  onChange: (value: T) => void;
  labelFor: (key: string) => string;
  locked?: ReadonlyMap<string, string>; // [2026-11-25]: opciones bloqueadas por logro → `disabled` + 🔒
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[10px] font-bold uppercase text-muted-foreground">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)} // `as T` (TS): el valor proviene de nuestras propias opciones
        className="control w-full bg-muted"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={locked?.has(opt.value) && opt.value !== value}>
            {locked?.has(opt.value) ? "🔒 " : ""}{labelFor(opt.key)}
          </option>
        ))}
      </select>
    </div>
  );
}

// [PICTURE_OPTIONS · 2026-11-26 · pedido del usuario]: foto del perfil = iniciales, avatar o foto subida | `as const` (TS)
const PICTURE_OPTIONS = [
  { value: "initials", label: "Iniciales" },
  { value: "avatar", label: "Mi avatar" },
  { value: "photo", label: "Mi foto" },
] as const;

// [resizePhoto · 2026-11-26]: recorta al centro y reduce a 256×256 JPEG en el navegador → data URL pequeña (≈ 20–40 kB) para la BD
// `createImageBitmap` + `<canvas>` (Web APIs) · `toDataURL` (HTMLCanvasElement) | [Paradigma]: asíncrono (Promise) | [Principio]: SRP
async function resizePhoto(file: File, size = 256): Promise<string> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height); // Cuadrado central
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")?.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  bmp.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

// `export function`: tarjeta derecha del perfil | `storageKey` incluye el id del usuario → cada cuenta tiene su avatar en el navegador
// [2026-11-25 · pedido del usuario]: `initial` = avatar guardado en la BD (manda sobre el navegador) · «Guardar avatar» lo persiste con la Server Action
// [2026-11-25]: `unlocks` = accesorios ganados con logros reales (BD) → los bloqueados salen deshabilitados con el logro que falta
// [2026-11-26]: `photo` = foto del perfil guardada · `initials` = respaldo cuando no hay foto ni avatar elegido
export function AvatarCard({ storageKey, badge, initial, unlocks = [], photo: savedPhoto = null, initials = "" }: { storageKey: string; badge: string; initial?: AvatarConfig; unlocks?: ReadonlyArray<AvatarUnlock>; photo?: string | null; initials?: string }) {
  const { t } = usePreferences();
  const p = t.profile;
  const labelFor = (key: string) => p.options[key] ?? key; // `??` (ES2020): clave sin traducción → la clave cruda
  const [config, setConfig] = useLocalStorage<AvatarConfig>(storageKey, initial ?? DEFAULT_AVATAR); // Copia local para la vista previa inmediata
  const [saved, setSaved] = useState(false); // Confirmación visible tras "Guardar avatar"
  const [failed, setFailed] = useState<string | false>(false);
  const [showOnCredential, setShowOnCredential] = useState(Boolean((initial as { showOnCredential?: boolean } | undefined)?.showOnCredential)); // [2026-11-25]: avatar en la credencial pública
  const [photo, setPhoto] = useState<string | null>(savedPhoto); // [2026-11-26]: foto elegida (aún sin guardar)
  const [photoChanged, setPhotoChanged] = useState(false); // Solo se envía la foto si cambió (data URL pesada)
  const locked = new Map(unlocks.filter((u) => !u.unlocked).map((u) => [u.accessory, u.requirement] as const)); // `Map` (ES2015): accesorio bloqueado → logro que falta
  const [pending, startTransition] = useTransition(); // `useTransition` (React 19): la Server Action corre sin bloquear la UI
  // `useEffect` (React): al montar, el avatar de la BD reemplaza la copia del navegador (otro equipo pudo cambiarlo)
  useEffect(() => {
    if (initial) setConfig(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // [update]: mezcla parcial inmutable | `Partial<T>` (TS) + spread (ES2018) | persiste al instante (como el original)
  const update = (patch: Partial<AvatarConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    setSaved(false);
  };

  return (
    <section aria-labelledby="avatar-title" className="surface p-[18px]">
      <h2 id="avatar-title" className="title-section mb-1">
        {p.avatarTitle}
      </h2>
      <p className="mb-3 type-meta leading-normal text-muted-foreground">{p.avatarIntro}</p>

      {/* [2026-11-26 · pedido del usuario]: la parte de abajo (Cabello · Ropa base · Accesorio · logros · credencial · foto) ocupa el 100 % del contenedor
          · arriba: vista previa + colores (ojos/piel) en fila desde 400px; abajo: selects a todo el ancho en rejilla auto-fit | [Responsive]: Tailwind grid */}
      <div className="flex flex-col items-center gap-[14px] min-[400px]:flex-row min-[400px]:items-start">
        {/* Vista previa */}
        <div className="flex shrink-0 flex-col items-center gap-[5px]">
          <div className="text-[9px] font-bold uppercase tracking-[0.4px] text-muted-foreground">{p.preview}</div>
          <div
            className="relative flex justify-center rounded-[10px] p-2.5"
            style={{ background: "#1E1B4B", border: `2px solid ${PRIMARY}44`, boxShadow: `0 0 20px ${PRIMARY}33, 0 4px 20px rgba(0,0,0,0.45)` }}
          >
            <HumanoidAvatar config={config} />
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-gradient-brand px-2 py-0.5 font-mono text-[8px] font-bold text-white">
              {badge}
            </span>
          </div>
          <div className="max-w-[88px] text-center text-[9px] leading-tight text-muted-foreground">{p.localNote}</div>
        </div>

        <div className="flex w-full min-w-0 flex-1 flex-col gap-[9px]">
          <ColorSelector label={p.eyes} colors={EYE_COLORS} selected={config.eyeColor} onChange={(c) => update({ eyeColor: c })} labelFor={labelFor} />
          <ColorSelector label={p.skin} colors={SKIN_COLORS} selected={config.skinColor} onChange={(c) => update({ skinColor: c })} labelFor={labelFor} />
          {/* [2026-11-26 · pedido del usuario «que el Cabello esté como Color de ojos y Tono de piel»]: cabello y ropa base como muestras de color (mismo ColorSelector) | [Principio]: DRY */}
          <ColorSelector label={p.hair} colors={HAIR_SWATCHES} selected={config.hairColor} onChange={(c) => update({ hairColor: c })} labelFor={labelFor} />
          <ColorSelector label={p.clothes} colors={CLOTHES_SWATCHES} selected={config.clothesColor} onChange={(c) => update({ clothesColor: c })} labelFor={labelFor} />
        </div>
      </div>

      {/* Selectores a todo el ancho: `w-full` + rejilla que reparte columnas según el espacio (auto-fit, CSS Grid) */}
      <div className="mt-[14px] flex w-full flex-col gap-[9px]">
        <div className="w-full">
          <OptionSelect<Accessory> id="avatar-accessory" label={p.accessory} value={config.accessory} options={ACCESSORY_OPTIONS} onChange={(v) => update({ accessory: v })} labelFor={labelFor} locked={locked} />
        </div>
        {/* [Logros · 2026-11-25]: qué accesorios faltan y con qué logro se ganan (datos de la BD) | lista con 🔒 + texto (no solo color) */}
        {locked.size > 0 && (
          <ul className="w-full space-y-1 rounded-lg bg-muted/60 p-2.5 text-xs text-muted-foreground" aria-label="Accesorios por desbloquear">
            {[...locked].map(([a, req]) => <li key={a}>🔒 <span className="font-semibold text-foreground">{labelFor(a)}</span>: {req}</li>)}
          </ul>
        )}
        {/* [Credencial pública · 2026-11-25]: el avatar NUNCA va en el PDF oficial; solo en la verificación pública si el alumno lo permite */}
        <label className="flex w-full items-start gap-2 rounded-lg border border-border p-2.5 text-xs font-medium">
          <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={showOnCredential} onChange={(e) => { setShowOnCredential(e.target.checked); setSaved(false); }} />
          Mostrar mi avatar en la verificación pública de mis certificados
        </label>

        {/* [Foto del perfil · 2026-11-26 · pedido del usuario]: iniciales, avatar o foto subida | `<fieldset>` + radios nativos (HTML) → accesible con teclado */}
        <fieldset className="w-full rounded-lg border border-border p-2.5">
          <legend className="px-1 text-[10px] font-bold uppercase text-muted-foreground">Foto del perfil</legend>
          <div className="flex flex-wrap items-center gap-3">
            <ProfilePictureView kind={config.profilePicture} photo={photo} config={config} initials={initials} className="size-12" />
            {PICTURE_OPTIONS.map((o) => (
              <label key={o.value} className="flex items-center gap-1.5 text-xs font-medium">
                <input type="radio" name="profile-picture" className="size-4 accent-[var(--primary)]" value={o.value} checked={(config.profilePicture ?? "initials") === o.value} onChange={() => update({ profilePicture: o.value })} />
                {o.label}
              </label>
            ))}
          </div>
          {/* [2026-11-26 · «no veo dónde adjuntar la foto»]: el campo de archivo siempre visible; al elegir una imagen se marca «Mi foto» */}
          {(
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label htmlFor="profile-photo-file" className="text-xs font-semibold">Adjuntar foto (PNG, JPG o WebP)</label>
              {/* `accept` (HTML): solo imágenes raster (sin SVG) · el archivo se reduce en el navegador antes de enviarlo */}
              <input
                id="profile-photo-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="min-w-0 max-w-full text-xs"
                // [2026-11-27 · pedido del usuario «Subir o cambiar foto no deja subir ninguna imagen»]: al elegir el archivo la foto se reduce y SE GUARDA de una vez
                //   (antes quedaba pendiente hasta pulsar «Guardar avatar» y un formato no legible fallaba en silencio) | `try/catch`: error visible en `failed`
                //   [Patrón]: Optimistic UI (vista previa inmediata) + Server Action | [Principio]: Feedback inmediato (UX)
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = ""; // Permite volver a elegir el mismo archivo
                  if (!file) return;
                  let data: string;
                  try {
                    data = await resizePhoto(file);
                  } catch {
                    return setFailed("No se pudo leer la imagen. Usa un archivo PNG, JPG o WebP.");
                  }
                  setPhoto(data);
                  const next = { ...config, profilePicture: "photo" as const };
                  setConfig(next);
                  setFailed(false);
                  startTransition(async () => {
                    const res = await saveAvatarAction({ ...next, showOnCredential, photo: data });
                    setSaved(res.ok);
                    setPhotoChanged(!res.ok);
                    setFailed(res.ok ? false : res.message || "No se pudo guardar la foto. Inténtalo de nuevo.");
                  });
                }}
              />
              {photo && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { setPhoto(null); setPhotoChanged(true); setSaved(false); }}>
                  Quitar foto
                </button>
              )}
            </div>
          )}
        </fieldset>
      </div>

      {/* [2026-10-24]: un solo botón con la MISMA altura que «Guardar cambios» y «Cambiar contraseña» (tamaño md, antes btn-sm); «Ver progreso» sale de aquí (ya está arriba, junto al título) */}
      <div className="mt-[14px]">
        <button
          type="button"
          onClick={() => startTransition(async () => {
            const res = await saveAvatarAction({ ...config, showOnCredential, ...(photoChanged && { photo: photo ?? "" }) }); // [2026-11-26]: la foto solo viaja si cambió // [2026-11-25]: guarda en la BD (PATCH /profile/me/avatar vía Server Action)
            setSaved(res.ok);
            if (res.ok) setPhotoChanged(false);
            setFailed(res.ok ? false : res.message || "No se pudo guardar el avatar. Inténtalo de nuevo.");
          })}
          disabled={pending}
          className="btn btn-primary w-full"
        >
          {p.saveAvatar}
        </button>
      </div>
      {/* [aria-live]: el lector de pantalla anuncia la confirmación */}
      <p role="status" aria-live="polite" className="mt-2 min-h-4 type-meta font-semibold text-primary">
        {saved ? p.avatarSaved : failed || ""}
      </p>
    </section>
  );
}
