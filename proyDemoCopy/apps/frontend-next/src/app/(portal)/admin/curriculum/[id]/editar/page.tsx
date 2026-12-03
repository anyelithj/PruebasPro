import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/shared/BackLink";
import { CurriculumItemForm } from "@/components/curriculum/CurriculumItemForm";
import { DetailHeader } from "@/components/shared/DetailHeader";
import { KindIcon } from "@/components/shared/KindIcon";
import { getCurriculumItem, searchCurriculumSources } from "@/lib/curriculum-api";
import { getCurrentUserPayload } from "@/lib/auth";
import { Role } from "@/lib/constants";
import { ApiError } from "@/lib/errors";
import { KIND_META } from "@/types/curriculum";
// [Página /admin/curriculum/:id/editar · 2026-11-25 · pedido del usuario]: el formulario de edición sale del detalle (que pasa a ser el BORRADOR para validar y publicar)
//   mismo CurriculumItemForm de antes (nada de su lógica cambia) · al guardar, su modal de éxito vuelve al detalle (/admin/curriculum/:id)
// [Patrón]: Container (RSC) + reutilización del formulario | [Principio]: SRP (ver ≠ editar) + DRY | [Tecnología]: Next.js Server Component (datos en el servidor)

export const metadata: Metadata = { title: "Editar recurso · Gestión", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic"; // Depende de la sesión

export default async function EditCurriculumItemPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound(); // Guardia UUID (igual que el detalle)
  let view;
  try {
    view = await getCurriculumItem(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  const { item } = view;
  // [Precarga en paralelo]: rol, «Contenido propio» y la fuente actual del recurso | `Promise.all` (ES2015) · `.catch(() => [])`: sin fuentes el formulario sigue funcionando
  const [user, ownList, currentList] = await Promise.all([
    getCurrentUserPayload(),
    searchCurriculumSources({ limit: 1 }).catch(() => []),
    item.sourceId && item.source ? searchCurriculumSources({ search: item.source, limit: 10 }).catch(() => []) : Promise.resolve([]),
  ]);
  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href={`/admin/curriculum/${item.id}`}>Volver al borrador</BackLink>
      <DetailHeader icon={<KindIcon kind={item.kind} className="size-8" />} title={`Editar · ${item.topic}`} alignTop
        meta={<span className="flex flex-wrap gap-1.5"><span className="badge bg-tone-warning-soft text-tone-warning">Editando</span><span className="badge bg-tone-brand-soft text-tone-brand">{KIND_META[item.kind].label}</span><span className="badge bg-muted text-foreground">{item.level}</span></span>}>
        <p className="mt-1 font-mono text-[11px] text-muted-foreground">{item.key} · v{item.version}</p>
      </DetailHeader>
      {/* `key={item.version}` (React): reinicia el estado del formulario cuando llega una versión nueva */}
      <CurriculumItemForm
        key={item.version}
        initial={item}
        canAdmin={user?.role === Role.ADMIN}
        ownSource={ownList.find((s) => s.isOwnContent) ?? null}
        initialSource={currentList.find((s) => s.id === item.sourceId) ?? null}
      />
    </div>
  );
}
