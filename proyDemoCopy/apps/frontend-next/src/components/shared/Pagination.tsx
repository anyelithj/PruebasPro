import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react"; // Iconos SVG de «Anterior/Siguiente» // [Next.js]: enlaces reales → la paginación funciona sin JavaScript y es compartible
// [Pagination · 2026-10-23 · 4.º pase]: paginador ÚNICO de las tablas de Gestión — ninguna tabla lista más de TABLE_PAGE_SIZE filas
// [Patrón]: Presentational Component + URL State (?page=) | [Principio]: DRY (antes cada página repetía su <nav>) + KISS | [Paradigma]: Declarativo
// [A11y]: <nav aria-label> + aria-current="page" en la página actual (no depende solo del color)

import { CARD_SIZES, PAGE_SIZES, cardSize, pageSize } from "./page-size";
import { PageSizeSelect } from "./PageSizeSelect";

export const TABLE_PAGE_SIZE = PAGE_SIZES[0]; // [SSOT]: filas por página por defecto (?size= puede pedir 25 o 50)
export { pageSize };

// [paginate]: recorta una lista ya cargada (filtrada en el servidor) a la página pedida | `Math.min/max` (ES): página fuera de rango → la última/primera | Función pura
// [2026-11-22]: `rawSize` = ?size= de la URL (lista blanca PAGE_SIZES)
export function paginate<T>(rows: ReadonlyArray<T>, rawPage: string | undefined, rawSize?: string) {
  return pageOf(rows, rawPage, pageSize(rawSize));
}

// [Catálogos de tarjetas · 2026-11-25 · pedido del usuario «que se listen solo 3 o 4 filas de cards»]: Recursos, Cursos, Exámenes y Actividades
// 12 tarjetas por página = 4 filas en la rejilla de 3 columnas (3 filas en 4 columnas) | [Principio]: SSOT del tamaño de página de catálogo
export const CARD_PAGE_SIZE = CARD_SIZES[0];
export { CARD_SIZES };
// `rawSize` = ?size= de la URL (lista blanca CARD_SIZES) → «Mostrar [12 ▾]» igual que las tablas de Gestión
export const paginateCards = <T,>(rows: ReadonlyArray<T>, rawPage: string | undefined, rawSize?: string) => pageOf(rows, rawPage, cardSize(rawSize));

// [pageOf]: corta la página pedida (acotada a 1…pages) | Función pura (DRY de paginate y paginateCards)
function pageOf<T>(rows: ReadonlyArray<T>, rawPage: string | undefined, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(pages, Math.max(1, Number(rawPage) || 1)); // `Number(undefined)` = NaN → 1
  return { page, pages, total: rows.length, size, rows: rows.slice((page - 1) * size, page * size) };
}

// [pageWindow · 2026-11-22]: números visibles del paginador (diseño 16.1): 1 … p-1 p p+1 … N | `0` = elipsis | Función pura (testeada)
// [Paradigma]: Funcional | [Principio]: KISS — con ≤ 7 páginas se muestran todas
export function pageWindow(page: number, pages: number): number[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1); // `Array.from({ length }, fn)` (ES2015): 1..N sin bucles
  const mid = [page - 1, page, page + 1].filter((p) => p > 1 && p < pages); // vecinos de la actual sin repetir los extremos
  return [1, ...(mid[0] > 2 ? [0] : []), ...mid, ...(mid[mid.length - 1] < pages - 1 ? [0] : []), pages];
}

interface PaginationProps {
  page: number;
  pages: number;
  pathname: string;
  query: Record<string, string | undefined>; // Filtros actuales que se conservan al cambiar de página
  label?: string;
  total?: number; // [2026-11-22]: total de registros → «Mostrando 1–10 de 42 registros» a la izquierda (diseño 16.1)
  size?: number;
  noun?: string; // «registros», «preguntas registradas»…
  sizeSelect?: boolean; // [2026-11-22]: false → sin «Mostrar [10 ▾]» (listas que no son tablas de Gestión, p. ej. dashboards)
  sizes?: readonly number[]; // [2026-11-25]: opciones del selector (tablas PAGE_SIZES · tarjetas CARD_SIZES)
  always?: boolean; // [2026-11-25 · catálogos de tarjetas]: mostrar SIEMPRE «Mostrar [12 ▾] de N …» aunque quepa en una página (como pide el usuario)
}

// [Pagination · diseño 16.1 · 2026-11-22]: resumen a la izquierda · «Anterior» · números (MISMOS botones de siempre: color y forma sin cambios) · elipsis · «Siguiente»
export function Pagination({ page, pages, pathname, query, label = "Paginación", total, size = TABLE_PAGE_SIZE, noun = "registros", sizeSelect = true, sizes = PAGE_SIZES, always = false }: PaginationProps) {
  // [2026-11-26 · pedido del usuario «falta Anterior 1 2 Siguiente»]: `always` (catálogos de tarjetas) → selector Y navegación visibles aunque quepa en una página
  const withSize = sizeSelect && total !== undefined && (always || total > sizes[0]); // [2026-11-22]: el selector solo tiene sentido si hay más filas que el tamaño mínimo
  if (pages <= 1 && !withSize && !always) return null; // Una sola página y nada que elegir → sin controles
  // `Object.fromEntries` (ES2019): sin claves vacías → URL limpia
  const base = Object.fromEntries(Object.entries(query).filter(([k, v]) => v && k !== "page")) as Record<string, string>;
  const to = (p: number) => ({ pathname, query: p === 1 ? base : { ...base, page: String(p) } });
  const nav = "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors";
  return (
    <nav className="flex flex-col items-center justify-between gap-3 sm:flex-row" aria-label={label}>
      {/* [Diseño 16.1]: «Mostrar [10 ▾] de 42 preguntas registradas» (select de filas por página) · `Suspense` (React): useSearchParams exige un límite en RSC */}
      {withSize ? (
        <Suspense fallback={<span className="text-sm text-muted-foreground">{total} {noun}</span>}>
          <PageSizeSelect size={size} total={total} noun={noun} sizes={sizes} />
        </Suspense>
      ) : total !== undefined ? (
        <p className="text-sm font-medium text-muted-foreground">
          Mostrando {(page - 1) * size + 1}–{Math.min(page * size, total)} de {total} {noun}
        </p>
      ) : <span />}
      {(pages > 1 || always) && <div className="flex flex-wrap items-center justify-center gap-1.5">
        {/* `aria-disabled` (ARIA): en la primera página «Anterior» se ve atenuado y no es enlace */}
        {page > 1 ? (
          <Link href={to(page - 1)} className={`${nav} hover:bg-muted`} rel="prev"><ChevronLeft aria-hidden className="size-4" /> Anterior</Link>
        ) : (
          <span aria-disabled="true" className={`${nav} cursor-not-allowed text-muted-foreground/50`}><ChevronLeft aria-hidden className="size-4" /> Anterior</span>
        )}
        {pageWindow(page, pages).map((p, i) =>
          p === 0 ? (
            <span key={`gap-${i}`} aria-hidden className="px-1 text-xs text-muted-foreground">…</span>
          ) : (
            <Link
              key={p}
              href={to(p)}
              aria-label={`Página ${p}`}
              aria-current={p === page ? "page" : undefined}
              className={p === page ? "btn btn-primary btn-sm min-w-9" : "btn btn-outline btn-sm min-w-9"}
            >
              {p}
            </Link>
          ),
        )}
        {page < pages ? (
          <Link href={to(page + 1)} className={`${nav} hover:bg-muted`} rel="next">Siguiente <ChevronRight aria-hidden className="size-4" /></Link>
        ) : (
          <span aria-disabled="true" className={`${nav} cursor-not-allowed text-muted-foreground/50`}>Siguiente <ChevronRight aria-hidden className="size-4" /></span>
        )}
      </div>}
    </nav>
  );
}
