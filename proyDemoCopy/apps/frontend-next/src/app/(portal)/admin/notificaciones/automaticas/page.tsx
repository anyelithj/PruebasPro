import type { Metadata } from "next";
import { BellOff, Mail, Send, Zap } from "lucide-react";
import { getCurrentUserPayload } from "@/lib/auth";
import { toPortalRole } from "@/components/portal/portal-role";
import { ManagementHeader } from "@/components/portal/ManagementHeader";
import { StatCard, StatGrid } from "@/components/portal/StatCard";
import { RowActions } from "@/components/admin/RowActions";
import { FilterPanel } from "@/components/admin/FilterPanel";
import { CATEGORY_LABEL, listRules, type NotificationRule } from "@/lib/notification-rules-api";
import { toFriendly } from "@/lib/notification-rules"; // [2026-11-27]: {x} → [dato] (sin sintaxis técnica)
import { NotificationTabs } from "../NotificationTabs";
import { resetRuleAction, toggleRuleAction } from "./actions";
// [Gestión → Notificaciones automáticas · 2026-11-26 · pedido del usuario «un módulo para gestionar las notificaciones que crea el backend»]
//   LISTAR los eventos del sistema que generan avisos (quién los recibe, categoría, correo, enviados en 30 días, estado) · ACTIVAR/DESACTIVAR · EDITAR plantillas
//   · RESTAURAR valores por defecto | datos: NestJS GET /notifications/rules (catálogo del dominio + tabla notification_rules) → nada quemado
// [Patrón]: Container (RSC) + URL State (?search=&category=&state=) | [Principio]: DRY (RowActions, FilterPanel, StatCard) | [Paradigma]: Declarativo

export const metadata: Metadata = { title: "Notificaciones automáticas · Gestión", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

interface SearchParams { search?: string; category?: string; state?: string; ok?: string }
const th = "px-4 py-3";
const td = "px-4 py-2.5";

// [matches]: búsqueda + categoría + estado | Función pura
const matches = (r: NotificationRule, sp: SearchParams) =>
  (!sp.search?.trim() || `${r.label} ${r.title} ${r.body} ${r.audience}`.toLowerCase().includes(sp.search.trim().toLowerCase())) &&
  (!sp.category || r.category === sp.category) &&
  (!sp.state || (sp.state === "on" ? r.enabled : !r.enabled));

export default async function AutomaticNotificationsPage(props: { searchParams: Promise<SearchParams> }) {
  const [sp, user] = await Promise.all([props.searchParams, getCurrentUserPayload()]);
  const role = toPortalRole(user?.role ?? null);
  let all: NotificationRule[] = [];
  let loadError: string | null = null;
  try {
    all = await listRules();
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }
  const list = all.filter((r) => matches(r, sp));
  const categories = [...new Set(all.map((r) => r.category))]; // `Set` (ES2015): solo las categorías que existen en el catálogo

  return (
    <div className="w-full space-y-5 py-4">
      <ManagementHeader role={role} active="announcements" />
      <NotificationTabs active="auto" />
      <p className="max-w-3xl text-muted-foreground">
        Avisos que el sistema envía solo cuando ocurre algo (un examen aprobado, un pago, un recurso revisado…). Decide cuáles se envían, si van también por correo y qué texto llevan.
        Cada usuario puede además apagar categorías en su propia configuración; la seguridad de la cuenta no se puede apagar.
      </p>

      {sp.ok && (
        <p role="status" className="rounded-lg border border-tone-success/30 bg-tone-success-soft px-4 py-2 text-sm text-tone-success">Notificación automática guardada.</p>
      )}

      {/* [KPIs]: totales del catálogo (BD) */}
      <StatGrid label="Resumen de notificaciones automáticas">
        <StatCard tone="brand" label="Eventos automáticos" icon={Zap} value={String(all.length)} />
        <StatCard tone="success" label="Activos" icon={Send} value={String(all.filter((r) => r.enabled).length)} />
        <StatCard tone="warning" label="Desactivados" icon={BellOff} value={String(all.filter((r) => !r.enabled).length)} />
        <StatCard tone="info" label="Enviados (30 días)" icon={Mail} value={String(all.reduce((n, r) => n + (r.sent30d ?? 0), 0))} />
      </StatGrid>

      <FilterPanel
        label="Filtros de notificaciones automáticas"
        clearHref="/admin/notificaciones/automaticas"
        search={{ value: sp.search, placeholder: "Evento, texto o destinatario…" }}
        selects={[
          { name: "category", label: "Categoría", value: sp.category, all: "Todas", options: categories.map((c) => ({ value: c, label: CATEGORY_LABEL[c] ?? c })) },
          { name: "state", label: "Estado", value: sp.state, all: "Todos", options: [{ value: "on", label: "Activo" }, { value: "off", label: "Desactivado" }] },
        ]}
      />

      {loadError ? (
        <p role="alert" className="rounded-lg border border-tone-danger-line bg-tone-danger-soft p-4 text-tone-danger">No se pudo cargar la lista: {loadError}</p>
      ) : list.length === 0 ? (
        <p role="status" className="surface p-10 text-center text-muted-foreground">No hay notificaciones automáticas con estos filtros.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th scope="col" className={th}>Evento</th>
                <th scope="col" className={th}>Quién la recibe</th>
                <th scope="col" className={th}>Categoría</th>
                <th scope="col" className={th}>Canales</th>
                <th scope="col" className={th}>Enviados (30 d)</th>
                <th scope="col" className={th}>Estado</th>
                <th scope="col" className={th}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.event} className="border-t border-border hover:bg-muted/40">
                  <td className={td}>
                    <a href={`/admin/notificaciones/automaticas/${encodeURIComponent(r.event)}`} className="font-semibold text-primary hover:underline">{r.label}</a>
                    <p className="line-clamp-1 type-meta text-muted-foreground">{toFriendly(r.title)}</p>
                  </td>
                  <td className={td}>{r.audience}</td>
                  <td className={td}><span className="badge bg-muted text-foreground">{CATEGORY_LABEL[r.category] ?? r.category}</span></td>
                  <td className={`${td} whitespace-nowrap`}>Campana{r.email ? " + correo" : ""}</td>
                  <td className={`${td} tabular-nums`}>{r.sent30d ?? 0}</td>
                  <td className={td}>
                    <span className={`badge ${r.enabled ? "bg-tone-brand-soft text-tone-brand" : "bg-tone-warning-soft text-tone-warning"}`}>{r.enabled ? "Activo" : "Desactivado"}</span>
                    {r.customized && <p className="mt-1 type-meta text-muted-foreground">Personalizado</p>}
                  </td>
                  <td className={td}>
                    {/* Ver = Editar (la página muestra la vista previa) · «Publicar/Despublicar» = Activar/Desactivar · «Eliminar» = restaurar valores por defecto */}
                    <RowActions
                      title={r.label}
                      editHref={`/admin/notificaciones/automaticas/${encodeURIComponent(r.event)}`}
                      publish={{ isPublished: r.enabled, toggle: toggleRuleAction.bind(null, r.event, !r.enabled) }}
                      publishLabel="Activar"
                      unpublishLabel="Desactivar"
                      onDelete={r.customized ? resetRuleAction.bind(null, r.event) : undefined}
                      deleteLabel="Restaurar"
                      deleteTitle={`Restaurar «${r.label}» a sus valores por defecto`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
