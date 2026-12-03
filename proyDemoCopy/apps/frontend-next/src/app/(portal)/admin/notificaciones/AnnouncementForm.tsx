"use client"; // [Next.js]: Client Component → estado del envío con `useActionState` (React 19)
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AnnouncementRow } from "@/lib/announcements-api";
import { saveAnnouncementAction } from "./actions";
import { RichTextField } from "@/components/shared/RichTextField"; // [2026-11-30]: RTE del mensaje
// [AnnouncementForm · 2026-11-23]: editar un aviso enviado (Gestión → Notificaciones) — mismo estilo que FaqForm (Soporte y Guía)
// [Patrón]: Presentational + Server Action (`useActionState`) | [Principio]: DRY + Fail Fast (Zod en el servidor) | [A11y]: <label> visibles, error en role="alert"

export function AnnouncementForm({ initial }: { initial: AnnouncementRow }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveAnnouncementAction, null); // `useActionState` (React 19): [estado, acción, pendiente]
  return (
    <form action={action} className="space-y-4 rounded-xl border bg-card p-5">
      <input type="hidden" name="id" value={initial.id} />
      {state?.error && (
        <div role="alert" aria-live="polite" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {state.error}
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="title">Título *</Label>
        <Input id="title" name="title" required minLength={3} maxLength={120} defaultValue={initial.title} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="body">Mensaje *</Label>
        {/* [2026-11-30 · pedido del usuario]: «Mensaje» con editor de texto enriquecido (Markdown: negrita, títulos, listas) */}
        <RichTextField id="body" name="body" required minLength={3} maxLength={1000} rows={6} defaultValue={initial.body} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="href">Enlace al pulsar la notificación</Label>
        <Input id="href" name="href" pattern="/[^/].*|/" aria-describedby="href-hint" defaultValue={initial.href ?? ""} />
        <p id="href-hint" className="type-meta text-muted-foreground">Opcional. Ruta interna, p. ej. «/courses». Vacío = sin enlace.</p>
      </div>
      <p className="type-meta text-muted-foreground">El cambio se aplica a las {initial.recipients} copias de la notificación (todas las bandejas que lo recibieron).</p>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={() => router.back()} disabled={pending}>Cancelar</Button>
        <Button type="submit" disabled={pending}>{pending ? "Guardando..." : "Guardar cambios"}</Button>
      </div>
    </form>
  );
}
