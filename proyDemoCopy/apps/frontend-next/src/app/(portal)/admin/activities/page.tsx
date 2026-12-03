import type { Metadata } from "next";
import { RememberReturn } from "@/components/shared/RememberReturn"; // [2026-10-23 · 4.º pase]: el «Volver» de los formularios regresa a esta pestaña/filtros
import Link from "next/link";
import { LayoutGrid, Plus } from "lucide-react";
import { getCurrentUserPayload } from "@/lib/auth";
import { ACTIVITY_TAB_KEYS, ACTIVITY_TABS, BLOCKER_LABEL, listActivities, parseTab, STATUS_LABEL, withReturn, type ActivityRow, type ActivityTab } from "@/lib/activities-api";
import { isLanguage, languageLabel } from "@/lib/languages";
import { LanguageChips } from "@/components/shared/LanguageChips"; // [2026-10-27]: clasificación por idioma igual que el catálogo de Cursos
import { CEFR_LEVELS } from "@/lib/constants";
import { ManagementHeader } from "@/components/portal/ManagementHeader";
import { ActivityStatsCards } from "@/components/admin/ManagementStats"; // [2026-11-20]: fila de KPIs de la sección
import { toPortalRole } from "@/components/portal/portal-role";
import { RowActions } from "@/components/admin/RowActions";
import { FilterPanel } from "@/components/admin/FilterPanel"; // [2026-11-11]: panel común
import { Pagination, paginate } from "@/components/shared/Pagination"; // [2026-10-23 · 4.º pase]: máx. 10 filas por página
import { deleteActivityAction, setActivityPublishedAction } from "./actions";
// [Página /admin/activities · 2026-10-23]: Gestión → Actividades con el MISMO diseño que Gestión → Recursos — barra (resumen + botón primario), pestañas por sección
// con icono (chips), filtros GET (buscar, idioma, nivel, estado) y tabla con Ver · Editar · Eliminar
// [Patrón]: Container (RSC) + URL State (?tab=&search=…) + Configuration Object (ACTIVITY_TABS) | [Principio]: OCP + DRY (RowActions, FilterSelect, ManagementHeader) | [Paradigma]: Declarativo
// `<a>` y no `<Link>` para crear/ver/editar: son pantallas del remoto Angular (rewrites) → navegación completa

export const metadata: Metadata = {
  title: "Gestión · Actividades",
  description: "Crea, edita, revisa y elimina actividades: práctica, juegos, música, diálogos, poliglota y lectura.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic"; // El rol y la sesión deciden la lista

interface SearchParams {
  tab?: string;
  search?: string;
  language?: string;
  level?: string;
  status?: string;
  page?: string; // [Paginación]: página de la tabla
  size?: string; // [2026-11-22]: filas por página («Mostrar [10 ▾]»)
  type?: string; // [2026-11-26 · pedido del usuario «falta el filtro Tipo»]: tipo de la fila (p. ej. «Tema de conversación», «Dictado») o la sección
}

// [href]: URL de la pestaña conservando filtros | `Object.fromEntries` (ES2019): sin claves vacías → URL limpia
const href = (sp: SearchParams, patch: Partial<SearchParams>) => ({
  pathname: "/admin/activities",
  query: Object.fromEntries(Object.entries({ ...sp, ...patch }).filter(([, v]) => v)) as Record<string, string>,
});

// [matches]: filtros aplicados en el servidor (las secciones no comparten los mismos parámetros en NestJS) | Función pura
const matches = (r: ActivityRow, sp: SearchParams) =>
  (!sp.search || `${r.title} ${r.description}`.toLowerCase().includes(sp.search.toLowerCase())) &&
  (!sp.language || !r.language || r.language === sp.language) && // [2026-10-28]: sin idioma = multilingüe (juegos del catálogo, poliglota) → aparece en cada idioma
  (!sp.level || (r.level ?? "").includes(sp.level)) &&
  (!sp.status || r.status === sp.status);

export default async function ActivitiesManagementPage(props: { searchParams: Promise<SearchParams> }) {
  const [sp, user] = await Promise.all([props.searchParams, getCurrentUserPayload()]);
  const role = toPortalRole(user?.role ?? null);
  // [Todas · 2026-11-25 · pedido del usuario «falta la pill Todas»]: `?tab=all` → filas de TODAS las secciones en una tabla (cada fila conserva su sección para sus acciones)
  const all = sp.tab === "all";
  const tab: ActivityTab = parseTab(sp.tab);
  const def = ACTIVITY_TABS[tab];
  const activeLanguage = isLanguage(sp.language) ? sp.language : undefined; // [2026-10-27]: idioma validado contra el SSOT (un código raro = «Todos»)

  // [entries]: fila + su sección (`t`) → «Todas» mezcla secciones sin perder Ver · Editar · Publicar · Eliminar de cada una | `Promise.allSettled` (ES2020): una sección caída no vacía la tabla
  let entries: { r: ActivityRow; t: ActivityTab }[] = [];
  let typeOptions: string[] = []; // [2026-11-26]: opciones del filtro «Tipo» = tipos REALES de las filas cargadas (BD), sin inventar
  let loadError: string | null = null;
  try {
    const tabs = all ? ACTIVITY_TAB_KEYS : [tab];
    const settled = await Promise.allSettled(tabs.map((t) => listActivities(t, "mine")));
    if (!all && settled[0]?.status === "rejected") throw settled[0].reason;
    const loaded = settled.flatMap((res, i) => (res.status === "fulfilled" ? res.value.map((r) => ({ r, t: tabs[i] })) : []));
    // [typeOf · 2026-11-26]: tipo propio de la fila o, si la sección no lo tiene, el nombre de la sección | `new Set` (ES2015) + `localeCompare` (ECMA-402): opciones únicas y ordenadas
    const typeOf = (e: { r: ActivityRow; t: ActivityTab }) => e.r.type ?? ACTIVITY_TABS[e.t].label;
    typeOptions = [...new Set(loaded.map(typeOf))].sort((a, b) => a.localeCompare(b, "es"));
    entries = loaded.filter((e) => matches(e.r, { ...sp, language: activeLanguage }) && (!sp.type || typeOf(e) === sp.type));
  } catch (err) {
    loadError = err instanceof Error ? err.message : "error desconocido";
  }
  const rows = entries.map((e) => e.r);
  const pg = paginate(entries, sp.page, sp.size); // [Tabla]: solo 10 filas por página
  const hasType = rows.some((r) => r.type); // [2026-11-22]: columna «Tipo» solo en las secciones que lo tienen (Diálogos y Lectura) | `some` (ES5)
  // [reviewHref]: los temas de conversación no tienen página de revisión → se abren donde los ve el estudiante | Función pura
  const reviewHref = (r: ActivityRow, t: ActivityTab = tab) => (r.id.startsWith("topic:") ? r.viewHref : `/admin/activities/ver/${t}/${encodeURIComponent(r.id)}`);

  return (
    <div className="w-full space-y-5 py-4">
      <RememberReturn memo="activities" />
      <ManagementHeader role={role} active="activities" />

      {/* [Barra de la pestaña]: MISMO patrón que Recursos → resumen a la izquierda y botones de alta a la derecha, centrados en vertical */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-muted-foreground">
          {all ? "Todas las actividades de todas las secciones." : def.description}{" "}
          <b className="text-foreground">
            {rows.length} elemento{rows.length === 1 ? "" : "s"}
          </b>
          .
        </p>
        {/* [Crear actividad · 2026-10-23 · 4.º pase]: UN botón como «Crear recurso» → página con «¿Qué vas a crear?» (sección) y «¿Cómo?» (a mano, IA, importar) */}
        <Link href={{ pathname: "/admin/activities/new", query: all ? {} : { tab } }} className="btn btn-primary">
          <Plus aria-hidden className="size-4" /> Crear actividad
        </Link>
      </div>

      {/* [Resumen · 2026-11-20]: 4 tarjetas KPI (diseño docs/03, como Exámenes) encima de los filtros · datos de la BD */}
      <ActivityStatsCards />

      {/* [Filtros]: GET nativo → URL compartible | cada select con etiqueta visible */}
      {/* [Panel de filtros · 2026-10-27]: MISMO panel que el catálogo de Cursos → fila de filtros y, debajo, las pestañas de idioma */}
      {/* [2026-10-28]: visible en TODAS las pestañas (antes se ocultaba en Juegos → faltaban las pestañas de idioma con «Todos») */}
      {/* [Pills · 2026-11-23]: como estaban antes, pero en su PROPIO contenedor `surface` (fuera de los filtros); el `<nav>` ya es el landmark · Secciones de actividades | [Patrón]: Composition | [Principio]: SRP (navegar ≠ filtrar) */}
      <div className="surface p-3">
        {/* [2026-11-25 · pedido del usuario]: pill «Todas» + pills a todo el ancho (`[&>*]:flex-1`, Tailwind: cada hijo crece por igual) */}
        <nav aria-label="Sección de actividades" className="flex flex-wrap gap-1.5 [&>*]:flex-1 [&>*]:justify-center">
          <Link href={href({}, { tab: "all" })} aria-current={all ? "page" : undefined} className="chip">
            <LayoutGrid aria-hidden className="size-4" /> Todas
          </Link>
          {ACTIVITY_TAB_KEYS.map((k) => {
            const Icon = ACTIVITY_TABS[k].icon;
            return (
              <Link key={k} href={href({}, { tab: k })} aria-current={!all && k === tab ? "page" : undefined} className="chip">
                <Icon aria-hidden className="size-4" /> {ACTIVITY_TABS[k].label}
              </Link>
            );
          })}
        </nav>
      </div>
      <FilterPanel
        label="Filtros de actividades"
        clearHref={href({}, { tab: all ? "all" : tab })}
        hidden={{ tab: all ? "all" : tab, language: activeLanguage }}
        search={{ value: sp.search, placeholder: "Título o descripción…" }}
        selects={[
          { name: "type", label: "Tipo", value: sp.type, all: "Todos", options: typeOptions.map((v) => ({ value: v, label: v })) }, // [2026-11-26]: filtro «Tipo»
          { name: "level", label: "Nivel", value: sp.level, all: "Todos", options: CEFR_LEVELS.map((l) => ({ value: l, label: l })) },
          { name: "status", label: "Estado", value: sp.status, all: "Todos", options: Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label })) },
        ]}
        chips={<LanguageChips fill active={activeLanguage} hrefFor={(language) => href({ ...sp, tab: all ? "all" : tab }, { language, page: undefined })} allLabel="Todos" label="Idioma" />}
      />

      {loadError && (
        <p role="alert" className="rounded-lg border border-tone-danger-line bg-tone-danger-soft p-4 text-tone-danger">
          No se pudo cargar la lista: {loadError}
        </p>
      )}

      {rows.length === 0 && !loadError ? (
        // [Estado vacío]: explica qué hacer (no solo "sin datos")
        <div role="status" className="surface p-10 text-center">
          <LayoutGrid aria-hidden className="mx-auto size-10 text-tone-brand" />
          <p className="mt-2 text-muted-foreground">No hay {all ? "actividades" : def.label.toLowerCase()} con estos filtros.</p>
          <Link href={{ pathname: "/admin/activities/new", query: all ? {} : { tab } }} className="btn btn-primary mt-4">
            <Plus aria-hidden className="size-4" /> Crear actividad
          </Link>
        </div>
      ) : (
        // [Tabla]: overflow-x-auto solo en la tabla (responsive) | <th scope="col"> → accesible
        rows.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">Título</th>
                  <th scope="col" className="px-4 py-3">Sección</th>
                  {hasType && <th scope="col" className="px-4 py-3">Tipo</th>}
                  <th scope="col" className="px-4 py-3">Idioma · nivel</th>
                  <th scope="col" className="px-4 py-3">Estado</th>
                  <th scope="col" className="px-4 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pg.rows.map(({ r, t }) => {
                  const d = ACTIVITY_TABS[t]; // Sección de ESTA fila (en «Todas» varía por fila)
                  const RowIcon = d.icon;
                  return (
                  <tr key={`${t}-${r.id}`} className="border-t border-border hover:bg-muted/40">
                    <td className="px-4 py-2">
                      <a href={reviewHref(r, t)} className="flex items-center gap-2 font-semibold text-primary hover:underline">
                        <RowIcon aria-hidden className="size-5 shrink-0" />
                        {r.title}
                      </a>
                      {r.description && <p className="mt-0.5 line-clamp-1 type-meta text-muted-foreground">{r.description}</p>}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <RowIcon aria-hidden className="size-4" /> {d.label}
                      </span>
                    </td>
                    {hasType && <td className="px-4 py-2 whitespace-nowrap">{r.type ? <span className="badge bg-muted text-foreground">{r.type}</span> : "—"}</td>}
                    <td className="px-4 py-2 whitespace-nowrap">
                      {r.language ? languageLabel(r.language) : "—"}
                      {r.level && (
                        <>
                          {" "}· <b>{r.level}</b>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {r.status ? (
                        <span className={`badge ${r.status === "published" ? "bg-tone-brand-soft text-tone-brand" : "bg-tone-warning-soft text-tone-warning"}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                      {/* [2026-10-24 · Checklist]: requisitos que faltan para publicar (licencia y letra) → enlace directo a completarlos */}
                      {r.status !== "published" && r.blockers?.length ? (
                        <p className="mt-1 type-meta leading-tight text-tone-warning">
                          Para publicar falta: {r.blockers.map((b) => BLOCKER_LABEL[b] ?? b).join(", ")}.{" "}
                          {r.editHref && (
                            <a href={withReturn(r.editHref, t)} className="font-semibold underline">
                              Completar
                            </a>
                          )}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-2">
                      <RowActions
                        hard // [2026-10-28]: confirmación de borrado en Dialog (por defecto), IGUAL que Recursos — antes en línea dentro de la fila
                        title={r.title}
                        viewHref={reviewHref(r, t)} // [2026-10-31]: Ver · Editar · Publicar · Eliminar | abre la revisión (borrador), igual que el título; «Probar» queda en esa página
                        editHref={r.editHref ? withReturn(r.editHref, t) : undefined}
                        // [Publicar / Despublicar · 2026-10-23]: igual que Recursos; solo en secciones con estado (no juegos ni diálogos)
                        // [2026-11-10]: con requisitos pendientes «Publicar» queda deshabilitado con el motivo · [Fix 2026-10-30]: «Publicar» SIEMPRE visible (antes se ocultaba si faltaban requisitos y en Música no había forma de publicar) → si falta algo, NestJS responde 400 con el motivo y RowActions lo muestra
                        publish={d.publish && r.status ? { isPublished: r.status === "published", toggle: setActivityPublishedAction.bind(null, t, r.id, r.status !== "published"), blocked: r.blockers?.length ? `Para publicar falta: ${r.blockers.map((b) => BLOCKER_LABEL[b] ?? b).join(", ")}` : undefined } : undefined}
                        publishLabel={role !== "admin" ? d.teacherPublishLabel : undefined} // [2026-10-27]: docente en Música → «Enviar a revisión»
                        onDelete={d.remove ? deleteActivityAction.bind(null, t, r.id) : undefined}
                        deleteTitle={`Eliminar «${r.title}»${d.removeNote ? ` · ${d.removeNote}` : ""}`}
                      />
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}
      <Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} pathname="/admin/activities" query={{ ...sp, tab: all ? "all" : tab }} />
    </div>
  );
}
