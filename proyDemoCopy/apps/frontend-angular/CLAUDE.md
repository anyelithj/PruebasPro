@../../CLAUDE.md

# Angular 22 — reglas de esta app

- **Trazabilidad:** hojas «🅰️ Angular 22», «🅰️ Hooks Angular» y «🏛️ Arquitectura Angular» de la matriz · árbol `docs/angular_estructura.md` (copia aquí en `angular_estructura.md`).
- Feature-Based Clean Architecture: `features/<x>/domain` (modelos + esquemas Zod + funciones puras, puerto `*.repository.port.ts`), `application` (fachada con signals y `AsyncState`), `infrastructure` (adaptador HTTP contra `/api/*`), `presentation` (páginas y componentes standalone). Lo compartido vive en `shared/ui` (atoms · molecules · organisms · templates).
- Standalone + signals + zoneless; `inject()` en vez de constructores con parámetros; control flow `@if/@for`; rutas con `roleGuard()`/`roleGuard('ADMIN')`.
- Estilos: `src/styles.css` importa el `globals.css` de Next.js → mismas utilidades (`tint-card` + `[aulaLevel]`, `surface`, `btn`, `badge`). En modo incrustado (`html[data-embed]`, modal «Editar» de Gestión) se ocultan menú y barra superior.
- Textos en `core/i18n/i18n.service.ts` (es/en, mismas claves en ambos).
- Tests: `npx jest --runInBand` (msw en `__tests__/utils/msw/handlers.ts`). Build: `NG_BUILD_PARALLEL_TS=0 npx ng build`; servir con `node scripts/serve-dist.mjs`.
