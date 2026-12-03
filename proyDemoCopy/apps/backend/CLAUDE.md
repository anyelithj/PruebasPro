@../../CLAUDE.md

# NestJS 11 — reglas de esta app

- **Trazabilidad:** hoja «🐈 NestJS» de la matriz · árbol `docs/nest_estructura.md` (copia aquí en `nest_estructura.md`).
- Por módulo: `domain/` (entidades, value objects, interfaces de repositorio = puertos), `application/use-cases/` (un caso de uso por clase, `execute()`), `infrastructure/` (TypeORM, clientes externos = adaptadores), `presentation/` (controladores + DTOs con `class-validator`).
- `JwtAuthGuard` global con `@Public()` como excepción; permisos con `@Roles(...)`. Todo lo «mío» filtra por el `userId` del JWT en el `where`.
- Eventos de dominio con EventEmitter2; notificaciones vía `PublishNotificationUseCase` (BD + SSE/WS + correo con bandeja de salida Bull). No duplicar persistir/emitir.
- Migraciones con `pnpm migration:generate` / `migration:run`; nunca `synchronize` en producción.
- Tests: `npx jest` (unitarios en `src/**/__tests__`). Build: `nest build`; se sirve con `node dist/main` (sin watch → reiniciar tras compilar).
