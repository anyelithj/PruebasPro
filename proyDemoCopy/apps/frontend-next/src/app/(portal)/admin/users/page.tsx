import type { Metadata } from "next";
import { RememberReturn } from "@/components/shared/RememberReturn"; // [2026-10-23 · 4.º pase]: el «Volver» de los formularios regresa a esta pestaña/filtros
import Link from "next/link";
import { listUsers, listQuizzes, getExamCatalog, type AdminUser } from "@/lib/quiz-api";
import { pendingExams } from "@/components/quiz/QuizAdminTable"; // [2026-11-26]: exámenes de las tarjetas aún sin generar
import { examKindParam } from "@/components/quiz/QuizFilters";
import type { PaginatedQuizzes } from "@/types/quiz";
import { DeactivateUserButton } from "@/components/admin/DeactivateUserButton";
import { FilterPanel } from "@/components/admin/FilterPanel"; // [2026-11-18]: MISMO panel de filtros que Exámenes y Cursos (contenedor a todo el ancho + «Filtrar» y «Limpiar»)
import { RowActions } from "@/components/admin/RowActions"; // [2026-11-18]: Ver · Editar como iconos con tooltip; «Editar» abre el formulario en un modal
import { QuizAdminTable } from "@/components/quiz/QuizAdminTable";
import { QuizFilters } from "@/components/quiz/QuizFilters"; // [2026-10-31]: mismo panel que Cursos, Recursos y Actividades
import { UserStatsCards } from "@/components/admin/UserStatsCards"; // [2026-11-19]: tarjetas de resumen de usuarios (diseño docs/03)
import { ExamStatsCards } from "@/components/quiz/ExamStatsCards"; // [2026-11-19]: 4 tarjetas de resumen (diseño docs/03) con datos de la BD
import { isLanguage } from "@/lib/languages";
import { ManagementHeader } from "@/components/portal/ManagementHeader";
import { Pagination, pageSize } from "@/components/shared/Pagination"; // [2026-11-22]: paginador común (diseño 16.1)
import { CourseExamBanner } from "../certificados/CourseExamBanner";

export const metadata: Metadata = {
  title: "Gestión",
  description: "Panel de gestión de usuarios, exámenes, cursos y contenido (ADMIN).",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Tab = "usuarios" | "examenes";

interface SearchParams {
  tab?: string;
  page?: string;
  size?: string; // [2026-11-22]: filas por página («Mostrar [10 ▾]»)
  role?: string;
  search?: string;
  category?: string;
  difficulty?: string;
  language?: string; // [2026-10-31]: filtros de Exámenes
  status?: string;
  curso?: string; // [2026-11-09]: curso recién creado/editado → banner para generar su examen final
  kind?: string; // [2026-11-26]: filtro «Tipo» (practice · final · level)
}

const ROLE_LABEL: Record<string, string> = {
  USER: "Estudiante",
  TEACHER: "Docente",
  ADMIN: "Administrador",
};

const ROLE_COLOR: Record<string, string> = {
  USER: "bg-tone-brand-soft text-tone-brand",
  TEACHER: "bg-tone-info-soft text-tone-info",
  ADMIN: "bg-tone-warning-soft text-tone-warning",
};

function buildQuery(sp: SearchParams, overrides: Record<string, string>): string {
  const merged: Record<string, string> = { ...overrides };
  for (const [k, v] of Object.entries(sp)) {
    if (v !== undefined && !(k in overrides)) merged[k] = v;
  }
  return new URLSearchParams(merged).toString();
}

export default async function AdminPanelPage(props: { searchParams: Promise<SearchParams> }) {
  const sp = await props.searchParams;
  const tab: Tab = sp.tab === "examenes" ? "examenes" : "usuarios";

  return (
    // [Semántica]: <div> y no <main> → el layout del portal ya aporta el único <main> de la página
    <div className="w-full space-y-5 py-4">
      {/* [Cabecera + pestañas comunes de Gestión]: Usuarios · Exámenes · Cursos · Contenido | [Principio]: DRY */}
      <ManagementHeader role="admin" active={tab === "usuarios" ? "users" : "exams"} />

      {tab === "usuarios" ? <UsersTab sp={sp} /> : <ExamsTab sp={sp} />}
    </div>
  );
}

async function UsersTab({ sp }: { sp: SearchParams }) {
  let data: { data: AdminUser[]; total: number; page: number; limit: number };
  let error: string | null = null;
  try {
    data = await listUsers({
      page: sp.page ? parseInt(sp.page, 10) : 1,
      limit: pageSize(sp.size), // Lista blanca 10/25/50
      role: sp.role,
      search: sp.search,
    });
  } catch (err) {
    error = err instanceof Error ? err.message : "Error cargando usuarios";
    data = { data: [], total: 0, page: 1, limit: pageSize(sp.size) };
  }

  return (
    <section className="space-y-6">
      <RememberReturn memo="users" />
      <div className="flex items-start justify-between flex-wrap gap-4">
        <p className="text-muted-foreground">
          {data.total} usuario{data.total === 1 ? "" : "s"} registrado
          {data.total === 1 ? "" : "s"}.
        </p>
        <Link
          href="/admin/users/new"
          className="btn btn-primary"
        >
          + Crear usuario
        </Link>
      </div>

      {/* [Resumen · 2026-11-19]: tarjetas con el mismo diseño que Exámenes, encima de los filtros */}
      <UserStatsCards />

      {/* [Filtros · 2026-11-18]: FilterPanel (surface a todo el ancho) → buscar + rol, «Filtrar» y «Limpiar» (vuelve a la pestaña sin filtros) | GET nativo: URL compartible, funciona sin JS */}
      <FilterPanel
        label="Filtros de usuarios"
        clearHref={{ pathname: "/admin/users", query: { tab: "usuarios" } }}
        hidden={{ tab: "usuarios" }}
        search={{ value: sp.search, placeholder: "Nombre o email" }}
        selects={[{ name: "role", label: "Rol", value: sp.role, all: "Todos", options: Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label })) }]}
      />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <div className="rounded-xl border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b">
              <th className="py-3 px-4 font-semibold">Nombre</th>
              <th className="py-3 px-4 font-semibold">Email</th>
              <th className="py-3 px-4 font-semibold">Rol</th>
              <th className="py-3 px-4 font-semibold">Estado</th>
              <th className="py-3 px-4 font-semibold">Registro</th>
              <th className="py-3 px-4 font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {data.data.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted-foreground">
                  Sin usuarios. Usa &quot;+ Crear usuario&quot; arriba.
                </td>
              </tr>
            ) : (
              data.data.map((u) => (
                <tr key={u.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="py-2 px-4">
                    {u.firstName} {u.lastName}
                  </td>
                  <td className="py-2 px-4 font-mono text-xs">{u.email}</td>
                  <td className="py-2 px-4">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        ROLE_COLOR[u.role] ?? ""
                      }`}
                    >
                      {ROLE_LABEL[u.role] ?? u.role}
                    </span>
                  </td>
                  <td className="py-2 px-4">
                    {u.isActive ? (
                      <span className="text-tone-brand">Activo</span>
                    ) : (
                      <span className="text-muted-foreground">Inactivo</span>
                    )}
                  </td>
                  <td className="py-2 px-4 text-muted-foreground">
                    {new Date(u.createdAt).toLocaleDateString("es-ES", {
                      year: "numeric",
                      month: "short",
                      day: "2-digit",
                    })}
                  </td>
                  <td className="py-2 px-4">
                    {/* [Acciones · 2026-11-18]: iconos con tooltip (Ver · Editar en modal) + Desactivar/Habilitar | [Principio]: DRY (mismo RowActions que Cursos, Exámenes y Recursos) */}
                    <div className="flex flex-wrap items-center gap-2">
                      <RowActions title={`${u.firstName} ${u.lastName}`} viewHref={`/admin/users/${u.id}`} editHref={`/admin/users/${u.id}/edit`} deleteTitle="" />
                      <DeactivateUserButton icon userId={u.id} userName={`${u.firstName} ${u.lastName}`} isActive={u.isActive} />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={data.page} pages={Math.max(1, Math.ceil(data.total / data.limit))} total={data.total} size={data.limit} noun="usuarios registrados" pathname="/admin/users" query={{ ...sp, tab: "usuarios" }} />
    </section>
  );
}

async function ExamsTab({ sp }: { sp: SearchParams }) {
  const activeLanguage = isLanguage(sp.language) ? sp.language : undefined; // Validado contra el SSOT (un código raro = «Todos»)
  let data: PaginatedQuizzes;
  let error: string | null = null;
  try {
    data = await listQuizzes({
      page: sp.page ? parseInt(sp.page, 10) : 1,
      limit: pageSize(sp.size), // Lista blanca 10/25/50
      category: sp.category,
      difficulty: sp.difficulty,
      language: activeLanguage,
      search: sp.search,
      status: sp.status,
      kind: examKindParam(sp.kind), // [2026-11-26]: «Tipo» elegido o todos · [2026-11-09]: también los finales de curso y de nivel
      publishedOnly: false, // [2026-10-25]: Gestión lista también los borradores (antes un examen recién creado no aparecía en la tabla)
    });
  } catch (err) {
    error = err instanceof Error ? err.message : "Error cargando exámenes";
    data = { data: [], total: 0, page: 1, limit: pageSize(sp.size) };
  }

  return (
    <section className="space-y-6">
      <RememberReturn memo="exams" />
      <div className="flex items-start justify-between flex-wrap gap-4">
        <p className="text-muted-foreground">
          {data.total} {data.total === 1 ? "examen" : "exámenes"} en la plataforma.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {/* [2026-11-26 · RF-154]: consignas de Reading/Listening/Writing/Speaking del examen de nivel + revisión docente (Angular /evaluacion/gestion → `<a>`) */}
          <a href="/evaluacion/gestion" className="btn btn-outline">Consignas del examen de nivel</a>
          <Link
            href="/quiz/create"
            className="btn btn-primary"
          >
            + Crear examen
          </Link>
        </div>
      </div>

      {/* [Resumen · 2026-11-19]: convocatorias abiertas, calificados hoy, aprobación global y pendientes orales — encima de los filtros como en el diseño 03 */}
      <ExamStatsCards />

      {sp.curso && <CourseExamBanner courseId={sp.curso} />}
      <QuizFilters sp={{ ...sp, tab: "examenes" }} pathname="/admin/users" activeLanguage={activeLanguage} />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <QuizAdminTable quizzes={data.data} pending={sp.status === "published" ? [] : pendingExams(await getExamCatalog().catch(() => []), data.data, { kind: sp.kind, language: activeLanguage, search: sp.search })} />

      <Pagination page={data.page} pages={Math.max(1, Math.ceil(data.total / data.limit))} total={data.total} size={data.limit} noun="exámenes registrados" pathname="/admin/users" query={{ ...sp, tab: "examenes" }} />
    </section>
  );
}
