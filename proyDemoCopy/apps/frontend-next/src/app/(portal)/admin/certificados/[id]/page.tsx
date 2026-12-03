import { VERIFY_PREFIX } from "@/config/angular"; // [Caso E]: ruta única de verificación pública
import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Download, ExternalLink, Eye, FileText, Fingerprint, Link2, Lock, Pencil, Printer, Share2, ShieldCheck, TriangleAlert } from "lucide-react"; // [2026-11-22 · diseño 3.4]: iconos SVG decorativos (cada dato lleva su texto)
import { notFound } from "next/navigation";
import { BackLink } from "@/components/shared/BackLink";
import { getCurrentUserPayload } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { getCertificateDetail } from "@/lib/quiz-api";
import { toPortalRole } from "@/components/portal/portal-role";
import { Tip } from "@/components/ui/tooltip"; // [2026-11-25]: tooltip de las acciones de solo icono
import { CertActionForm } from "../CertActionForm";
import { ShareCredentialButton } from "../ShareCredentialButton";
import { notesAction, revokeFormAction, revokeRequestAction } from "../actions";
import { dateTime, DiplomaPreview, HoursCard, IntegrityPanel, Panel, PermissionsPanel, TraceList } from "../CertificateParts"; // [2026-11-24]: piezas compartidas con «Editar»
// [Detalle del certificado · 2026-11-09 · RF-32]: datos del alumno y del curso, SHA-256, estado, anclaje en Sepolia (Etherscan), código y auditoría
// ADMIN: notas de auditoría y revocar («Editar» = página /editar con la reemisión, 2026-11-24) · DOCENTE (sus cursos): ver y solicitar revocación

export const metadata: Metadata = { title: "Certificado · Gestión", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUS = {
  valid: { text: "Válido & firmado", cls: "bg-tone-success-soft text-tone-success" },
  pending: { text: "Pendiente de anclaje", cls: "bg-tone-warning-soft text-tone-warning" },
  revoked: { text: "Revocado", cls: "bg-tone-danger-soft text-tone-danger" },
} as const;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
      <dt className="type-meta font-semibold text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export default async function CertificateDetailPage(props: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([props.params, getCurrentUserPayload()]);
  const admin = toPortalRole(user?.role ?? null) === "admin";
  let c;
  try {
    c = await getCertificateDetail(id);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) notFound();
    throw err;
  }
  const st = STATUS[c.status];
  const pdfUrl = `/api/certificates/${encodeURIComponent(c.id)}/pdf`; // BFF → NestJS GET /certificates/:id/pdf (mismos permisos)
  const verifyPath = `${VERIFY_PREFIX}/${encodeURIComponent(c.code)}`; // Verificación pública por código
  // [LinkedIn · 2026-11-25 · diseño 34.1]: «Añadir a tu perfil» (URL pública de LinkedIn `profile/add`, sin API ni token) con los datos del certificado de la BD | `URLSearchParams` (Web API): codifica cada valor
  const issued = new Date(c.issuedAt);
  const linkedInUrl = `https://www.linkedin.com/profile/add?${new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: c.courseTitle,
    organizationName: c.template?.institution || "Aula de Idiomas",
    issueYear: String(issued.getFullYear()),
    issueMonth: String(issued.getMonth() + 1),
    certId: c.code,
    ...(c.verifyUrl?.startsWith("http") ? { certUrl: c.verifyUrl } : {}), // LinkedIn solo acepta URL absoluta
  })}`;

  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href="/admin/certificados" memo="certificates">Volver a Certificados</BackLink>
      {/* [Aviso · 2026-11-22 · diseño 3.4 borrador]: mientras falta el anclaje, banda ámbar con el expediente (role="status", texto + icono) */}
      {c.status === "pending" && (
        <p role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-tone-warning-line bg-tone-warning-soft px-4 py-3 text-sm text-tone-warning">
          <TriangleAlert aria-hidden className="size-5 shrink-0" />
          <span className="min-w-0 flex-1"><b>Pendiente de anclaje en Sepolia.</b> Mientras tanto el certificado se verifica por su código.</span>
          <span className="rounded-md border border-tone-warning-line px-2 py-0.5 font-mono text-xs">Expediente: {c.code}</span>
        </p>
      )}
      {/* [Cabecera · 2026-11-25 · diseño 34.1 + «deje solo los iconos y distribuya bien»]: izquierda = badges, código, alumno y 4 datos clave (sin huecos);
          derecha = acciones secundarias SOLO icono (Tip + aria-label) y la columna de acciones primarias del diseño 34.1 | grid → sin espacios vacíos en ningún ancho */}
      <header className="surface grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="min-w-0 space-y-3">
          <div className="flex items-start gap-4">
            <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-tone-brand-soft text-tone-brand"><FileText className="size-6" /></span>
            <div className="min-w-0 flex-1">
              <p className="mb-1 flex flex-wrap gap-1.5">
                <span className={`badge ${st.cls}`}>{st.text}</span>
                {c.cefrLevel && <span className="badge bg-tone-brand-soft text-tone-brand">{c.cefrLevel}</span>}
                <span className="badge bg-muted text-foreground">{c.kind === "level" ? "Examen de nivel" : "Curso"}</span>
                {c.revokeRequestedAt && c.status !== "revoked" && <span className="badge bg-tone-warning-soft text-tone-warning">Revocación solicitada</span>}
              </p>
              <h1 className="title-page break-all font-mono">{c.code}.pdf</h1>
              <p className="type-meta text-muted-foreground">{c.recipientName} · {c.courseTitle}</p>
            </div>
            {/* Acciones secundarias: SOLO icono + tooltip (Tip, Radix) · nombre accesible «Acción: código» */}
            <span className="flex shrink-0 gap-1">
              {admin && c.status !== "revoked" && (
                <Tip label="Editar"><Link href={`/admin/certificados/${c.id}/editar`} aria-label={`Editar: ${c.code}`} className="btn btn-outline btn-sm size-9 p-0"><Pencil aria-hidden className="size-4" /></Link></Tip>
              )}
              <Tip label="Verificación pública"><a href={verifyPath} target="_blank" rel="noopener noreferrer" aria-label={`Verificación pública: ${c.code}`} className="btn btn-outline btn-sm size-9 p-0"><ShieldCheck aria-hidden className="size-4" /></a></Tip>
              <Tip label="Imprimir"><a href={`${pdfUrl}?inline=1`} target="_blank" rel="noopener noreferrer" aria-label={`Imprimir: ${c.code}`} className="btn btn-outline btn-sm size-9 p-0"><Printer aria-hidden className="size-4" /></a></Tip>
            </span>
          </div>
          {/* Datos clave (diseño 34.1: Expedición · ID credencial · Vigencia · Nivel MCER) → <dl> en rejilla auto-fill */}
          <dl className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
            {[
              ["Expedición", dateTime(c.issuedAt)],
              ["ID credencial", c.code],
              ["Vigencia", c.status === "revoked" ? "Revocado" : "Permanente"],
              ["Nivel MCER", c.cefrLevel ?? "—"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-border bg-muted/40 px-3 py-2">
                <dt className="title-overline text-muted-foreground">{k}</dt>
                <dd className="truncate text-sm font-semibold" title={v}>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        {/* Acciones primarias (diseño 34.1): descargar · verificar en blockchain · LinkedIn · compartir enlace público */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:flex-col">
          <a href={pdfUrl} download className="btn btn-primary btn-sm w-full justify-center"><Download aria-hidden className="size-4" /> Descargar PDF firmado</a>
          {/* Sin anclaje aún → la verificación pública por código (la transacción en Sepolia aparece al anclar) */}
          <a href={c.explorerUrl ?? verifyPath} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm w-full justify-center"><BadgeCheck aria-hidden className="size-4" /> Verificar en Blockchain (Sepolia)</a>
          {c.status !== "revoked" && (
            <a href={linkedInUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm w-full justify-center bg-muted/60"><Share2 aria-hidden className="size-4 text-primary" /> Añadir a LinkedIn</a>
          )}
          {c.status !== "revoked" && <ShareCredentialButton path={c.verifyUrl ?? verifyPath} title={`${c.courseTitle} · ${c.recipientName}`} />}
        </div>
      </header>

      {/* [Visor + paneles · 2026-11-24]: el diploma en HTML con los datos del PDF (antes un <iframe> del PDF: en blanco o se DESCARGABA al abrir la página)
          · Integridad, Permisos y Trazabilidad a la derecha · el PDF original se abre en otra pestaña («Ver PDF original») */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
        <section aria-labelledby="preview-h" className="surface space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="preview-h" className="title-section flex items-center gap-2"><Eye aria-hidden className="size-5 text-primary" /> Previsualización del diploma</h2>
            <a href={`${pdfUrl}?inline=1`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><ExternalLink aria-hidden className="size-4" /> Ver PDF original</a>
          </div>
          <DiplomaPreview c={c} />
        </section>
        {/* [2026-11-25 · pedido del usuario «hay huecos debajo del diploma»]: horas y «Datos del certificado» van en la MISMA columna del diploma
            → la columna izquierda ya no queda más corta que los paneles de la derecha */}
        <HoursCard c={c} />

        <section aria-labelledby="data-h" className="surface p-5">
          <h2 id="data-h" className="title-section mb-2">Datos del certificado</h2>
          <dl className="divide-y divide-border">
            <Row label="Alumno">{c.recipientName}{c.studentEmail && <span className="block type-meta text-muted-foreground">{c.studentEmail}</span>}</Row>
            <Row label="Curso / nivel">
              {c.courseId ? <Link href={`/courses/${c.courseId}`} className="hover:underline">{c.courseTitle}</Link> : c.courseTitle}
              {c.cefrLevel ? ` · ${c.cefrLevel}` : ""}
              {c.currentCourseTitle && c.currentCourseTitle !== c.courseTitle && (
                <span className="block type-meta text-muted-foreground">Nombre actual del curso: {c.currentCourseTitle}</span>
              )}
            </Row>
            <Row label="Docente">{c.teacherName ?? "—"}</Row>
            <Row label="Avance del curso">{c.progress != null ? `${c.progress} %` : "—"}</Row>
            <Row label="Nota del examen">{c.examScore != null ? `${c.examScore} %` : "—"}{c.quizId && <Link href={`/quiz/${c.quizId}`} className="ml-2 type-meta text-primary hover:underline">Ver examen</Link>}</Row>
            <Row label="Emitido">{dateTime(c.issuedAt)}</Row>
            <Row label="Hash SHA-256 del PDF"><code className="text-xs">{c.pdfSha256}</code></Row>
            <Row label="Transacción (Sepolia)">
              {c.anchorTxHash ? (
                <a href={c.explorerUrl ?? "#"} target="_blank" rel="noopener noreferrer" className="font-mono text-xs text-primary hover:underline">{c.anchorTxHash} ↗</a>
              ) : (
                <span className="text-muted-foreground">Pendiente de anclaje (el certificado se verifica por código mientras tanto)</span>
              )}
            </Row>
            {c.status === "revoked" && <Row label="Revocado">{dateTime(c.revokedAt)} · {c.revokeReason}</Row>}
            {c.revokeRequestReason && <Row label="Solicitud del docente">{dateTime(c.revokeRequestedAt)} · {c.revokeRequestReason}</Row>}
          </dl>
        </section>
        </div>
        <aside className="space-y-5">
          <Panel id="integrity-h" icon={Fingerprint} title="Integridad del documento">
            <p className={`rounded-xl p-3 text-sm font-semibold ${c.status === "revoked" ? "bg-tone-danger-soft text-tone-danger" : "bg-tone-success-soft text-tone-success"}`}>
              {c.status === "revoked" ? "Documento revocado: ya no tiene validez." : "El documento está íntegro: su hash coincide con el registrado al emitirlo."}
            </p>
            <IntegrityPanel c={c} />
          </Panel>
          <Panel id="perm-h" icon={Lock} title="Permisos del PDF"><PermissionsPanel c={c} /></Panel>
          <Panel id="trace-h" icon={Link2} title="Trazabilidad del expediente"><TraceList c={c} /></Panel>
        </aside>
      </div>


      {admin ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <section aria-labelledby="notes-h" className="surface space-y-2 p-5">
            <h2 id="notes-h" className="title-section">Notas de auditoría</h2>
            <p className="type-meta text-muted-foreground">Solo las ve el administrador; no aparecen en el PDF ni en la verificación pública.</p>
            <CertActionForm action={notesAction} submitLabel="Guardar notas">
              <input type="hidden" name="id" value={c.id} />
              <textarea name="adminNotes" defaultValue={c.adminNotes ?? ""} maxLength={2000} rows={5} className="control w-full" aria-label="Notas de auditoría" />
            </CertActionForm>
          </section>
          {c.status !== "revoked" && (
            <section aria-labelledby="revoke-h" className="surface space-y-2 border-l-4 border-l-tone-danger p-5">
              <h2 id="revoke-h" className="title-section text-tone-danger">Revocar</h2>
              <p className="type-meta text-muted-foreground">Por plagio, fraude, cancelación de matrícula o error administrativo. La verificación pública mostrará «revocado» (la transacción en Sepolia no se borra).</p>
              <CertActionForm action={revokeFormAction} submitLabel="Revocar certificado" danger confirm="La revocación es definitiva. ¿Revocar este certificado?">
                <input type="hidden" name="id" value={c.id} />
                <textarea name="reason" required minLength={3} maxLength={300} rows={2} defaultValue={c.revokeRequestReason ?? ""} className="control w-full" aria-label="Motivo de la revocación" placeholder="Motivo (lo verá quien verifique el certificado)" />
              </CertActionForm>
            </section>
          )}
        </div>
      ) : (
        c.status !== "revoked" && (
          <section aria-labelledby="request-h" className="surface space-y-2 p-5">
            <h2 id="request-h" className="title-section">Solicitar revocación</h2>
            <p className="type-meta text-muted-foreground">Solo el administrador revoca certificados. Explica el motivo académico (p. ej. trampa en el examen final); el administrador lo revisará.</p>
            <CertActionForm action={revokeRequestAction} submitLabel={c.revokeRequestedAt ? "Actualizar solicitud" : "Enviar solicitud"}>
              <input type="hidden" name="id" value={c.id} />
              <textarea name="reason" required minLength={10} maxLength={1000} rows={3} defaultValue={c.revokeRequestReason ?? ""} className="control w-full" aria-label="Justificación" />
            </CertActionForm>
          </section>
        )
      )}
    </div>
  );
}
