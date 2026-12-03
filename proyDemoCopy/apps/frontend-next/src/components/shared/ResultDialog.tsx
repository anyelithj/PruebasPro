"use client"; // [Next.js]: Client Component → diálogo interactivo (Radix)
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePreferences } from "@/components/layout/PreferencesProvider";
import { AlertTriangle, ArrowRight, Check } from "lucide-react"; // [2026-11-22]: iconos SVG de la alerta
// [ResultDialog]: ventana modal "se creó con éxito" / "error" tras guardar curso, examen o recurso | [Patrón]: Presentational + Controlled Component | [Principio]: SRP + DRY (un solo diálogo para los tres formularios)
// [a11y]: Radix Dialog → foco atrapado, Escape cierra, `aria-modal`; título y descripción enlazados (WAI-ARIA dialog)

// [Resultado]: `null` = cerrado | unión discriminada por `ok` (TS)
// [2026-11-22]: `warn` = aviso (ámbar, «Revisa antes de continuar») · `title` = título propio (si no, Éxito/Error del diccionario)
export type SaveResult = { ok: true; message: string; warn?: boolean; title?: string } | { ok: false; message: string; title?: string };

export interface ResultDialogProps {
  result: SaveResult | null;
  onClose: () => void; // Éxito: el formulario navega aquí (Continuar, X o Escape) · Error: solo cierra y se corrige el formulario
}

export function ResultDialog({ result, onClose }: ResultDialogProps) {
  const { t } = usePreferences();
  const r = t.common.result;
  const warn = result?.ok === true && result.warn === true; // `===` (JS): solo el aviso explícito cambia el tono
  // [tone]: éxito (verde) · aviso (ámbar) · error (rojo) | [Patrón]: Lookup por estado
  const tone = warn ? "bg-tone-warning text-white ring-tone-warning-soft" : result?.ok ? "bg-tone-success text-white ring-tone-success-soft" : "bg-tone-danger text-white ring-tone-danger-soft";
  return (
    // `open` controlado: `onOpenChange(false)` (Radix) llega con Escape, clic fuera o la X
    // [Diseño 2026-11-22 · alertas 3.4 · 3.5.2 · 3.1]: icono grande centrado en círculo con halo · título · mensaje · botón a todo el ancho con flecha
    <Dialog open={result !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md rounded-2xl p-8 text-center">
        <DialogHeader className="items-center text-center sm:text-center">
          {/* [Icono de estado]: decorativo (aria-hidden); el título ya comunica el resultado (no solo el color) */}
          <span
            aria-hidden
            className={`mx-auto mb-2 grid size-16 place-items-center rounded-full ring-8 ${tone}`}
          >
            {result?.ok && !warn ? <Check className="size-8" strokeWidth={3} /> : <AlertTriangle className="size-8" />}
          </span>
          <DialogTitle className="text-xl font-extrabold">{result?.title ?? (result?.ok ? r.success : r.error)}</DialogTitle>
          <DialogDescription className="pt-1 text-base leading-relaxed">{result?.message}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-center">
          <button type="button" autoFocus onClick={onClose} className={`btn w-full rounded-full ${result?.ok ? "btn-primary" : "btn-outline"}`}>
            {result?.ok && !warn ? r.continue : r.close} {result?.ok && !warn && <ArrowRight aria-hidden className="size-4" />}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// [useResultDialog · 2026-10-28]: estado + navegación del modal de resultado en UN hook → los formularios de Actividades (crear, editar, juego) siguen el MISMO flujo que Recursos/Exámenes
// «se creó con éxito» → Continuar (o X / Escape) → navega al registro · error → solo cierra y el formulario sigue editable
// [Patrón]: Custom Hook (React) + Post/Redirect/Get | [Principio]: DRY (antes cada formulario repetía useState + onClose + router.push) + SRP | [Paradigma]: Reactivo
export function useResultDialog() {
  const router = useRouter(); // [Next.js]: navegación de cliente (App Router)
  // `href?` (TS): destino solo en éxito | `null` = modal cerrado
  const [state, setState] = useState<{ result: SaveResult; href?: string } | null>(null);
  // `useCallback` (React): referencia estable → se puede usar dentro de efectos o pasar a hijos sin re-render extra
  const show = useCallback((result: SaveResult, href?: string) => setState({ result, href }), []);
  const onClose = () => {
    const href = state?.result.ok && !("warn" in state.result && state.result.warn) ? state.href : undefined; // `?.` (ES2020) · un aviso nunca navega
    setState(null);
    if (href) {
      router.push(href);
      router.refresh(); // El destino (detalle/lista) vuelve a pedir el RSC con lo recién guardado
    }
  };
  // `dialog`: props listas para `<ResultDialog {...dialog} />` | [Patrón]: Prop Getter
  return { show, dialog: { result: state?.result ?? null, onClose } satisfies ResultDialogProps };
}
