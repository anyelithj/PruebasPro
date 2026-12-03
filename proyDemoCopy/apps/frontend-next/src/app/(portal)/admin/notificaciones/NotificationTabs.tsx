import Link from "next/link";
import { BellRing, Zap } from "lucide-react";
// [NotificationTabs · 2026-11-26 · módulo «Notificaciones automáticas»]: pestañas de Gestión → Notificaciones (manuales del ADMIN · automáticas del sistema)
// `aria-current="page"` marca la pestaña activa (texto + estilo `chip`, no solo color) | [Patrón]: Presentational (RSC) | [Principio]: DRY (las dos páginas la comparten)

export function NotificationTabs({ active }: { active: "manual" | "auto" }) {
  return (
    <>
    <nav aria-label="Tipo de notificaciones" className="surface flex flex-wrap gap-1.5 p-3 [&>*]:flex-1 [&>*]:justify-center">
      <Link href="/admin/notificaciones" aria-current={active === "manual" ? "page" : undefined} className="chip">
        <BellRing aria-hidden className="size-4" /> Avisos manuales
      </Link>
      <Link href="/admin/notificaciones/automaticas" aria-current={active === "auto" ? "page" : undefined} className="chip">
        <Zap aria-hidden className="size-4" /> Notificaciones automáticas
      </Link>
    </nav>
    {/* [2026-11-27 · «no se entiende el manejo de estos botones»]: qué hace cada pestaña, en palabras simples */}
    <p className="type-meta text-muted-foreground">
      {active === "manual"
        ? "Avisos manuales: los escribes tú y decides a quién llegan (todos, un rol o un curso). Puedes crearlos, editarlos, publicarlos y eliminarlos."
        : "Notificaciones automáticas: el sistema las envía solo cuando ocurre algo (un pago, un examen aprobado, un recurso publicado…). Aquí no se crean: las activas o desactivas, eliges si van por correo y cambias su texto."}
    </p>
    </>
  );
}
