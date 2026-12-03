"use client"; // [Next.js]: Client Component → estado del envío con `useActionState` (React 19)
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FAQ_LOCALES, FAQ_ROLE_LABEL, FAQ_ROLES, type FaqRow } from "@/lib/help-faq"; // client-safe: help-api arrastra next/headers
import { saveFaqAction } from "./actions";
// [FaqForm · 2026-11-22]: formulario ÚNICO de crear y editar una pregunta frecuente (Gestión → Soporte y Guía) — mismo estilo que UserForm
// [Patrón]: Presentational + Server Action (`useActionState`) | [Principio]: DRY (alta y edición) + Fail Fast (Zod en el servidor) | [A11y]: <label> visibles, error en role="alert", campos obligatorios con `required`

export function FaqForm({ initial }: { initial?: FaqRow }) {
  const router = useRouter();
  // `useActionState` (React 19): [estado devuelto por la acción, acción para <form action>, pendiente]
  const [state, action, pending] = useActionState(saveFaqAction, null);
  return (
    <form action={action} className="space-y-4 rounded-xl border bg-card p-5">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      {state?.error && (
        <div role="alert" aria-live="polite" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {state.error}
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="question">Pregunta *</Label>
        <Input id="question" name="question" required minLength={5} maxLength={300} defaultValue={initial?.question} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="answer">Respuesta *</Label>
        <textarea id="answer" name="answer" required minLength={3} maxLength={4000} rows={6} defaultValue={initial?.answer} className="control w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="category">Categoría *</Label>
          <Input id="category" name="category" required pattern="[a-z0-9\-]{2,40}" aria-describedby="category-hint" defaultValue={initial?.category} />
          <p id="category-hint" className="type-meta text-muted-foreground">Una palabra en minúsculas, p. ej. «cuenta», «pagos», «examenes».</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="manualSlug">Artículo del manual</Label>
          <Input id="manualSlug" name="manualSlug" pattern="[a-z0-9\-]{2,80}" aria-describedby="manual-hint" defaultValue={initial?.manualSlug ?? ""} />
          <p id="manual-hint" className="type-meta text-muted-foreground">Opcional. Enlace «Leer en el manual».</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="role">Dirigida a *</Label>
          <select id="role" name="role" className="control w-full" defaultValue={initial?.role ?? "ALL"}>
            {FAQ_ROLES.map((r) => <option key={r} value={r}>{FAQ_ROLE_LABEL[r]}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="locale">Idioma *</Label>
          <select id="locale" name="locale" className="control w-full" defaultValue={initial?.locale ?? "es"}>
            {FAQ_LOCALES.map((l) => <option key={l} value={l}>{l === "es" ? "Español" : "English"}</option>)}
          </select>
        </div>
      </div>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={() => router.back()} disabled={pending}>Cancelar</Button>
        {/* [2026-11-25 · pedido del usuario]: editar → solo «Guardar» */}
        <Button type="submit" disabled={pending}>{initial ? (pending ? "Guardando..." : "Guardar") : pending ? "Creando..." : "Crear pregunta"}</Button>
      </div>
    </form>
  );
}
