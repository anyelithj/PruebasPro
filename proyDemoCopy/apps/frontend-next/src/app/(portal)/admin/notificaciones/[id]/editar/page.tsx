import { notFound } from "next/navigation";
import { BackLink } from "@/components/shared/BackLink";
import { getAnnouncement } from "@/lib/announcements-api";
import { AnnouncementForm } from "../../AnnouncementForm";
// [Editar notificación · 2026-11-23]: Gestión → Notificaciones → Editar (página, no modal) | [Patrón]: Container (RSC) + Presentational | [Principio]: DRY

export const dynamic = "force-dynamic";

export default async function EditAnnouncementPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const a = await getAnnouncement(id).catch(() => null);
  if (!a) notFound();
  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href="/admin/notificaciones" memo="announcements">Volver a Notificaciones</BackLink>
      <header>
        <h1 className="title-page">Editar notificación</h1>
        <p className="mt-1 text-muted-foreground">{a.title}</p>
      </header>
      <AnnouncementForm initial={a} />
    </div>
  );
}
