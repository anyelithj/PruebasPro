import type { Metadata } from "next";
import { redirect } from "next/navigation"; // [Next.js]: redirección server-side (307) antes de renderizar
import { Sparkles } from "lucide-react";
import { ACTIVITY_TABS, listActivities, parseTab, type ActivityRow, type ActivityTab } from "@/lib/activities-api";
import { TintCard } from "@/components/shared/TintCard"; // [Reutilizar]: tarjeta de catálogo común (tint-card + levelTint)
import { FilterPanel } from "@/components/admin/FilterPanel"; // [Reutilizar]: Buscar · Nivel · Filtrar · Limpiar (mismo panel que las secciones)
import { LanguageChips } from "@/components/shared/LanguageChips";
import { CARD_SIZES, Pagination, paginateCards } from "@/components/shared/Pagination";
import { CEFR_LEVELS } from "@/lib/constants";
import { isLanguage } from "@/lib/languages";
// [Página /actividades · 2026-10-23]: entrada «Actividades» del menú → con `?tab=` abre la SECCIÓN del remoto Angular (Práctica, Juegos, Música, Diálogos, Poliglota, Lectura)
// [2026-11-25 · pedido del usuario «falta la pill Todos»]: SIN `tab` → catálogo «Todos» con las actividades PUBLICADAS de todas las secciones (BD, vía NestJS)
//   en tarjetas `tint-card`, filtros y paginación de 12 (≈ 4 filas de 3) | las pills de Angular (<aula-activity-sections>) enlazan aquí con «Todos»
// [Patrón]: Redirect + Aggregator (`Promise.allSettled`) + Configuration Object (HUBS) | [Principio]: DRY + SSOT (ACTIVITY_TABS) | [Paradigma]: Declarativo

export const metadata: Metadata = { title: "Actividades", robots: { index: false, follow: false } }; // Privada del portal
export const dynamic = "force-dynamic"; // Depende de la sesión

// [HUBS]: pestaña → pantalla de la sección en Angular | `satisfies` (TS 4.9): exige las claves sin ensanchar el tipo
const HUBS = {
  practice: "/practica",
  games: "/juegos",
  music: "/musica",
  dialogues: "/dialogos",
  polyglot: "/poliglota",
  reading: "/lectura", // [2026-10-25]: lista de lecturas del estudiante (Angular)
} as const satisfies Partial<Record<ActivityTab, string>>;
const SECTIONS = Object.keys(HUBS) as (keyof typeof HUBS)[];

interface SearchParams { tab?: string; search?: string; level?: string; language?: string; page?: string; size?: string; type?: string; section?: string }

export default async function ActivitiesPage(props: { searchParams: Promise<SearchParams> }) {
  const sp = await props.searchParams;
  if (sp.tab) {
    const tab = parseTab(sp.tab);
    // `in` (JS): pestaña de estudiante conocida; «grammar» u otra → Práctica
    redirect(tab in HUBS ? HUBS[tab as keyof typeof HUBS] : HUBS.practice);
  }
  // `Promise.allSettled` (ES2020): una sección caída no vacía el catálogo (fail-soft por sección)
  const settled = await Promise.allSettled(SECTIONS.map((t) => listActivities(t, "public")));
  const all = settled.flatMap((r, i) => (r.status === "fulfilled" ? r.value.map((row) => ({ row, tab: SECTIONS[i] })) : []));
  const q = sp.search?.trim().toLowerCase();
  const language = isLanguage(sp.language) ? sp.language : undefined;
  // [Tipo · 2026-11-26 · pedido del usuario «los mismos filtros que Gestión → Actividades»]: sección + tipo (vocabulario, juego, lectura/dictado…) de la BD | `new Set` (ES2015)
  const typeOf = (e: { row: ActivityRow; tab: (typeof SECTIONS)[number] }) => e.row.type ?? ACTIVITY_TABS[e.tab].label;
  const inSection = all.filter((e) => !sp.section || e.tab === sp.section);
  const typeOptions = [...new Set(inSection.map(typeOf))].sort((a, b) => a.localeCompare(b, "es"));
  const shown = inSection.filter((e) =>
    (!q || `${e.row.title} ${e.row.description}`.toLowerCase().includes(q)) && (!sp.level || (e.row.level ?? "").includes(sp.level)) && (!language || e.row.language === language) && (!sp.type || typeOf(e) === sp.type));
  const pg = paginateCards(shown, sp.page, sp.size); // 12 tarjetas por página (≈ 4 filas)
  const query = { search: sp.search, level: sp.level, language, size: sp.size, type: sp.type, section: sp.section };

  return (
    <div className="fade-in w-full space-y-5 py-4">
      <header>
        <h1 className="title-page">Actividades</h1>
        <p className="text-muted-foreground">Todas las actividades publicadas: práctica, juegos, canciones, diálogos, poliglota y lectura.</p>
      </header>
      {/* [Pills]: «Todos» (esta página) + las secciones del remoto Angular | <a> (no <Link>): las secciones viven en Angular (rewrites) → navegación completa */}
      <nav aria-label="Secciones de actividades" className="flex flex-wrap gap-1.5">
        <a href="/actividades" aria-current="page" className="chip"><Sparkles aria-hidden className="size-3.5" /> Todos</a>
        {SECTIONS.map((t) => {
          const Icon = ACTIVITY_TABS[t].icon;
          return <a key={t} href={HUBS[t]} className="chip"><Icon aria-hidden className="size-3.5" /> {ACTIVITY_TABS[t].label}</a>;
        })}
      </nav>
      <FilterPanel
        label="Filtros de actividades"
        clearHref="/actividades"
        hidden={{ language }}
        search={{ value: sp.search, placeholder: "Título o tema…" }}
        selects={[
          { name: "section", label: "Sección", value: sp.section, all: "Todas", options: SECTIONS.map((t) => ({ value: t, label: ACTIVITY_TABS[t].label })) },
          { name: "type", label: "Tipo", value: sp.type, all: "Todos", options: typeOptions.map((v) => ({ value: v, label: v })) },
          { name: "level", label: "Nivel", value: sp.level, all: "Todos", options: CEFR_LEVELS.map((l) => ({ value: l, label: l })) },
        ]}
        chips={<LanguageChips fill active={language} hrefFor={(l) => ({ pathname: "/actividades", query: Object.fromEntries(Object.entries({ ...query, language: l }).filter(([, v]) => v)) as Record<string, string> })} allLabel="Todos" label="Idioma" />}
      />
      {pg.rows.length === 0 ? (
        <p role="status" className="surface p-10 text-center text-muted-foreground">No hay actividades con estos filtros.</p>
      ) : (
        <ul className="grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pg.rows.map(({ row, tab }) => {
            const Icon = ACTIVITY_TABS[tab].icon;
            return (
              <li key={`${tab}-${row.id}`}>
                <TintCard level={row.level} language={row.language} icon={<Icon className="size-10" />} chips={[ACTIVITY_TABS[tab].label, row.type].filter((c): c is string => Boolean(c))} title={row.title}
                  foot={<a href={row.viewHref} className="btn btn-primary btn-sm" aria-label={`Abrir: ${row.title}`}>Abrir</a>}>
                  {row.description && <p className="line-clamp-2 text-sm text-muted-foreground">{row.description}</p>}
                </TintCard>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} pathname="/actividades" query={query} noun="actividades registradas" sizes={CARD_SIZES} always />
    </div>
  );
}
