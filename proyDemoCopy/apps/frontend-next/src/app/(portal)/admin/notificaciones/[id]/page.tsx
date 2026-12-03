import { notFound } from "next/navigation";
import { BellRing } from "lucide-react";
import { BackLink } from "@/components/shared/BackLink";
import { DetailCard, DetailGrid, DetailHeader, ToneBadge } from "@/components/shared/DetailHeader";
import { RowActions } from "@/components/admin/RowActions";
import { getAnnouncement } from "@/lib/announcements-api";
import { Markdown } from "@/components/shared/Markdown"; // [2026-11-30]: mensaje con formato
import { deleteAnnouncementAction, publishAnnouncementAction } from "../actions";
// [Detalle de aviso · 2026-11-23]: Gestión → Notificaciones → Ver | MISMO DetailHeader + DetailGrid que el resto de Gestión | [Patrón]: Container (RSC) | [Principio]: DRY

export const dynamic = "force-dynamic";

export default async function AnnouncementDetailPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const a = await getAnnouncement(id).catch(() => null);
  if (!a) notFound();
  const pct = a.recipients ? Math.round((a.read / a.recipients) * 100) : 0;
  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href="/admin/notificaciones" memo="announcements">Volver a Notificaciones</BackLink>
      <DetailHeader
        icon={<BellRing className="size-6" />}
        title={a.title}
        meta={
          a.status === "draft" ? (
            <>Borrador creado el {new Date(a.sentAt).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" })} · aún no se ha enviado</>
          ) : (
            <>Enviado el {new Date(a.sentAt).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" })} · {a.recipients} destinatarios · {a.read} leídos</>
          )
        }
        actions={
          <RowActions
            title={a.title}
            editHref={`/admin/notificaciones/${a.id}/editar`}
            publish={a.status === "draft" ? { isPublished: false, toggle: publishAnnouncementAction.bind(null, a.id) } : undefined}
            onDelete={deleteAnnouncementAction.bind(null, a.id)}
            deleteTitle="Eliminar notificación de todas las bandejas"
            afterDeleteHref="/admin/notificaciones"
          />
        }
      />
      {/* [2026-11-26 · pedido del usuario]: una sola tarjeta al 100 % del contenedor → minWidth enorme = min(100%, …) = una columna a todo el ancho */}
      <DetailGrid label="Contenido de la notificación" minWidth={100_000}>
        <DetailCard title="Mensaje" badge={a.status === "draft" ? <ToneBadge tone="warning">Borrador</ToneBadge> : <ToneBadge tone={pct === 100 ? "brand" : "warning"}>{pct} % leído</ToneBadge>}>
          <Markdown text={a.body} className="rich-text text-sm" /> {/* [2026-11-30]: el mensaje del RTE se pinta con formato (render seguro) */}
          {a.href && (
            <a href={a.href} className="mt-3 inline-block text-sm text-primary hover:underline">
              Enlace de la notificación: {a.href} →
            </a>
          )}
        </DetailCard>
      </DetailGrid>
    </div>
  );
}
