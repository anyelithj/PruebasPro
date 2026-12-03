import type { Metadata } from "next"; // [Next.js]: tipo de la Metadata API | `import type` (TS): se borra al compilar
import Link from "next/link"; // [Next.js]: las tarjetas de tipo son enlaces reales → funcionan sin JavaScript
import { Music } from "lucide-react"; // [lucide-react]: iconos SVG uniformes
import { BackLink } from "@/components/shared/BackLink";
import { Step } from "@/components/curriculum/CurriculumItemForm"; // [DRY]: MISMO bloque numerado de «Crear recurso»
import { cn } from "@/lib/utils";
import { Suspense } from "react"; // `useSearchParams` del paso 1 exige un límite de Suspense
import { ActivityLangLevel } from "@/components/admin/ActivityLangLevel"; // [2026-10-24]: paso «¿Para qué idioma y nivel?»
import { isLanguage, LANGUAGES, LEVEL_OPTIONS } from "@/lib/languages";
import { ACTIVITY_TAB_KEYS, ACTIVITY_TABS, parseTab, withReturn } from "@/lib/activities-api";
import { isCreatableKind } from "@/lib/activity-kinds";
import { ActivityCreateForm } from "@/components/activities/ActivityCreateForm"; // [2026-10-24]: pasos «Datos» y «Contenido» en la página (sin modales ni saltos a Angular)
// [Página /admin/activities/new · 2026-10-23 · 4.º pase]: «Crear actividad» con el paso «¿Qué vas a crear?» igual que Gestión → Recursos → Crear recurso
// [2026-10-24]: Paso 1 = idioma y nivel (como «Crear recurso») → viajan a los editores como ?idioma=&nivel=
// Paso 2 = tarjetas por sección (Práctica, Juegos, Música, Diálogos, Poliglota, Gramática)
// [2026-10-24 · Sin modales ni saltos]: pasos 3–4 (datos + contenido con IA, a mano o importando archivo/enlace/OCR/audio-video) EN ESTA PÁGINA (ActivityCreateForm)
// Música → enlace al asistente de canciones de Angular (no se duplica) · Juegos → [2026-10-25] eliges el juego y sus palabras (IA, importar o a mano)
// [Patrón]: Container (RSC) + URL State (?tab=) + Configuration Object (ACTIVITY_TABS) | [Principio]: OCP (sección nueva = entrada en ACTIVITY_TABS) + DRY (Step compartido) | [Paradigma]: Declarativo
// [A11y]: aria-current="true" marca la tarjeta elegida (no solo el color) · `<a>` hacia el asistente de canciones: pantalla del remoto Angular (navegación completa)

export const metadata: Metadata = {
  title: "Crear actividad",
  robots: { index: false, follow: false }, // [SEO]: página privada del portal
};

const TEXT_LEVEL_TABS = new Set<string>(["music", "reading"]); // [2026-11-27]: nivel estimado del texto, no se pide al crear
// `export default async function` (RSC): lee la sección elegida de la URL en el servidor
export default async function NewActivityPage(props: { searchParams: Promise<{ tab?: string; idioma?: string; nivel?: string; idiomas?: string }> }) {
  const sp = await props.searchParams;
  const tab = parseTab(sp.tab); // [Fail Fast]: valor desconocido → Práctica
  const listHref = `/admin/activities?tab=${tab}`; // Pestaña de Gestión a la que se vuelve
  // [Validación]: solo idiomas y niveles conocidos llegan a la URL de los editores | `some` (ES5)
  const language = isLanguage(sp.idioma) ? sp.idioma : "";
  const level = LEVEL_OPTIONS.some((l) => l.value === sp.nivel) ? sp.nivel! : "";
  // [2026-11-11 · Poliglota]: idiomas elegidos (?idiomas=en,fr…) · menos de 2 válidos → los siete
  const picked = (sp.idiomas ?? "").split(",").filter(isLanguage);
  const languages = picked.length >= 2 ? picked : LANGUAGES.map((l) => l.value);
  const needsLang = tab !== "polyglot"; // Poliglota muestra el tema en los siete idiomas a la vez
  const ready = !needsLang || Boolean(language); // [2026-11-16 · RF-148]: el nivel lo asigna el tema o se estima del texto
  const textLevel = TEXT_LEVEL_TABS.has(tab); // Canción y Lectura: nivel estimado del texto
  // [langField]: el MISMO selector (URL ?idioma=) sin «Nivel del estudiante» → se coloca dentro de «Datos» | `Suspense`: useSearchParams lo exige
  const langField = (
    <Suspense fallback={null}>
      <ActivityLangLevel language={language} level={level} showLevel={false} />
    </Suspense>
  );
  const withLang = (href: string) => (language ? `${href}${href.includes("?") ? "&" : "?"}idioma=${language}${level && !TEXT_LEVEL_TABS.has(tab) ? `&nivel=${level}` : ""}` : href);

  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href={listHref} memo="activities">Volver a actividades</BackLink>
      <header>
        <h1 className="title-page">Crear actividad</h1>
        <p className="mt-1 text-muted-foreground">Qué vas a crear, idioma y nivel, sus datos y el contenido (con IA, a mano o importando). Se guarda como borrador hasta que se publique.</p>
      </header>

      {/* ── Paso 1: tipo (mismas tarjetas que «¿Qué vas a crear?» de Recursos) ── */}
      <Step n={1} title="¿Qué vas a crear?">
        <nav aria-labelledby="step-1" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ACTIVITY_TAB_KEYS.filter((k) => ACTIVITY_TABS[k].create).map((k) => {
            const def = ACTIVITY_TABS[k];
            const Icon = def.icon;
            const active = k === tab;
            return (
              // `scroll={false}` (next/link): cambiar de tarjeta no salta al inicio de la página
              <Link
                key={k}
                href={{ pathname: "/admin/activities/new", query: { tab: k } }} /* [2026-11-27 · pedido del usuario]: otro tipo = formulario limpio (sin idioma/nivel/idiomas anteriores) */
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex gap-3 rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-primary bg-tone-brand-soft shadow-sm" : "border-border bg-card hover:border-primary/60",
                )}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-tone-brand-soft text-tone-brand">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-sm font-bold", active && "text-tone-brand")}>{def.label}</span>
                  <span className="block text-[11px] leading-snug text-muted-foreground">{def.description}</span>
                </span>
              </Link>
            );
          })}
        </nav>
      </Step>

      {/* ── Paso 2: idioma y nivel (como «Crear recurso») ──
          [2026-11-27 · pedido del usuario]: Canción y Lectura NO tienen este paso → el campo «Idioma» va dentro de «Datos» (el nivel se estima del texto) */}
      {!textLevel && (
        <Step n={2} title="¿Para qué idioma y nivel?" hint={needsLang ? "Elige el idioma. El nivel se asigna solo (por el tema o estimado del texto)." : "Elige los idiomas que se comparan (mínimo 2). El nivel se asigna solo al elegir el tema."}>
          <Suspense fallback={null}>
            <ActivityLangLevel language={language} level={level} languages={needsLang ? undefined : languages} />
          </Suspense>
        </Step>
      )}

      {/* ── Datos y contenido EN LA PÁGINA (IA · a mano · importar) — `key`: cambiar de tipo reinicia el borrador ── */}
      {isCreatableKind(tab) ? (
        <Suspense fallback={null}>
          <ActivityCreateForm key={tab} kind={tab} language={language} level={textLevel ? "" : level} languages={needsLang ? undefined : languages} listHref={listHref} firstStep={textLevel ? 2 : 3} langField={textLevel ? langField : undefined} />
        </Suspense>
      ) : tab === "music" ? (
        // [Música]: NO se duplica el asistente de canciones (audio, licencia, letra sincronizada con IPA) → enlace al remoto Angular con idioma/nivel y «volver»
        <Step n={2} title="Datos · Subir la canción" hint="Elige el idioma (el nivel se calcula solo analizando la letra; podrás cambiarlo al editar). Las canciones tienen su propio asistente: audio, licencia, letra (importada de archivo, enlace o transcrita del audio) y karaoke sincronizado.">
          {/* [2026-11-27 · pedido del usuario]: «Idioma» y el botón en UNA línea (`items-end` alinea el botón con el campo) · en móvil se apilan */}
          <div className="grid items-end gap-3 sm:grid-cols-2">
            {langField}
            <a href={ready ? withReturn(withLang("/musica/subir"), tab) : undefined} aria-disabled={!ready || undefined} className={cn("btn btn-primary w-fit", !ready && "pointer-events-none opacity-50")} /* [2026-11-27 · «botón muy largo»]: `w-fit` (ancho del texto) */>
              <Music aria-hidden className="size-4" /> Abrir el asistente de canciones
            </a>
          </div>
          {!ready && <p className="type-meta text-muted-foreground">Primero elige el idioma.</p>}
        </Step>
      ) : null}
    </div>
  );
}
