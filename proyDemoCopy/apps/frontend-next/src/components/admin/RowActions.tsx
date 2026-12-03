"use client"; // [Next.js]: Client Component → estado de carga, diálogo de confirmación y refresco
import {
  useState,
  useTransition,
  type ElementType,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useBusy } from "@/components/shared/BusyOverlay"; // [2026-11-27]: spinner centrado (capa global) mientras se publica/elimina
import { usePreferences } from "@/components/layout/PreferencesProvider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fmt } from "@aula/shared-i18n";
import { toast } from "@/components/shared/Toaster";
import { Tip } from "@/components/ui/tooltip"; // [2026-11-18]: texto al pasar el ratón / enfocar sobre cada icono
import { EditModal } from "./EditModal"; // [2026-11-18]: «Editar» abre el formulario del registro en un modal
import { CloudOff, CloudUpload, Eye, Pencil, Trash2 } from "lucide-react"; // [2026-11-16]: modo `icons` (tarjetas del cuerpo)
// [RowActions]: botones CRUD de una fila de tabla de Gestión (ver · editar · publicar · eliminar) | [Patrón]: Presentational + Command (acciones inyectadas) + Confirm Dialog | [Principio]: DRY (cursos y recursos) + DIP (recibe Server Actions ya enlazadas) | [Paradigma]: Declarativo

// [Resultado de una acción]: mismo contrato que devuelven las Server Actions de fila
// `export` (2026-10-28): lo reutilizan acciones de cliente con fetch (p. ej. QuizActions) para entrar por el MISMO flujo toast + Dialog | [Principio]: DRY + SSOT del contrato
export type ActionResult =
  | { ok: true; notice?: string }
  | { ok: false; message: string }; // `notice` (2026-10-27): el destino real fue otro (p. ej. «Enviada a revisión»)

export interface RowActionsProps {
  title: string; // Nombre del registro para el diálogo y los aria-label
  viewHref?: string;
  tryHref?: string; // [2026-10-30]: «Probar» = la actividad tal como la usa el estudiante | siempre <a>: suele ser una pantalla del remoto Angular (rewrite) → navegación completa
  editHref?: string; // [2026-10-23]: opcional → secciones sin edición (p. ej. juegos) solo muestran «Ver»
  // [Publicar]: opcional → solo entidades con estado publicado/borrador
  publish?: {
    isPublished: boolean;
    toggle: () => Promise<ActionResult>;
    blocked?: string;
  }; // [2026-11-10]: `blocked` = motivo → «Publicar» deshabilitado (p. ej. curso sin examen final)
  onDelete?: (reason?: string) => Promise<ActionResult>; // `?` (TS): sin ella no se muestra "Eliminar" (p. ej. docente sin permiso)
  // [2026-11-11]: el borrado exige motivo (p. ej. revocar un certificado) → el diálogo pide el texto y lo pasa a onDelete
  deleteReason?: { label: string; min: number };
  deleteLabel?: string; // Texto del botón (p. ej. «Revocar», «Solicitar revocación»)
  deleteTitle: string; // Título del diálogo ("Eliminar curso")
  hard?: boolean; // [2026-10-23]: ver/editar son pantallas del remoto Angular (rewrites) → <a> con navegación completa en vez de <Link>
  // [confirm · 2026-10-24]: "inline" → la confirmación de borrado aparece EN la fila (sin ventana modal; Gestión → Actividades) · por defecto "dialog" (comportamiento anterior)
  confirm?: "dialog" | "inline";
  afterDeleteHref?: string; // [2026-10-27]: página de detalle → tras eliminar se vuelve a la lista (el registro ya no existe)
  unpublishLabel?: string; // [2026-11-26]: texto alternativo de «Despublicar» (p. ej. «Desactivar» en Notificaciones automáticas)
  publishLabel?: string; // [2026-10-27]: texto alternativo de «Publicar» (p. ej. «Enviar a revisión» para un docente en Música)
  icons?: boolean; // [2026-11-16]: botones solo con icono · [2026-11-18]: POR DEFECTO en toda Gestión (tablas y detalle); el nombre va en aria-label y en el tooltip | `false` = texto visible
  editInModal?: boolean; // [2026-11-23]: POR DEFECTO `false` → «Editar» navega a la página de edición (como antes; pedido del usuario) · `true` = abrir el formulario en un modal (EditModal)
}

export function RowActions({
  title,
  viewHref,
  editHref,
  publish,
  onDelete,
  deleteTitle,
  hard = false,
  confirm = "dialog",
  afterDeleteHref,
  publishLabel,
  unpublishLabel,
  tryHref,
  deleteReason,
  deleteLabel,
  icons = true,
  editInModal = false, // [2026-11-23]: sin modales de edición por defecto
}: RowActionsProps) {
  const Nav: ElementType = hard ? "a" : Link; // `ElementType` (React): etiqueta o componente con la misma API (href, className)
  const { t } = usePreferences();
  const r = t.management.row;
  const router = useRouter();
  const [pending, startTransition] = useTransition(); // [React 19]: transición asíncrona → `pending` sin useState extra
  useBusy(pending); // [2026-11-27]: capa con el spinner en medio de la pantalla mientras corre la acción
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [editOpen, setEditOpen] = useState(false); // [2026-11-18]: modal de edición abierto/cerrado
  const reasonOk = !deleteReason || reason.trim().length >= deleteReason.min;

  // [run]: ejecuta la acción, muestra el error del backend o refresca la tabla | [Patrón]: Template Method
  // `done`: texto del aviso de éxito (toast) → el usuario confirma que el cambio se aplicó (2026-10-19)
  const afterDelete = () => setConfirmOpen(false); // Referencia estable → `run` sabe que fue un borrado
  const run = (
    action: () => Promise<ActionResult>,
    done: string,
    after?: () => void,
  ) =>
    startTransition(async () => {
      setError(null);
      const res = await action();
      if (!res.ok) return setError(res.message);
      toast(res.notice ? "info" : "success", res.notice ?? done);
      after?.(); // `?.()` (ES2020): callback opcional
      if (after === afterDelete && afterDeleteHref)
        router.push(afterDeleteHref); // [2026-10-27]: borrado desde el detalle → a la lista
      router.refresh(); // Vuelve a pedir el RSC → la fila refleja el cambio
    });

  // [label]: con `icons` → icono (aria-hidden) y el texto solo para lectores de pantalla (sr-only) | sin él → texto visible como antes
  const label = (Icon: ElementType, text: string) =>
    icons ? (
      <>
        <Icon aria-hidden className="size-4" />
        <span className="sr-only">{text}</span>
      </>
    ) : (
      text
    );
  // [tip · 2026-11-18]: con iconos, cada botón va dentro de <Tip> (tooltip Radix al pasar el ratón o con Tab) | sin iconos el texto ya es visible → sin tooltip
  const tip = (text: string, node: ReactNode) =>
    icons ? <Tip label={text}>{node}</Tip> : node;
  const sq = icons ? " size-8 px-0!" : ""; // Botón cuadrado en modo icono
  const publishText = publish
    ? publish.isPublished
      ? (unpublishLabel ?? r.unpublish)
      : (publishLabel ?? r.publish)
    : "";

  return (
    // [2026-11-18 · Una sola fila]: con iconos los botones NO saltan de línea (flex-nowrap) → «Eliminar» ya no baja solo a otro renglón en la tabla de Exámenes
    // Solo se permite el salto cuando se abre la confirmación en línea (ocupa w-full) o en modo texto (botones anchos)
    <div
      className={`flex items-center gap-2 ${icons && !(confirmOpen && confirm === "inline") ? "flex-nowrap" : "flex-wrap"}`}
    >
      {/* [Botones uniformes · 2026-10-30]: Probar · Editar · Publicar · Eliminar en Exámenes, Cursos y Actividades (mismo orden en tablas y detalle) */}
      {tryHref &&
        // [2026-11-16]: «Probar» → «Ver» (la actividad/examen/curso tal como lo usa el estudiante)
        tip(
          r.view,
          <a
            href={tryHref}
            className={`btn btn-outline btn-sm${sq}`}
            aria-label={`${r.view}: ${title}`}
          >
            {label(Eye, r.view)}
          </a>,
        )}
      {viewHref &&
        tip(
          r.view,
          <Nav
            href={viewHref}
            className={`btn btn-outline btn-sm${sq}`}
            aria-label={`${r.view}: ${title}`}
          >
            {label(Eye, r.view)}
          </Nav>,
        )}
      {/* [Editar · 2026-11-18]: botón que abre el modal (por defecto) o enlace a la página de edición (`editInModal={false}`) */}
      {editHref &&
        tip(
          r.edit,
          editInModal ? (
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className={`btn btn-outline btn-sm${sq}`}
              aria-label={`${r.edit}: ${title}`}
              aria-haspopup="dialog"
            >
              {label(Pencil, r.edit)}
            </button>
          ) : (
            <Nav
              href={editHref}
              className={`btn btn-outline btn-sm${sq}`}
              aria-label={`${r.edit}: ${title}`}
            >
              {label(Pencil, r.edit)}
            </Nav>
          ),
        )}
      {editHref && editInModal && (
        <EditModal
          href={editHref}
          title={title}
          open={editOpen}
          onOpenChange={setEditOpen}
        />
      )}
      {publish &&
        tip(
          !publish.isPublished && publish.blocked
            ? publish.blocked
            : publishText, // Bloqueado → el tooltip explica por qué (p. ej. «Crea primero el examen final del curso»)
          <button
            type="button"
            onClick={() =>
              run(
                publish.toggle,
                fmt(publish.isPublished ? r.unpublished : r.published, {
                  title,
                }),
              )
            } // [2026-10-23]: aviso específico de publicar/despublicar
            disabled={pending || (!publish.isPublished && !!publish.blocked)}
            title={
              !icons && !publish.isPublished && publish.blocked
                ? publish.blocked
                : undefined
            }
            aria-label={icons ? `${publishText}: ${title}` : undefined}
            className={
              (publish.isPublished
                ? "btn btn-sm border border-tone-warning-line bg-card text-tone-warning hover:bg-tone-warning-soft"
                : "btn btn-sm border border-tone-brand-line bg-card text-tone-brand hover:bg-tone-brand-soft") +
              sq
            }
          >
            {pending && (
              <span
                aria-hidden
                className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
            )}{" "}
            {/* [Loader]: la acción está en curso */}
            {!(icons && pending) &&
              label(publish.isPublished ? CloudOff : CloudUpload, publishText)}
          </button>,
        )}
      {onDelete &&
        tip(
          deleteLabel ?? r.delete,
          <button
            type="button"
            onClick={() => {
              setError(null);
              setConfirmOpen(true);
            }}
            disabled={pending}
            aria-label={
              icons ? `${deleteLabel ?? r.delete}: ${title}` : undefined
            }
            className={`btn btn-sm border border-tone-danger-line bg-card text-tone-danger hover:bg-tone-danger-soft${sq}`}
          >
            {label(Trash2, deleteLabel ?? r.delete)}
          </button>,
        )}
      {error && !(confirmOpen && confirm === "dialog") && (
        <span role="alert" className="text-[10px] text-destructive">
          {error}
        </span>
      )}

      {/* [Confirmación en línea · 2026-10-24]: mismo texto y acciones que el diálogo, dentro de la fila | `autoFocus` lleva el foco a «Cancelar» (opción segura) | Esc cancela */}
      {onDelete && confirm === "inline" && confirmOpen && (
        <div
          role="group"
          aria-label={deleteTitle}
          onKeyDown={(e) =>
            e.key === "Escape" && !pending && setConfirmOpen(false)
          }
          className="flex w-full flex-wrap items-center gap-2 rounded-lg border border-tone-danger-line bg-tone-danger-soft p-2 text-xs text-tone-danger"
        >
          <span className="min-w-0 flex-1">
            {fmt(r.deleteConfirm, { title })}
          </span>
          <button
            type="button"
            autoFocus
            onClick={() => setConfirmOpen(false)}
            disabled={pending}
            className="btn btn-outline btn-sm"
          >
            {r.cancel}
          </button>
          <button
            type="button"
            onClick={() => run(onDelete, t.common.deleted, afterDelete)}
            disabled={pending}
            className="btn btn-danger btn-sm"
          >
            {pending ? r.deleting : r.delete}
          </button>
        </div>
      )}

      {/* [Confirmación accesible]: Dialog (foco atrapado + Esc) en vez de window.confirm | [Patrón]: Controlled Dialog */}
      {onDelete && confirm === "dialog" && (
        <Dialog
          open={confirmOpen}
          onOpenChange={(o) => !pending && setConfirmOpen(o)}
        >
          {/* [Diseño 2026-11-22 · alerta 17 «¿Eliminar…?»]: papelera en círculo rojo centrada · título · texto con el nombre del registro · aviso · Cancelar / Eliminar a todo el ancho */}
          <DialogContent className="max-w-md rounded-2xl p-8">
            <DialogHeader className="items-center text-center sm:text-center">
              <span aria-hidden className="mx-auto mb-2 grid size-16 place-items-center rounded-full bg-tone-danger-soft text-tone-danger">
                <Trash2 className="size-7" />
              </span>
              <DialogTitle className="text-xl font-extrabold">{deleteTitle}</DialogTitle>
              <DialogDescription className="text-base leading-relaxed">
                {fmt(r.deleteConfirm, { title })}
              </DialogDescription>
            </DialogHeader>
            {deleteReason && (
              <label className="block space-y-1 text-sm">
                {deleteReason.label}
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                  minLength={deleteReason.min}
                  maxLength={500}
                  rows={3}
                  className="control w-full"
                />
              </label>
            )}
            {error && (
              <p role="alert" className="type-meta text-destructive">
                {error}
              </p>
            )}
            <DialogFooter className="grid grid-cols-2 gap-3 sm:space-x-0">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={pending}
                className="btn btn-outline w-full rounded-full"
              >
                {r.cancel}
              </button>
              <button
                type="button"
                onClick={() =>
                  run(
                    () => onDelete(reason.trim() || undefined),
                    t.common.deleted,
                    afterDelete,
                  )
                }
                disabled={pending || !reasonOk}
                className="btn btn-danger w-full rounded-full"
              >
                <Trash2 aria-hidden className="size-4" /> {pending ? r.deleting : (deleteLabel ?? r.delete)}
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
