"use client";
import { useActionState, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Link from "next/link";
import type { CertFormResult } from "./actions";
// [CertActionForm · 2026-11-09 · RF-32]: formulario genérico de Gestión → Certificados (emitir, reemitir, notas, revocar, solicitar revocación)
// [Patrón]: Template (campos por children) + useActionState (React 19) | [A11y]: resultado en role=status/alert
// [2026-11-24]: la confirmación ya no es `window.confirm` (alerta del navegador) → modal accesible (Radix Dialog: foco atrapado, ESC, aria-modal)

export function CertActionForm({
  action,
  submitLabel,
  danger = false,
  confirm,
  submitEnd = false,
  cancelHref,
  children,
}: {
  action: (prev: CertFormResult, fd: FormData) => Promise<CertFormResult>;
  submitLabel: string;
  danger?: boolean;
  confirm?: string; // Pregunta antes de enviar (acciones irreversibles) → modal
  submitEnd?: boolean; // [2026-11-24]: formulario de PÁGINA completa («Crear certificado») → campos en tarjeta y botones FUERA, a la derecha
  cancelHref?: string; // [2026-11-24 · pedido del usuario]: «Cancelar» (enlace interno que empieza por «/») a la izquierda del principal, como en Cursos, Exámenes y Recursos
  children: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null); // `useActionState` (React 19): resultado + estado «enviando» de la Server Action
  const [asking, setAsking] = useState(false); // `useState` (React): modal de confirmación abierto
  const confirmed = useRef(false); // `useRef` (React): la 2.ª vez (tras «Sí») el envío pasa sin volver a preguntar
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      action={formAction}
      className="space-y-3"
      onSubmit={(e) => {
        // [Confirmación]: primer envío → se detiene y abre el modal | `requestSubmit` (DOM) tras confirmar → valida los campos y dispara la acción
        if (!confirm || confirmed.current) return void (confirmed.current = false);
        e.preventDefault();
        setAsking(true);
      }}
    >
      {/* [2026-11-24 · página completa]: campos dentro de `surface` y acciones debajo, fuera de la tarjeta (mismo patrón que «Crear examen / curso») */}
      {submitEnd ? <div className="surface space-y-3 p-5 sm:p-6">{children}</div> : children}
      <div className={`flex flex-wrap items-center gap-3 ${submitEnd ? "flex-row-reverse" : ""}`}>
        {/* [Tamaño]: página completa → `btn-lg` (misma altura que los demás «Crear …» de Gestión); en tablas y paneles sigue `btn-sm` */}
        <button type="submit" disabled={pending} aria-busy={pending} className={`btn ${submitEnd ? "btn-lg flex-1 sm:flex-none" : "btn-sm"} ${danger ? "btn-outline text-tone-danger" : "btn-primary"}`}>
          {pending ? "Enviando…" : submitLabel}
        </button>
        {/* `flex-row-reverse`: en el DOM va después del principal → visualmente queda a su izquierda | solo rutas internas «/…» (regla de seguridad del proyecto) */}
        {cancelHref?.startsWith("/") && !cancelHref.startsWith("//") && (
          <Link href={cancelHref} className="btn btn-ghost btn-lg flex-1 sm:flex-none" aria-disabled={pending}>Cancelar</Link>
        )}
        {state && (
          <p role={state.ok ? "status" : "alert"} className={`type-meta ${state.ok ? "text-tone-success" : "text-tone-danger"}`}>
            {state.message}
          </p>
        )}
      </div>
      {confirm && (
        <Dialog open={asking} onOpenChange={setAsking}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{submitLabel}</DialogTitle>
              <DialogDescription>{confirm}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setAsking(false)}>Cancelar</button>
              <button
                type="button"
                className={`btn btn-sm ${danger ? "btn-outline text-tone-danger" : "btn-primary"}`}
                onClick={() => {
                  setAsking(false);
                  confirmed.current = true;
                  form.current?.requestSubmit();
                }}
              >
                Sí, continuar
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </form>
  );
}
