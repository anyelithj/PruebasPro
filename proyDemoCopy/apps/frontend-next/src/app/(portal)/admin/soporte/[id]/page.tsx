import { notFound } from "next/navigation";
import { CircleHelp } from "lucide-react";
import { BackLink } from "@/components/shared/BackLink";
import { DetailCard, DetailGrid, DetailHeader, ToneBadge } from "@/components/shared/DetailHeader";
import { RowActions } from "@/components/admin/RowActions";
import { FAQ_ROLE_LABEL, getManagedFaq } from "@/lib/help-api";
import { deleteFaqAction, toggleFaqAction } from "../actions";
// [Detalle FAQ · 2026-11-22]: Gestión → Soporte y Guía → Ver | MISMO DetailHeader + DetailGrid que el resto de Gestión | [Patrón]: Container (RSC) | [Principio]: DRY

export const dynamic = "force-dynamic";

export default async function FaqDetailPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const faq = await getManagedFaq(id).catch(() => null);
  if (!faq) notFound();
  const isPublished = faq.status === "published";
  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href="/admin/soporte" memo="support">Volver a Soporte y Guía</BackLink>
      <DetailHeader
        icon={<CircleHelp className="size-6" />}
        title={faq.question}
        meta={
          <>
            {faq.category} · {FAQ_ROLE_LABEL[faq.role]} · <span className="font-mono uppercase">{faq.locale}</span> · revisada el {new Date(faq.reviewedAt).toLocaleDateString("es")}
          </>
        }
        actions={
          <RowActions
            title={faq.question}
            editHref={`/admin/soporte/${faq.id}/editar`}
            publish={{ isPublished, toggle: toggleFaqAction.bind(null, faq.id, isPublished) }}
            onDelete={deleteFaqAction.bind(null, faq.id)}
            deleteTitle="Eliminar pregunta frecuente"
            afterDeleteHref="/admin/soporte"
          />
        }
      />
      <DetailGrid label="Contenido de la pregunta">
        <DetailCard title="Respuesta" badge={<ToneBadge tone={isPublished ? "brand" : "warning"}>{isPublished ? "Publicada" : "Archivada"}</ToneBadge>}>
          <p className="whitespace-pre-line text-sm">{faq.answer}</p>
          {faq.manualSlug && (
            <a href={`/ayuda/manual/${faq.manualSlug}`} className="mt-3 inline-block text-sm text-primary hover:underline">
              Leer en el manual →
            </a>
          )}
        </DetailCard>
      </DetailGrid>
    </div>
  );
}
