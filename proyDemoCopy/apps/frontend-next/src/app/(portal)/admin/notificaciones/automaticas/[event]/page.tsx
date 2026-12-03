import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Zap } from "lucide-react";
import { BackLink } from "@/components/shared/BackLink";
import { DetailHeader } from "@/components/shared/DetailHeader";
import { CATEGORY_LABEL, getRule } from "@/lib/notification-rules-api";
import { RuleForm } from "./RuleForm";
// [Editar notificación automática · 2026-11-26]: Gestión → Notificaciones automáticas → Editar (página, no modal; decisión del usuario 2026-11-23)
// [Patrón]: Container (RSC) + Presentational (RuleForm) | [Principio]: DRY (DetailHeader y BackLink de Gestión) | [Paradigma]: RSC + Server Fetch

export const metadata: Metadata = { title: "Editar notificación automática · Gestión", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function EditRulePage(props: { params: Promise<{ event: string }> }) {
  const { event } = await props.params;
  const rule = await getRule(decodeURIComponent(event)).catch(() => null);
  if (!rule) notFound();
  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href="/admin/notificaciones/automaticas">Volver a Notificaciones automáticas</BackLink>
      <DetailHeader
        icon={<Zap className="size-6" />}
        title={rule.label}
        meta={<>Categoría: {CATEGORY_LABEL[rule.category] ?? rule.category} · La recibe: {rule.audience}{rule.updatedAt ? ` · Último cambio: ${new Date(rule.updatedAt).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" })}` : ""}</>}
      />
      <RuleForm rule={rule} />
    </div>
  );
}
