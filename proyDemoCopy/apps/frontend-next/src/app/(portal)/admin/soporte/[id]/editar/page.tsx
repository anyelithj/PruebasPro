import { BackLink } from "@/components/shared/BackLink";
import { notFound } from "next/navigation";
import { getManagedFaq } from "@/lib/help-api";
import { FaqForm } from "../../FaqForm";
// [Página editar FAQ · 2026-11-22]: la abre el modal «Editar» de la tabla (EditModal, modo incrustado) | [Patrón]: Container (RSC) + Presentational | [Principio]: DRY

export const dynamic = "force-dynamic";

export default async function EditFaqPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const faq = await getManagedFaq(id).catch(() => null);
  if (!faq) notFound();
  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href="/admin/soporte" memo="support">Volver a Soporte y Guía</BackLink>
      <header>
        <h1 className="title-page">Editar pregunta frecuente</h1>
        <p className="mt-1 text-muted-foreground">{faq.question}</p>
      </header>
      <FaqForm initial={faq} />
    </div>
  );
}
