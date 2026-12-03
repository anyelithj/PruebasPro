import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Eye, FileText, Info, Link2, TriangleAlert } from "lucide-react"; // Iconos SVG decorativos (cada bloque lleva su título)
import { BackLink } from "@/components/shared/BackLink";
import { getCurrentUserPayload } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { getCertificateDetail } from "@/lib/quiz-api";
import { toPortalRole } from "@/components/portal/portal-role";
import { CertActionForm } from "../../CertActionForm";
import { reissueAction } from "../../actions";
import { dateTime, DiplomaPreview, Panel, TraceList } from "../../CertificateParts";
// [Página /admin/certificados/:id/editar · 2026-11-24 · diseño 3.4 «Borrador de registro del certificado»]: «Editar» de la fila navega AQUÍ
// (antes saltaba al ancla #reissue-h del detalle, que cargaba el PDF y el navegador lo descargaba) → datos del certificado (alumno y curso editables,
// el resto de solo lectura) + información del registro + trazabilidad + vista previa del diploma con marca «Vista previa» | guardar = REEMITIR (nuevo PDF, código y hash)
// [Patrón]: Container (RSC) + Server Action (reissueAction) | [Principio]: DRY (CertificateParts, CertActionForm) + SRP | Solo ADMIN (el docente solo solicita revocar)

export const metadata: Metadata = { title: "Editar certificado · Gestión", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// [ReadOnly]: campo de solo lectura con el aspecto de un control (diseño «modo solo lectura») | <dl> término/valor
function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1 text-sm">
      <dt className="font-medium">{label}</dt>
      <dd className="control flex items-center bg-muted/50 text-muted-foreground">{value}</dd>
    </div>
  );
}

export default async function EditCertificatePage(props: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([props.params, getCurrentUserPayload()]);
  if (toPortalRole(user?.role ?? null) !== "admin") redirect(`/admin/certificados/${encodeURIComponent(id)}`); // Docente → detalle (solicitar revocación)
  let c;
  try {
    c = await getCertificateDetail(id);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) notFound();
    throw err;
  }
  if (c.status === "revoked") redirect(`/admin/certificados/${encodeURIComponent(id)}`); // Revocado: no se reemite

  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href={`/admin/certificados/${c.id}`} memo="certificates">Volver al detalle</BackLink>
      {/* Aviso: el PDF firmado no se edita en sitio → se reemite (role="status", icono + texto) */}
      <p role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-tone-warning-line bg-tone-warning-soft px-4 py-3 text-sm text-tone-warning">
        <TriangleAlert aria-hidden className="size-5 shrink-0" />
        <span className="min-w-0 flex-1"><b>Edición = reemisión.</b> Al guardar se genera un PDF nuevo con código, hash y anclaje nuevos; el código anterior deja de ser válido y queda en las notas de auditoría.</span>
        <span className="rounded-md border border-tone-warning-line px-2 py-0.5 font-mono text-xs">Expediente: {c.code}</span>
      </p>

      {/* Cabecera: badges arriba · título · alumno */}
      <header className="surface flex flex-wrap items-center gap-4 p-5">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-tone-brand-soft text-tone-brand"><FileText className="size-6" /></span>
        <div className="min-w-0 flex-1">
          <p className="mb-1 flex flex-wrap gap-1.5">
            <span className="badge bg-tone-warning-soft text-tone-warning">Editando</span>
            {c.cefrLevel && <span className="badge bg-tone-brand-soft text-tone-brand">{c.cefrLevel}</span>}
            <span className="badge bg-muted text-foreground">{c.kind === "level" ? "Examen de nivel" : "Curso"}</span>
          </p>
          <h1 className="title-page">Editar certificado de {c.recipientName}</h1>
          <p className="font-mono text-xs text-muted-foreground">ID: {c.code}</p>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="data-h" className="space-y-3">
          <h2 id="data-h" className="title-section">Datos del certificado</h2>
          {/* `submitEnd` + `cancelHref`: campos en su tarjeta y «Cancelar · Reemitir» fuera, a la derecha (mismo patrón que «Nuevo certificado») */}
          <CertActionForm action={reissueAction} submitLabel="Guardar" /* [2026-11-25 · pedido del usuario]: solo «Guardar» (el aviso de arriba ya explica que se reemite) */ confirm="Se generará un PDF y un código nuevos. ¿Continuar?" submitEnd cancelHref={`/admin/certificados/${c.id}`}>
            <input type="hidden" name="id" value={c.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1 text-sm font-medium">Alumno titular<input name="recipientName" defaultValue={c.recipientName} maxLength={160} className="control w-full font-normal" /></label>
              <label className="block space-y-1 text-sm font-medium">Título acreditado (curso)<input name="courseTitle" defaultValue={c.courseTitle} maxLength={200} className="control w-full font-normal" /></label>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <ReadOnly label="Nivel MCER acreditado" value={c.cefrLevel ?? "—"} />
              <ReadOnly label="Calificación final" value={c.examScore != null ? `${c.examScore} %` : "—"} />
              <ReadOnly label="Correo del alumno" value={c.studentEmail ?? "—"} />
              <ReadOnly label="Docente" value={c.teacherName ?? "—"} />
            </dl>
            <label className="block space-y-1 text-sm font-medium">Motivo de la corrección *<textarea name="reason" required minLength={5} maxLength={500} rows={3} className="control w-full font-normal" placeholder="Ej.: el nombre del alumno tenía un error ortográfico" /></label>
          </CertActionForm>
        </section>
        <aside className="space-y-5">
          <Panel id="info-h" icon={Info} title="Información del registro">
            <dl className="space-y-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Estado</dt><dd className="font-semibold">{c.status === "valid" ? "Válido & firmado" : "Pendiente de anclaje"}</dd></div>
              <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Emitido</dt><dd>{dateTime(c.issuedAt)}</dd></div>
              <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Código</dt><dd className="font-mono text-xs">{c.code}</dd></div>
              <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Hash del expediente</dt><dd className="font-mono text-xs">#{c.pdfSha256.slice(0, 8)}</dd></div>
            </dl>
          </Panel>
          <Panel id="trace-h" icon={Link2} title="Trazabilidad del expediente"><TraceList c={c} /></Panel>
        </aside>
      </div>

      {/* Vista previa con los datos ACTUALES (marca «Vista previa»: el cambio se ve en el PDF tras reemitir) */}
      <section aria-labelledby="preview-h" className="surface space-y-3 p-4 sm:p-5">
        <h2 id="preview-h" className="title-section flex items-center gap-2"><Eye aria-hidden className="size-5 text-primary" /> Previsualización del diploma</h2>
        <DiplomaPreview c={c} draft />
      </section>
    </div>
  );
}
