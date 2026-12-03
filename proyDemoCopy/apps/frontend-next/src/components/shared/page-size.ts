// [page-size · 2026-11-22]: tamaños de página permitidos en las tablas de Gestión (lista blanca) | [Principio]: SSOT + validación en la frontera (?size= llega del usuario)
export const PAGE_SIZES = [10, 25, 50] as const;
// [pageSize]: valor de la URL → tamaño permitido (cualquier otro → el primero) | Función pura
export const pageSize = (raw: string | undefined): number => PAGE_SIZES.find((n) => String(n) === raw) ?? PAGE_SIZES[0];
// [CARD_SIZES · 2026-11-25 · pedido del usuario «la paginación de las tarjetas igual a la de las tablas de Gestión»]: tarjetas por página en catálogos
// (12 = 4 filas de 3) → múltiplos de 3 y 4 para no dejar filas a medias | [Principio]: SSOT + validación en la frontera
export const CARD_SIZES = [12, 24, 48] as const;
export const cardSize = (raw: string | undefined): number => CARD_SIZES.find((n) => String(n) === raw) ?? CARD_SIZES[0];
