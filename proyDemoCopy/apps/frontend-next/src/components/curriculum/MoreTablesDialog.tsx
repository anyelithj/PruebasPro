"use client"; // [Next.js]: Client Component → el modal (Radix Dialog) necesita estado y eventos; las tablas llegan ya renderizadas en el servidor (children)
import type { ReactNode } from "react";
import { Table2 } from "lucide-react"; // Icono SVG decorativo (el botón lleva texto)
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
// [MoreTablesDialog · 2026-11-25 · pedido del usuario «si son 8 elementos: 6 tablas en la página y las 2 que faltan en la modal»]
// `children` (React): las MISMAS tablas de la regla (RSC) → el modal solo las muestra, sin duplicar la lógica de la tabla
// [Patrón]: Composition (children) + Dialog (WAI-ARIA: foco atrapado, Esc y aria-modal los da Radix) | [Principio]: SRP + DRY

export function MoreTablesDialog({ count, children }: { count: number; children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="btn btn-outline btn-sm"><Table2 aria-hidden className="size-4" /> Ver {count} {count === 1 ? "tabla más" : "tablas más"}</button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Más tablas de la regla</DialogTitle>
          <DialogDescription>{count} {count === 1 ? "tabla" : "tablas"} con la misma situación en cada tipo de oración.</DialogDescription>
        </DialogHeader>
        <div className="overflow-hidden rounded-xl border border-border">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
