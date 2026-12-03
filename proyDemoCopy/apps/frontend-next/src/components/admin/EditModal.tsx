"use client"; // [Next.js]: Client Component → estado del modal, iframe y temporizador del navegador
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
// [EditModal · 2026-11-18]: «Editar» de Gestión abre el formulario de ESE registro en una ventana modal, sin salir de la lista ni del detalle
// [Cómo]: <iframe> de la MISMA página de edición que ya existe (Next.js o remoto Angular) en «modo incrustado» (<html data-embed> → sin menú ni barra superior, globals.css)
// [Fin de la edición]: el formulario, al guardar o cancelar, navega fuera de su ruta → el modal detecta el cambio de `pathname`, se cierra y refresca la página de abajo (router.refresh)
// [Patrón]: Embedded View + Polling (sondeo de la URL del iframe) + Controlled Dialog | [Principio]: OCP (ningún formulario cambia) + DRY (un modal para todas las secciones) | [Paradigma]: Declarativo + efectos de React
// [Seguridad]: mismo origen (rewrites de Next.js) → leer `contentWindow.location` está permitido; `href` siempre es una ruta interna construida por la página (nunca entrada del usuario)
// ponytail: sondeo cada 400 ms mientras está abierto (Angular cambia la URL con pushState, que no emite eventos al padre); con Navigation API en todos los navegadores, escuchar `navigate` del iframe

export interface EditModalProps {
  href: string; // Ruta de la página de edición (p. ej. /admin/courses/123/edit)
  title: string; // Nombre del registro → título del modal y del iframe
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditModal({ href, title, open, onOpenChange }: EditModalProps) {
  const router = useRouter();
  const frame = useRef<HTMLIFrameElement>(null); // `useRef` (React): referencia al <iframe> sin volver a renderizar
  const [loading, setLoading] = useState(true);

  // [close]: cierra y vuelve a pedir el RSC → la fila/ficha muestra lo guardado
  const close = () => {
    onOpenChange(false);
    router.refresh();
  };

  useEffect(() => {
    if (!open) return; // `return` temprano: sin sondeo con el modal cerrado
    setLoading(true);
    const start = new URL(href, window.location.href).pathname; // `URL` (Web API): ruta inicial sin query ni #ancla
    // `setInterval` (Web API): compara la ruta actual del iframe con la inicial
    const timer = setInterval(() => {
      try {
        const loc = frame.current?.contentWindow?.location;
        if (loc && loc.href !== "about:blank" && loc.pathname !== start) close(); // Guardó o canceló → salió de la página de edición
      } catch {
        close(); // Navegó a otro origen (no debería pasar) → no se puede leer; cerrar es lo seguro
      }
    }, 400);
    // [«Cancelar» = history.back()]: dentro del iframe el script del layout lo cambia por un postMessage → aquí se cierra | se valida el origen (solo esta misma app)
    const onMessage = (e: MessageEvent) => e.origin === window.location.origin && e.data === "aula:edit-close" && close();
    window.addEventListener("message", onMessage);
    return () => {
      clearInterval(timer); // Limpieza (React): al cerrar o desmontar se detiene el sondeo y la escucha
      window.removeEventListener("message", onMessage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `close` cambia en cada render; el efecto depende solo de abrir/cerrar y de la ruta
  }, [open, href]);

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      {/* `h-[90dvh]` (CSS dvh): alto real en móvil · `p-0 flex`: el iframe ocupa todo el cuerpo */}
      <DialogContent className="flex h-[90dvh] w-[95vw] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-5 py-3 pr-12">
          <DialogTitle className="truncate">Editar: {title}</DialogTitle>
          <DialogDescription className="sr-only">Formulario de edición. Al guardar o cancelar, la ventana se cierra y la lista se actualiza.</DialogDescription>
        </DialogHeader>
        <div className="relative min-h-0 flex-1 bg-background">
          {/* [Cargando]: role="status" → el lector anuncia que el formulario aún se está cargando */}
          {loading && (
            <p role="status" className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
              <span className="flex items-center gap-2">
                <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-primary/20 border-t-primary" /> Cargando formulario…
              </span>
            </p>
          )}
          <iframe ref={frame} src={href} title={`Editar: ${title}`} onLoad={() => setLoading(false)} className="size-full border-0" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
