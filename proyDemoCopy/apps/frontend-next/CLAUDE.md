@AGENTS.md
@../../CLAUDE.md

# Next.js 16 — reglas de esta app

- **Trazabilidad:** hoja «📱 Next.js 16» y «⚛️ Hooks React» de la matriz · árbol `docs/next_estructura.md` (copia aquí en `next_estructura.md`).
- Server Components por defecto; `"use client"` solo con estado, efectos o eventos. Mutaciones con Server Actions (`actions.ts`) + `revalidatePath`, o `fetch` al BFF + `router.refresh()`.
- BFF: `src/app/api/[...path]` → `src/lib/bff/forward.ts`. Prefijo o método nuevo = entrada en la lista blanca + test en `__tests__/unit/lib/forward.test.ts`.
- Gestión: `RowActions` (iconos + `Tip`; «Editar» = enlace a la página de edición), `FilterPanel`, `DetailHeader`/`DetailGrid`/`DetailCard`, `DeactivateUserButton icon`. Tarjetas de catálogo: `tint-card` + `levelTint()` (`src/lib/level-tint.ts`).
- Textos de interfaz desde `@aula/shared-i18n` cuando el componente ya usa el diccionario; no mezclar idiomas en una misma pantalla.
- Tests: `npx jest __tests__/unit` (unitarios), `__tests__/integration`; tipos con `npx tsc --noEmit`. `next build` solo con `:9000` detenido (`pnpm start:fast` = build + start).
