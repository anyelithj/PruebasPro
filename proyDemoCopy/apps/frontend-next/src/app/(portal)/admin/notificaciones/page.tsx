import type { Metadata } from "next";
import { BellRing, Eye, Mail, Plus, Users } from "lucide-react";
import { getCurrentUserPayload } from "@/lib/auth";
import { toPortalRole } from "@/components/portal/portal-role";
import { ManagementHeader } from "@/components/portal/ManagementHeader";
import { StatCard, StatGrid } from "@/components/portal/StatCard"; // MISMA fila de KPIs que el resto de Gestión
import { RememberReturn } from "@/components/shared/RememberReturn";
import { RowActions } from "@/components/admin/RowActions"; // Ver · Editar · Eliminar con icono + tooltip
import { FilterPanel } from "@/components/admin/FilterPanel";
import { Pagination, paginate } from "@/components/shared/Pagination";
import { listAnnouncements, type AnnouncementRow } from "@/lib/announcements-api";
import { deleteAnnouncementAction, publishAnnouncementAction } from "./actions";
import { plainText } from "@/lib/rich-format"; // [2026-11-30]: vista de una línea del mensaje con formato
import { NotificationTabs } from "./NotificationTabs"; // [2026-11-26]: pestañas Avisos manuales · Notificaciones automáticas
// [Gestión → Notificaciones · 2026-11-23]: CRUD de los avisos manuales de la campana (antes solo se podían ENVIAR desde /notificaciones/enviar; no se editaban ni borraban)
// CREAR → «+ Enviar aviso» (Angular /notificaciones/enviar: destinatario usuario, rol o todos) · LISTAR aquí · VER · EDITAR (todas las copias) · ELIMINAR (de todas las bandejas)
// Los avisos AUTOMÁTICOS los genera el sistema por eventos · [2026-11-26]: se gestionan en la pestaña «Notificaciones automáticas» (/admin/notificaciones/automaticas)
// [Datos]: NestJS GET /notifications/announcements (tabla notifications agrupada) → nada quemado | [Patrón]: Container (RSC) + URL State (?search=&page=&size=) | [Principio]: DRY (mismas piezas que Soporte y Guía) | [Paradigma]: Declarativo

export const metadata: Metadata = { title: "Notificaciones · Gestión", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

interface SearchParams {
  search?: string;
  page?: string;
  size?: string;
  ok?: string;
  creada?: string; // [2026-11-24]: vuelve de «Crear notificación» → aviso «Borrador creado»
}

const nf = new Intl.NumberFormat("es");
const df = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }); // «23 nov 2026, 14:32»
const th = "px-4 py-3";
const td = "px-4 py-2.5";

// [matches]: búsqueda sin mayúsculas en título y mensaje | función pura
const matches = (a: AnnouncementRow, q?: string) => !q?.trim() || `${a.title} ${a.body}`.toLowerCase().includes(q.trim().toLowerCase());

export default async function AnnouncementsPage(props: { searchParams: Promise<SearchParams> }) {
  const [sp, user] = await Promise.all([props.searchParams, getCurrentUserPayload()]);
  const role = toPortalRole(user?.role ?? null);
  let all: AnnouncementRow[] = [];
  let loadError: string | null = null;
  try {
    all = await listAnnouncements();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }
  const list = all.filter((a) => matches(a, sp.search));
  const pg = paginate(list, sp.page, sp.size);
  const recipients = all.reduce((s, a) => s + a.recipients, 0); // `reduce` (ES5)
  const read = all.reduce((s, a) => s + a.read, 0);
  const drafts = all.filter((a) => a.status === "draft").length; // [2026-11-24]: pendientes de aprobar

  return (
    <div className="w-full space-y-5 py-4">
      <RememberReturn memo="announcements" />
      <ManagementHeader role={role} active="announcements" />
      <NotificationTabs active="manual" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-muted-foreground">
          Notificaciones que enviaste a la campana de los usuarios. Puedes crearlas, verlas, editarlas o retirarlas de todas las bandejas.{" "}
          <b className="text-foreground">{nf.format(list.length)} {list.length === 1 ? "notificación" : "notificaciones"}</b>.
        </p>
        {/* `<a>` (no Link): «Crear notificación» abre el formulario de envío de Angular (/notificaciones/enviar: usuario, rol o todos) (rewrite) → navegación completa */}
        <a href="/notificaciones/enviar" className="btn btn-primary">
          <Plus aria-hidden className="size-4" /> Crear notificación
        </a>
      </div>

      {sp.ok && (
        <p role="status" className="rounded-lg border border-tone-success/30 bg-tone-success-soft px-4 py-2 text-sm text-tone-success">
          Notificación editada correctamente en todas las bandejas.
        </p>
      )}

      {sp.creada && (
        <p role="status" className="rounded-lg border border-tone-success/30 bg-tone-success-soft px-4 py-2 text-sm text-tone-success">
          Notificación guardada como borrador. Revísala y pulsa «Publicar» para enviarla.
        </p>
      )}

      <StatGrid label="Resumen de notificaciones">
        <StatCard label="Notificaciones enviadas" icon={BellRing} value={nf.format(all.length - drafts)} footer={<span>{nf.format(drafts)} en borrador por aprobar</span>} />
        <StatCard label="Entregas" icon={Users} tone="info" value={nf.format(recipients)} footer={<span>Bandejas que recibieron una notificación</span>} />
        <StatCard label="Leídos" icon={Eye} tone="success" value={nf.format(read)} footer={<span>{recipients ? `${nf.format(Math.round((read / recipients) * 100))} % de las entregas` : "—"}</span>} />
        <StatCard label="Sin leer" icon={Mail} tone="warning" value={nf.format(recipients - read)} footer={<span>Pendientes en las campanas</span>} />
      </StatGrid>

      <FilterPanel label="Filtrar notificaciones" clearHref={{ pathname: "/admin/notificaciones", query: {} }} search={{ value: sp.search, placeholder: "Buscar por título o mensaje…" }} />

      {loadError && (
        <p role="alert" className="rounded-lg border border-tone-danger-line bg-tone-danger-soft p-4 text-tone-danger">
          No se pudieron cargar las notificaciones: {loadError}
        </p>
      )}

      {list.length === 0 && !loadError ? (
        <div role="status" className="surface p-10 text-center">
          <BellRing aria-hidden className="mx-auto size-10 text-tone-brand" />
          <p className="mt-2 text-muted-foreground">Aún no hay notificaciones enviadas con estos filtros.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th scope="col" className={th}>Notificación</th>
                <th scope="col" className={th}>Estado</th>
                <th scope="col" className={th}>Fecha</th>
                <th scope="col" className={th}>Destinatarios</th>
                <th scope="col" className={th}>Leído</th>
                <th scope="col" className={th}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pg.rows.map((a) => (
                <tr key={a.id} className="border-t border-border hover:bg-muted/40">
                  <td className={`${td} max-w-md`}>
                    <a href={`/admin/notificaciones/${a.id}`} className="block truncate font-semibold hover:text-primary">{a.title}</a>
                    <span className="block truncate type-meta text-muted-foreground">{plainText(a.body)}</span>
                  </td>
                  <td className={td}>
                    {/* [Estado · 2026-11-24]: texto + color (el significado nunca va solo en el color) */}
                    <span className={`badge ${a.status === "draft" ? "bg-tone-warning-soft text-tone-warning" : "bg-tone-success-soft text-tone-success"}`}>{a.status === "draft" ? "Borrador" : "Publicada"}</span>
                  </td>
                  <td className={`${td} whitespace-nowrap text-xs`}><time dateTime={a.sentAt}>{df.format(new Date(a.sentAt))}</time></td>
                  <td className={td}>{nf.format(a.recipients)}</td>
                  <td className={`${td} whitespace-nowrap`}>
                    {/* [A11y]: valor en texto, la barra es apoyo visual */}
                    <span className="text-xs font-semibold">{nf.format(a.read)} / {nf.format(a.recipients)}</span>
                    <span aria-hidden className="mt-1 block h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${a.recipients ? Math.round((a.read / a.recipients) * 100) : 0}%` }} />
                    </span>
                  </td>
                  <td className={td}>
                    <RowActions
                      title={a.title}
                      viewHref={`/admin/notificaciones/${a.id}`}
                      editHref={`/admin/notificaciones/${a.id}/editar`}
                      publish={a.status === "draft" ? { isPublished: false, toggle: publishAnnouncementAction.bind(null, a.id) } : undefined}
                      onDelete={deleteAnnouncementAction.bind(null, a.id)}
                      deleteTitle={a.status === "draft" ? "Eliminar borrador" : "Eliminar notificación de todas las bandejas"}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} noun="notificaciones enviadas" pathname="/admin/notificaciones" query={{ ...sp, ok: undefined, creada: undefined }} />
    </div>
  );
}
