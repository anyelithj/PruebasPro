import type { ComponentProps, ReactNode } from "react";
import type Link from "next/link";
import { X } from "lucide-react"; // Icono «quitar» de cada chip (SVG)
import { FilterSelect } from "./FilterSelect";
import { languageLabel } from "@/lib/languages"; // «fr» → «Francés» para el chip de idioma
// [FilterPanel · 2026-11-11]: panel de filtros ÚNICO de Gestión (Recursos, Actividades, Cursos, Certificados) y de las secciones del estudiante (Recursos, Cursos)
// Buscar + selects + campos extra · «Filtrar» y «Limpiar» · debajo, las pestañas de idioma | <form method="get"> nativo → URL compartible, funciona sin JavaScript
// [Fix «Limpiar no limpia nada»]: los campos son no controlados (defaultValue) y React reutilizaba el MISMO <form> al navegar → conservaban lo escrito
// `key` con los valores actuales → al cambiar la URL el formulario se vuelve a montar con los valores nuevos (vacíos tras «Limpiar»)
// [Patrón]: Presentational (RSC) | [Principio]: DRY (un panel para todas las tablas) | [A11y]: etiquetas visibles, aria-label del formulario

type SelectProps = ComponentProps<typeof FilterSelect>;

export interface FilterPanelProps {
  label: string; // aria-label del formulario («Filtros de recursos»)
  clearHref: ComponentProps<typeof Link>["href"]; // Destino de «Limpiar» (sin filtros; conserva la pestaña si la hay)
  hidden?: Record<string, string | undefined>; // Parámetros que no se editan aquí (pestaña, tipo, idioma de los chips)
  search?: { name?: string; value?: string; placeholder: string; label?: string };
  selects?: ReadonlyArray<SelectProps>;
  children?: ReactNode; // Campos extra (p. ej. fechas) con el mismo estilo
  extraKey?: string; // Valores actuales de los campos extra → entran en la `key` (se vacían con «Limpiar»)
  chips?: ReactNode; // Pestañas de idioma (LanguageChips) debajo de la fila de filtros
  submitLabel?: string;
  clearLabel?: string;
}

export function FilterPanel({ label, clearHref, hidden = {}, search, selects = [], children, extraKey = "", chips, submitLabel = "Filtrar", clearLabel = "Limpiar" }: FilterPanelProps) {
  const searchName = search?.name ?? "search";
  const key = JSON.stringify([hidden, search?.value ?? "", selects.map((s) => s.value ?? ""), extraKey]);
  return (
    <section aria-label="Filtros" className="surface flex flex-col gap-3 p-4">
      <form key={key} method="get" autoComplete="off" className="flex flex-wrap items-end gap-3" aria-label={label}>
        {Object.entries(hidden).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
        {search && (
          <div className="min-w-48 flex-[2]">
            <label htmlFor={`f-${searchName}`} className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {search.label ?? "Buscar"}
            </label>
            <input id={`f-${searchName}`} name={searchName} type="search" defaultValue={search.value ?? ""} placeholder={search.placeholder} className="control w-full" />
          </div>
        )}
        {selects.map((s) => (
          <FilterSelect key={s.name} {...s} />
        ))}
        {children}
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="btn btn-primary">
            {submitLabel}
          </button>
          {/* [Fix 2026-11-11 · «Limpiar no limpia»]: <a> = navegación COMPLETA → el formulario nace de cero con la URL sin filtros (no depende de que React reutilice o no los campos) */}
          <a href={toUrl(clearHref)} className="btn btn-ghost">
            {clearLabel}
          </a>
        </div>
      </form>
      {chips}
      <AppliedFilters items={appliedFilters({ clearHref, hidden, search, selects })} clearHref={toUrl(clearHref)} clearLabel="Limpiar filtros" />
    </section>
  );
}

// [AppliedFilter · 2026-11-19]: chip «Idioma: Francés ✕» de la fila «Filtros aplicados» (diseño docs/03) | `href` = misma URL SIN ese filtro
export interface AppliedFilter {
  name: string;
  label: string;
  value: string;
  href: string;
}

// [appliedFilters · 2026-11-19]: filtros activos (búsqueda, selects y el idioma de las pestañas) → chips con su enlace para quitarlos
// Parte de `clearHref` (conserva la pestaña) + todos los valores actuales y quita el del chip | `URLSearchParams` (Web API) | Función pura (testeable)
// ponytail: los campos extra (`children`, p. ej. fechas) no generan chip ni se conservan al quitar otro; añadir `applied` explícito si hiciera falta
export function appliedFilters({ clearHref, hidden = {}, search, selects = [] }: Pick<FilterPanelProps, "clearHref" | "hidden" | "search" | "selects">): AppliedFilter[] {
  const [path, baseQuery = ""] = toUrl(clearHref).split("?");
  const items: Omit<AppliedFilter, "href">[] = [];
  if (search?.value) items.push({ name: search.name ?? "search", label: search.label ?? "Buscar", value: search.value });
  if (hidden.language) items.push({ name: "language", label: "Idioma", value: languageLabel(hidden.language.toLowerCase()) });
  for (const s of selects) if (s.value) items.push({ name: s.name, label: s.label, value: s.options.find((o) => o.value === s.value)?.label ?? s.value });
  // Valores actuales del formulario (ocultos + búsqueda + selects) sobre la base de «Limpiar»
  const current = new URLSearchParams(baseQuery);
  for (const [k, v] of Object.entries(hidden)) if (v) current.set(k, v);
  if (search?.value) current.set(search.name ?? "search", search.value);
  for (const s of selects) if (s.value) current.set(s.name, s.value);
  return items.map((it) => {
    const q = new URLSearchParams(current);
    q.delete(it.name);
    const qs = q.toString();
    return { ...it, href: `${path}${qs ? `?${qs}` : ""}` };
  });
}

// [AppliedFilters · 2026-11-19]: fila «Filtros aplicados: [chip ✕] … Limpiar filtros» | sin filtros no se pinta nada
// [A11y]: lista <ul> con nombre; cada ✕ es un enlace con nombre completo («Quitar filtro Idioma: Francés») | [Patrón]: Presentational | [Paradigma]: Declarativo
function AppliedFilters({ items, clearHref, clearLabel }: { items: AppliedFilter[]; clearHref: string; clearLabel: string }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm">
      <span id="applied-filters" className="text-muted-foreground">Filtros aplicados:</span>
      <ul aria-labelledby="applied-filters" className="flex flex-wrap gap-2">
        {items.map((f) => (
          <li key={f.name} className="inline-flex items-center gap-1 rounded-full bg-primary/10 py-1 pl-3 pr-1.5 font-medium text-primary">
            {f.label}: {f.value}
            {/* <a> = navegación completa (igual que «Limpiar»): el formulario no reutiliza valores viejos */}
            <a href={f.href} aria-label={`Quitar filtro ${f.label}: ${f.value}`} className="grid size-5 place-items-center rounded-full hover:bg-primary/15">
              <X aria-hidden className="size-3.5" />
            </a>
          </li>
        ))}
      </ul>
      <a href={clearHref} className="font-semibold text-primary hover:underline">
        {clearLabel}
      </a>
    </div>
  );
}

// [toUrl]: href de <Link> (texto u objeto { pathname, query }) → URL de texto | `URLSearchParams` (Web API) | Función pura
function toUrl(href: FilterPanelProps["clearHref"]): string {
  if (typeof href === "string") return href;
  const u = href as { pathname?: string | null; query?: Record<string, string | undefined> | string | null };
  const q = typeof u.query === "string" ? u.query : new URLSearchParams(Object.entries(u.query ?? {}).filter((e): e is [string, string] => Boolean(e[1]))).toString();
  return `${u.pathname ?? ""}${q ? `?${q}` : ""}`;
}

// [FilterField]: campo extra con la MISMA etiqueta que FilterSelect (p. ej. fechas) | `children` = el control (con id = `f-${name}`)
export function FilterField({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  return (
    <div className="min-w-36 flex-1">
      <label htmlFor={`f-${name}`} className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
