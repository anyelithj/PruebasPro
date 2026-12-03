# CLAUDE.md — Aula de Idiomas (monorepo)

Reglas para cualquier agente o persona que cambie este repositorio. Cada app tiene además su propio `CLAUDE.md` junto a su `README.md`, que importa este archivo y añade lo específico de esa app.

## 1. Fuentes de verdad (SSOT)

Antes de cambiar algo, el código y estos documentos deben contar la misma historia. Si cambias uno, actualizas los demás en el mismo trabajo.

| Documento | Qué manda | Cuándo se toca |
|---|---|---|
| `docs/Informe_Proyecto_AulaDeIdiomas (8).docx` | Requerimientos **RF-01…RF-152** (reglas, estado ✅/◐/❌, «Trazabilidad») y RNF | Al añadir o cambiar un comportamiento visible |
| `docs/matriz_trazabilidad_tecnica_AulaDeIdiomas (6).xlsx` | Archivo por archivo de cada módulo (hojas 🐈 NestJS · 🤖 FastAPI · 📱 Next.js 16 · 🅰️ Angular 22 · Hooks · 📦 Módulos) | Al crear, mover o renombrar archivos o al cambiar su CRUD |
| `docs/nest_estructura.md` · `next_estructura.md` · `angular_estructura.md` · `fastapi_estructura.md` | Árbol de carpetas canónico con etiquetas `[CREAR \| LISTAR \| VER DETALLE \| EDITAR \| ELIMINAR]` | Al crear o mover archivos |
| `docs/promptInterfaces.md` | Especificación de pantallas del panel ADMIN (tema claro primero, CRUD completo por sección, borrador → publicar) | Al cambiar una pantalla de Gestión |

Reglas de sincronización (obligatorias):

1. **Copia de seguridad primero:** antes de editar el `.docx` o el `.xlsx`, copia `*.BACKUP_AAAAMMDD.*` en `docs/`.
2. Cada «Trazabilidad» de un RF en el Informe debe nombrar un módulo que exista en la columna A de la hoja correspondiente de la matriz (p. ej. «NestJS Reading»).
3. Toda celda modificada en la matriz se registra como fila en la hoja **«🧾 Correcciones»** (Hoja · Celda · Valor original · Valor corregido · Motivo con fecha).
4. Un RF nuevo actualiza también los totales del Informe («El sistema tiene N…», «RF-01 a RF-N», RESUMEN EJECUTIVO).
5. `docs/*_estructura.md` es el canónico; las copias en `apps/backend/nest_estructura.md`, `apps/frontend-next/next_estructura.md` y `apps/frontend-angular/angular_estructura.md` se sincronizan copiándolo.
6. Se añaden entradas; no se borran filas ni carpetas de la documentación sin pedirlo. El Informe se mantiene breve.

## 2. Arquitectura

| App | Puerto | Stack | Arquitectura |
|---|---|---|---|
| `apps/backend` | 4000 (`/api/v1`) | NestJS 11 · TypeORM · PostgreSQL · Redis · Bull · EventEmitter2 · SSE/Socket.IO | Hexagonal (Ports & Adapters) + Clean Architecture + CQRS ligero + DDD · `domain/ application/ infrastructure/ presentation/` por módulo |
| `apps/frontend-next` | 9000 | Next.js 16 (App Router, RSC, Server Actions) · Tailwind 4 · Radix · RHF + Zod | Shell del portal + **BFF** (`/api/*` → `src/lib/bff/forward.ts` con lista blanca de prefijos y métodos) + rewrites hacia Angular |
| `apps/frontend-angular` | 9100 (servido bajo `/ng/` por Next) | Angular 22 standalone · signals · zoneless · Zod · Tailwind 4 | Feature-Based Clean Architecture + Atomic Design · `domain/ application/ (facade) infrastructure/ (adapter) presentation/` |
| `apps/ai-service` | 8000 | FastAPI · Pydantic v2 · Ollama · spaCy · FAISS | Hexagonal por módulo |

Paquetes compartidos (`packages/`): `ui-tokens` (temas, tipografía, colores MCER `cefr-colors.ts`), `shared-i18n`, `shared-schemas`, `shared-nav`, `api-client`.

- Un solo origen en el navegador (`localhost:9000`): la cookie httpOnly de sesión sirve a Next.js y a Angular. Nunca se llama a NestJS directamente desde el navegador; todo pasa por el BFF.
- Un endpoint nuevo de NestJS que use el navegador exige añadir su prefijo y métodos en `forward.ts` (y su test en `__tests__/unit/lib/forward.test.ts`).
- Angular `styles.css` importa `apps/frontend-next/src/app/globals.css`: **los tokens y utilidades (`btn`, `badge`, `surface`, `tint-card`, `control`…) se definen una sola vez ahí**.

## 3. Reglas de código

- **Mantener la arquitectura existente.** Antes de escribir, busca si ya hay un componente, helper o patrón (p. ej. `RowActions`, `FilterPanel`, `DetailHeader`, `EditModal`, `Tip`, `levelTint`, `AsyncState`, fachadas Angular). Reutiliza antes de crear.
- SOLID, DRY, Clean Code, tipado estricto (TS `strict`, `class-validator` en DTOs de NestJS, Zod en Next.js y Angular). Sin `any` nuevos.
- **Comentarios por línea** (convención del proyecto): cada bloque relevante explica qué hace, las palabras reservadas o APIs usadas y de qué tecnología son (`` `useTransition` (React 19) ``, `` `@Roles` (NestJS) ``…), y el **patrón**, **principio** y **paradigma** aplicados con el formato `[Nombre · AAAA-MM-DD]: … | [Patrón]: … | [Principio]: … | [Paradigma]: …`.
- Atajos deliberados con techo conocido se marcan con `ponytail:` indicando el límite y cómo escalar.
- Seguridad: validar en la frontera de confianza; enlaces internos solo con rutas que empiezan por `/` (sin `//`); el `userId` del JWT filtra todo lo «mío»; roles con `@Roles` en NestJS y `roleGuard` en Angular. No se commitean secretos (`.env`).

## 4. UI/UX y accesibilidad (WCAG 2.1 AA)

- Tema **claro primero**; los otros temas (oscuro, sepia, alto contraste…) salen de los tokens, sin colores fijos en componentes.
- Responsive con utilidades de Tailwind (`flex-wrap`, `grid auto-fill`, `min-w-0`); HTML semántico (un solo `<main>` por página, `<section>`, `<dl>`, `<ol>`); `aria-label`/`aria-live`/`role="status"` donde aplique; el significado nunca va solo en el color.
- **Gestión (panel ADMIN):**
  - Acciones de fila (Ver · Editar · Publicar/Despublicar · Eliminar) como **iconos** con nombre accesible «Acción: registro» y **tooltip** (`Tip`, Radix) al pasar el ratón o enfocar.
  - «Editar» **navega a la página de edición** del registro (no modal; decisión del usuario 2026-11-23). `EditModal` solo se usa con `editInModal` explícito.
  - Filtros con `FilterPanel` (contenedor `surface` a todo el ancho, «Filtrar» y «Limpiar»).
  - Detalle con `DetailHeader` + `DetailGrid`/`DetailCard`.
  - Borrado con confirmación accesible (Dialog o confirmación en línea); estados borrador → publicado con aviso.
- **Tarjetas de catálogo** (Exámenes, Cursos, Recursos, Actividades): utilidad `tint-card` (cabecera con degradado del nivel MCER `--lvl`/`--lvl-deep`, icono, chips y título; cuerpo; pie con la acción). Next.js usa `levelTint(level)`; Angular, `<aula-tint-card>` (o `aulaLevelCard [aulaLevel]`). Paleta de tarjetas **sin verde** (`cardLevelColor`); el mapa MCER `cefrColor` queda para certificados e insignias. Botón del pie siempre `btn btn-primary`. **Las tarjetas de Certificados no se tocan.**
- **Ejercicios del estudiante**: se resuelven (`ResourcePreview hideAnswers` → `ExercisePractice`: radios, casillas o texto + «Comprobar»); nunca se muestran resueltos. Gestión sí ve la clave.

## 5. Pruebas y verificación

- Todo cambio de lógica deja su test: Jest + Testing Library (Next.js), Jest + msw (Angular, ejecutar con `--runInBand` para descartar fallos por paralelismo), Jest (NestJS), pytest (FastAPI).
- Antes de dar algo por terminado: `nest build`, `npx tsc --noEmit` (Next.js), `NG_BUILD_PARALLEL_TS=0 npx ng build` (Angular) y los tests de lo tocado. Si algo falla, se informa con su salida; si un fallo ya existía, se dice.
- Las apps se sirven desde sus builds (`node dist/main`, `next start`, `scripts/serve-dist.mjs`): **un cambio exige rebuild + reinicio**. No ejecutar `next build` con `:9000` levantado.

## 6. Git

- No se hace commit ni push sin pedirlo. Mensajes en formato Conventional Commits.
- Nunca `git stash`, `reset --hard` ni `checkout --` sobre el árbol de trabajo: hay mucho trabajo sin commitear.
