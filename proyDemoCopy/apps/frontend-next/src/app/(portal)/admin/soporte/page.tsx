import type { Metadata } from "next";
import Link from "next/link";
import { Archive, CheckCircle2, CircleHelp, Plus, Tags } from "lucide-react";
import { getCurrentUserPayload } from "@/lib/auth";
import { toPortalRole } from "@/components/portal/portal-role";
import { ManagementHeader } from "@/components/portal/ManagementHeader";
import { StatCard, StatGrid } from "@/components/portal/StatCard"; // MISMA fila de KPIs que el resto de Gestión (diseño 16.1)
import { RememberReturn } from "@/components/shared/RememberReturn";
import { RowActions } from "@/components/admin/RowActions"; // Ver · Editar (modal) · Publicar/Archivar · Eliminar con icono + tooltip
import { FilterPanel } from "@/components/admin/FilterPanel";
import { Pagination, paginate } from "@/components/shared/Pagination";
import { FAQ_ROLE_LABEL, FAQ_ROLES, listManagedFaqs, type FaqRow } from "@/lib/help-api";
import { deleteFaqAction, toggleFaqAction } from "./actions";
// [Gestión → Soporte y Guía · 2026-11-22 · diseño 16.1]: CRUD de las preguntas frecuentes de Ayuda (antes se creaban desde /ayuda/faq)
// Estructura uniforme con el resto de Gestión: cabecera + pestañas · barra (resumen + botón primario) · KPIs · FilterPanel (Filtrar/Limpiar) · tabla con RowActions · Pagination
// [Datos]: NestJS GET /help/faqs/manage (tabla faqs) → nada quemado | [Patrón]: Container (RSC) + URL State (?search=&categoria=&rol=&estado=&page=) | [Principio]: DRY (piezas comunes) + SRP | [Paradigma]: Declarativo + Funcional

export const metadata: Metadata = { title: "Soporte y Guía · Gestión", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

interface SearchParams {
  search?: string;
  categoria?: string;
  rol?: string;
  estado?: string;
  page?: string;
  size?: string; // [2026-11-22]: filas por página («Mostrar [10 ▾]»)
  ok?: string; // «creada» | «editada» tras guardar el formulario
}

const nf = new Intl.NumberFormat("es"); // `Intl.NumberFormat` (ECMA-402)
const df = new Intl.DateTimeFormat("es", { day: "2-digit", month: "short", year: "numeric" });
const th = "px-4 py-3";
const td = "px-4 py-2.5";

// [matches]: filtro puro (búsqueda sin mayúsculas en pregunta y respuesta + categoría, rol y estado) | [Paradigma]: Funcional
const matches = (f: FaqRow, sp: SearchParams) => {
  const q = sp.search?.trim().toLowerCase();
  return (
    (!q || `${f.question} ${f.answer}`.toLowerCase().includes(q)) &&
    (!sp.categoria || f.category === sp.categoria) &&
    (!sp.rol || f.role === sp.rol) &&
    (!sp.estado || f.status === sp.estado)
  );
};

export default async function SupportPage(props: { searchParams: Promise<SearchParams> }) {
  const [sp, user] = await Promise.all([props.searchParams, getCurrentUserPayload()]);
  const role = toPortalRole(user?.role ?? null);
  let all: FaqRow[] = [];
  let loadError: string | null = null;
  try {
    all = await listManagedFaqs();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }
  const list = all.filter((f) => matches(f, sp));
  const pg = paginate(list, sp.page, sp.size);
  // `new Set` (ES2015): categorías distintas (filtro y KPI)
  const categories = [...new Set(all.map((f) => f.category))].sort();
  const published = all.filter((f) => f.status === "published").length;

  return (
    <div className="w-full space-y-5 py-4">
      <RememberReturn memo="support" />
      <ManagementHeader role={role} active="support" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-muted-foreground">
          Preguntas frecuentes que ven los usuarios en Ayuda y que el Agente Guía usa para responder.{" "}
          <b className="text-foreground">
            {nf.format(list.length)} {list.length === 1 ? "pregunta" : "preguntas"}
          </b>
          .
        </p>
        <Link href="/admin/soporte/nuevo" className="btn btn-primary">
          <Plus aria-hidden className="size-4" /> Crear pregunta frecuente
        </Link>
      </div>

      {sp.ok && (
        <p role="status" className="rounded-lg border border-tone-success/30 bg-tone-success-soft px-4 py-2 text-sm text-tone-success">
          Pregunta {sp.ok === "editada" ? "editada" : "creada"} correctamente.
        </p>
      )}

      <StatGrid label="Resumen de Soporte y Guía">
        <StatCard label="Total preguntas" icon={CircleHelp} value={nf.format(all.length)} footer={<span>{nf.format(published)} publicadas en Ayuda</span>} />
        <StatCard label="Categorías activas" icon={Tags} tone="info" value={nf.format(categories.length)} footer={<span className="truncate">{categories.join(", ") || "—"}</span>} />
        <StatCard
          label="Publicadas"
          icon={CheckCircle2}
          tone="success"
          value={nf.format(published)}
          footer={<span>{all.length ? `${nf.format(Math.round((published / all.length) * 100))} % del total` : "—"}</span>}
        />
        <StatCard label="Archivadas" icon={Archive} tone="warning" value={nf.format(all.length - published)} footer={<span>No se muestran en Ayuda</span>} />
      </StatGrid>

      <FilterPanel
        label="Filtrar preguntas frecuentes"
        clearHref={{ pathname: "/admin/soporte", query: {} }}
        search={{ value: sp.search, placeholder: "Buscar por término o palabra clave…" }}
        selects={[
          { name: "categoria", label: "Categoría", value: sp.categoria, all: "Todas", options: categories.map((c) => ({ value: c, label: c })) },
          { name: "rol", label: "Dirigida a", value: sp.rol, all: "Todos", options: FAQ_ROLES.map((r) => ({ value: r, label: FAQ_ROLE_LABEL[r] })) },
          { name: "estado", label: "Estado", value: sp.estado, all: "Todos", options: [{ value: "published", label: "Publicada" }, { value: "archived", label: "Archivada" }] },
        ]}
      />

      {loadError && (
        <p role="alert" className="rounded-lg border border-tone-danger-line bg-tone-danger-soft p-4 text-tone-danger">
          No se pudieron cargar las preguntas: {loadError}
        </p>
      )}

      {list.length === 0 && !loadError ? (
        <div role="status" className="surface p-10 text-center">
          <CircleHelp aria-hidden className="mx-auto size-10 text-tone-brand" />
          <p className="mt-2 text-muted-foreground">No hay preguntas frecuentes con estos filtros.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th scope="col" className={th}>Pregunta</th>
                <th scope="col" className={th}>Categoría</th>
                <th scope="col" className={th}>Dirigida a</th>
                <th scope="col" className={th}>Idioma</th>
                <th scope="col" className={th}>Estado</th>
                <th scope="col" className={th}>Última revisión</th>
                <th scope="col" className={th}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pg.rows.map((f) => {
                const isPublished = f.status === "published";
                return (
                  <tr key={f.id} className="border-t border-border hover:bg-muted/40">
                    <td className={`${td} max-w-sm`}>
                      <Link href={`/admin/soporte/${f.id}`} className="block truncate font-semibold hover:text-primary">
                        {f.question}
                      </Link>
                      <span className="block truncate type-meta text-muted-foreground">{f.answer}</span>
                    </td>
                    <td className={td}>
                      <span className="badge bg-tone-brand-soft text-tone-brand">{f.category}</span>
                    </td>
                    <td className={`${td} whitespace-nowrap`}>{FAQ_ROLE_LABEL[f.role]}</td>
                    <td className={`${td} font-mono text-xs uppercase`}>{f.locale}</td>
                    <td className={td}>
                      {/* [A11y]: el estado va en texto, no solo en el color */}
                      <span className={`badge ${isPublished ? "bg-tone-success-soft text-tone-success" : "bg-tone-warning-soft text-tone-warning"}`}>{isPublished ? "Publicada" : "Archivada"}</span>
                    </td>
                    <td className={`${td} whitespace-nowrap text-xs`}>{df.format(new Date(f.reviewedAt))}</td>
                    <td className={td}>
                      {/* `.bind(null, …)` (JS): Server Action con el id ya enlazado → RowActions solo la invoca */}
                      <RowActions
                        title={f.question}
                        viewHref={`/admin/soporte/${f.id}`}
                        editHref={`/admin/soporte/${f.id}/editar`}
                        publish={{ isPublished, toggle: toggleFaqAction.bind(null, f.id, isPublished) }}
                        onDelete={deleteFaqAction.bind(null, f.id)}
                        deleteTitle="Eliminar pregunta frecuente"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} noun="preguntas registradas" pathname="/admin/soporte" query={{ ...sp, ok: undefined }} />
    </div>
  );
}
