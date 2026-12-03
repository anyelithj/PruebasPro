import type { CSSProperties, ReactNode } from "react";
import { Check, CircleCheck, CircleDashed, Clock, GraduationCap, KeyRound, Lock, X } from "lucide-react"; // Iconos SVG decorativos (cada dato lleva su texto)
import { cefrColor } from "@aula/ui-tokens/cefr-colors"; // [SSOT]: color de la banda MCER del diploma (el mismo que usa el PDF de NestJS)
import { CopyButton } from "@/components/curriculum/CopyButton";
import type { CertificateDetail } from "@/types/quiz";
// [CertificateParts · 2026-11-24 · diseños 3.4 (PDF timbrado · borrador de registro) y 34.1 (visor de credencial)]: piezas del certificado
// que comparten «Ver detalle» y «Editar» → diploma en HTML (los MISMOS textos y datos del PDF emitido, complementados con el bloque Nivel · Calificación · Fecha
// y el pie con código seguro + hash), integridad, permisos del PDF, horas acreditadas y trazabilidad | Datos de la BD (detalle del certificado): nada inventado
// [Patrón]: Presentational Components (RSC, sin estado) | [Principio]: DRY + SRP | [A11y]: <dl> término/valor, estado en texto + icono (no solo color)

type Cert = CertificateDetail;
const longDate = (s: string) => new Date(s).toLocaleDateString("es-CO", { year: "numeric", month: "long", day: "numeric" }); // Mismo formato que el PDF
export const dateTime = (s: string | null) => (s ? new Date(s).toLocaleString("es") : "—");
const kb = (n: number) => `${new Intl.NumberFormat("es", { maximumFractionDigits: 1 }).format(n / 1024)} KB`; // `Intl.NumberFormat` (ECMA-402)
const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-8)}`;

// [Overline]: rótulo pequeño en mayúsculas (dt de los paneles) | [Principio]: DRY
const Overline = ({ children }: { children: ReactNode }) => <dt className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{children}</dt>;

// ── Diploma en HTML ──
// `--dip` / `--dip-deep` (CSS custom properties): color de la banda MCER → franja, sello y nombre como en el PDF | estilo en línea tipado (`CSSProperties`)
export function DiplomaPreview({ c, draft = false }: { c: Cert; draft?: boolean }) {
  const { color, deep } = cefrColor(c.cefrLevel);
  const style = { "--dip": color, "--dip-deep": deep } as CSSProperties;
  const institution = c.template?.institution || "Aula de Idiomas";
  const course = c.kind === "level" ? c.courseTitle.replace(/^Examen de nivel · /, "") : c.courseTitle; // Igual que el PDF
  return (
    <figure style={style} className="relative overflow-hidden rounded-xl border border-border bg-card text-center shadow-sm" aria-label={`Diploma ${c.code}`}>
      {/* Franja superior (color profundo del nivel) con institución y banda, como el PDF */}
      <div className="flex items-center justify-between gap-2 bg-(--dip-deep) px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-white">
        <span>{institution}</span>
        <span>{c.cefrLevel ? `Nivel ${c.cefrLevel} · MCER` : "Certificado de curso"}</span>
      </div>
      <div className="h-1 bg-(--dip)" />
      <div className="space-y-3 p-6 sm:p-8">
        <span aria-hidden className="mx-auto grid size-16 place-items-center rounded-full border-2 border-(--dip) bg-(--dip)/15 text-xl font-extrabold text-(--dip-deep)">
          {c.cefrLevel ?? "AULA"}
        </span>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-(--dip-deep)">Certificación académica oficial</p>
        <h3 className="text-2xl font-extrabold uppercase tracking-wide sm:text-3xl">{c.kind === "level" ? "Certificado de nivel" : "Certificado de finalización"}</h3>
        <p className="italic text-muted-foreground">Se certifica que</p>
        <p className="text-3xl font-extrabold text-(--dip-deep) sm:text-4xl">{c.recipientName}</p>
        <p className="italic text-muted-foreground">{c.kind === "level" ? "aprobó el examen de nivel" : "completó satisfactoriamente el curso"}</p>
        <p className="text-xl font-bold text-(--dip-deep)">{course}</p>
        {/* [Complemento · diseño 3.4]: bloque Nivel MCER · Calificación · Fecha (los datos del PDF ordenados en columnas) */}
        <dl className="mx-auto grid max-w-2xl gap-3 rounded-xl border border-border bg-muted/50 p-4 sm:grid-cols-3">
          <div><Overline>Nivel MCER</Overline><dd className="mt-1 font-bold">{c.cefrLevel ?? "—"}</dd></div>
          <div><Overline>Calificación</Overline><dd className="mt-1 font-bold text-(--dip-deep)">{c.examScore != null ? `${c.examScore} %` : "—"}</dd></div>
          <div><Overline>Fecha de emisión</Overline><dd className="mt-1 font-bold">{longDate(c.issuedAt)}</dd></div>
        </dl>
        {c.examScore != null && <p className="text-sm text-muted-foreground">{c.kind === "level" ? "Examen aprobado" : "Examen final aprobado"} con {c.examScore} %</p>}
        {/* Firma autorizada de la plantilla (Gestión → Certificados) */}
        {c.template?.signerName && (
          <div className="mx-auto w-56 pt-6">
            <div className="border-t border-(--dip-deep)" />
            <p className="mt-1 font-semibold">{c.template.signerName}</p>
            {c.template.signerTitle && <p className="text-xs text-muted-foreground">{c.template.signerTitle}</p>}
          </div>
        )}
        {c.template?.legalText && <p className="mx-auto max-w-2xl text-xs text-muted-foreground">{c.template.legalText}</p>}
      </div>
      {/* Pie: código seguro de verificación + dónde verificar + huella SHA-256 (franja monoespaciada como en el diseño 3.4) */}
      <figcaption className="grid gap-2 border-t border-border bg-muted/40 px-5 py-3 text-left text-xs sm:grid-cols-[1fr_auto] sm:items-center">
        <span>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Código de verificación</span>
          <span className="font-mono font-bold text-(--dip-deep)">{c.code}</span>
          {c.verifyUrl && <span className="block break-all text-muted-foreground">Verifica en: {c.verifyUrl}</span>}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">SHA-256: {short(c.pdfSha256)}</span>
      </figcaption>
      {/* [Borrador]: marca de agua en el modo edición (el diploma aún no se reemite) | `aria-hidden`: decorativa */}
      {draft && (
        <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="-rotate-12 rounded-xl border-4 border-dashed border-tone-danger/40 px-6 py-2 text-4xl font-extrabold uppercase tracking-widest text-tone-danger/30">Vista previa</span>
        </span>
      )}
    </figure>
  );
}

// ── Integridad del documento ──
export function IntegrityPanel({ c }: { c: Cert }) {
  const signed = c.status === "valid";
  return (
    <dl className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Overline>Estado de firma</Overline>
        {/* «Firmado» = huella SHA-256 registrada y anclada en Sepolia (la firma de este sistema) */}
        <dd className={`inline-flex items-center gap-1 font-semibold ${c.status === "revoked" ? "text-tone-danger" : signed ? "text-tone-success" : "text-tone-warning"}`}>
          {c.status === "revoked" ? <><X aria-hidden className="size-4" /> Revocado</> : signed ? <><Check aria-hidden className="size-4" /> Válido &amp; firmado</> : <><Clock aria-hidden className="size-4" /> Válido · firma en cola</>}
        </dd>
      </div>
      <div className="flex flex-wrap justify-between gap-2"><Overline>Algoritmo</Overline><dd className="font-mono">SHA-256</dd></div>
      <div className="flex flex-wrap justify-between gap-2"><Overline>Fecha y sello de tiempo</Overline><dd>{dateTime(c.issuedAt)}</dd></div>
      <div className="flex flex-wrap justify-between gap-2"><Overline>Formato y tamaño</Overline><dd>PDF · {kb(c.sizeBytes)}</dd></div>
      {/* [2026-11-26 · «Horas lectivas acreditadas»]: intensidad del curso o de los cursos del nivel (BD) */}
      {c.hours ? <div className="flex flex-wrap justify-between gap-2"><Overline>Horas lectivas acreditadas</Overline><dd className="font-semibold">{c.hours} horas</dd></div> : null}
      {/* [Hash criptográfico de la credencial]: huella completa del PDF + copiar */}
      <div className="space-y-1 rounded-xl border border-border bg-muted/40 p-3">
        <Overline>Hash criptográfico de la credencial</Overline>
        <dd className="flex items-center gap-2">
          <code className="min-w-0 flex-1 break-all text-[11px]">{c.pdfSha256}</code>
          <CopyButton text={c.pdfSha256} label="Copiar hash SHA-256" />
        </dd>
      </div>
    </dl>
  );
}

// ── Permisos del PDF ── (los grabados en el archivo; un diploma anterior al 2026-11-24 se muestra sin restricciones, tal como es)
const PERMISSION_ROWS: ReadonlyArray<{ label: string; allowed: (p: Cert["pdfPermissions"]) => boolean }> = [
  { label: "Impresión en alta resolución", allowed: (p) => p.printing === "highResolution" },
  { label: "Copia de contenido & accesibilidad", allowed: (p) => p.copying && p.contentAccessibility },
  { label: "Modificación o edición de actas", allowed: (p) => p.modifying },
];
export function PermissionsPanel({ c }: { c: Cert }) {
  return (
    <>
      <ul className="space-y-2 text-sm">
        {PERMISSION_ROWS.map((row) => {
          const ok = c.pdfProtected ? row.allowed(c.pdfPermissions) : true; // Sin permisos grabados → todo permitido (lo dice el propio PDF)
          return (
            <li key={row.label} className="flex items-center gap-2">
              {ok ? <Check aria-hidden className="size-4 shrink-0 text-tone-success" /> : <X aria-hidden className="size-4 shrink-0 text-tone-danger" />}
              <span className="flex-1">{row.label}</span>
              <span className={`text-[11px] font-bold uppercase ${ok ? "text-tone-success" : "text-tone-danger"}`}>{ok ? "Permitida" : "Bloqueada"}</span>
            </li>
          );
        })}
      </ul>
      <p className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
        <KeyRound aria-hidden className="mt-0.5 size-4 shrink-0" />
        {c.pdfProtected
          ? "Permisos grabados en el PDF con contraseña de propietario aleatoria; la autenticidad la da la huella SHA-256 registrada."
          : "Este diploma se emitió sin permisos grabados. Reemítelo para aplicarlos (nuevo PDF, código y hash)."}
      </p>
    </>
  );
}

// ── Horas lectivas acreditadas ── (horas del curso en la BD · ECTS ≈ horas / 25 · avance real del alumno) | sin horas declaradas → no se muestra
export function HoursCard({ c }: { c: Cert }) {
  if (!c.durationHours) return null;
  const ects = new Intl.NumberFormat("es", { maximumFractionDigits: 1 }).format(c.durationHours / 25);
  return (
    <section aria-labelledby="hours-h" className="surface flex flex-wrap items-center gap-4 p-5">
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-tone-brand-soft text-tone-brand"><GraduationCap className="size-6" /></span>
      <div className="min-w-0 flex-1">
        <h2 id="hours-h" className="font-bold">{c.durationHours} horas lectivas acreditadas</h2>
        <p className="type-meta text-muted-foreground">Duración declarada del curso «{c.currentCourseTitle ?? c.courseTitle}».</p>
      </div>
      <span className="badge bg-muted font-mono text-foreground" title="1 crédito ECTS ≈ 25 horas de trabajo">ECTS equiv.: {ects}</span>
      {c.progress != null && <span className="badge bg-tone-success-soft font-mono text-tone-success">{c.progress} % completado</span>}
    </section>
  );
}

// ── Trazabilidad del expediente ── (paso hecho ✓ / en cola ◌ con texto además del icono)
function Step({ done, title, state, detail }: { done: boolean; title: string; state: string; detail: ReactNode }) {
  return (
    <li className="flex gap-3">
      {done ? <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-tone-success" /> : <CircleDashed aria-hidden className="mt-0.5 size-5 shrink-0 text-tone-warning" />}
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <p className={`text-[11px] font-bold uppercase tracking-wider ${done ? "text-tone-success" : "text-tone-warning"}`}>{state}</p>
        <div className="type-meta break-words text-muted-foreground">{detail}</div>
      </div>
    </li>
  );
}

export function TraceList({ c }: { c: Cert }) {
  return (
    <ol className="space-y-4">
      <Step done title="Certificado emitido" state="Completado" detail={<>{dateTime(c.issuedAt)}{c.teacherName ? ` · ${c.teacherName}` : ""}</>} />
      <Step done title="Hash SHA-256 registrado" state="Completado" detail={<code className="text-[11px]">{short(c.pdfSha256)}</code>} />
      {/* [2026-11-24 · pedido del usuario]: «Anclaje en blockchain» y «Sellado en blockchain y emisión pública» son el MISMO paso → uno solo, completo */}
      <Step
        done={Boolean(c.anchorTxHash)}
        title="Sellado en blockchain (Sepolia) y emisión pública"
        state={c.anchorTxHash ? "Completado" : "Pendiente · en cola"}
        detail={
          c.anchorTxHash ? (
            <>Hash inscrito de forma inmutable. <a href={c.explorerUrl ?? "#"} target="_blank" rel="noopener noreferrer" className="font-mono text-primary hover:underline">{c.anchorTxHash.slice(0, 14)}… ↗</a></>
          ) : (
            "Inscripción del hash criptográfico inmutable en la red: se ancla en segundo plano; mientras tanto se verifica por su código."
          )
        }
      />
      {c.status === "revoked" && <Step done title="Revocado" state={dateTime(c.revokedAt)} detail={c.revokeReason ?? "—"} />}
    </ol>
  );
}

// [Panel]: tarjeta lateral con icono + título (Integridad, Permisos, Trazabilidad) | [Principio]: DRY
export function Panel({ id, icon: Icon, title, children }: { id: string; icon: typeof Lock; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="surface space-y-3 p-5">
      <h2 id={id} className="title-section flex items-center gap-2"><Icon aria-hidden className="size-5 text-primary" /> {title}</h2>
      {children}
    </section>
  );
}
