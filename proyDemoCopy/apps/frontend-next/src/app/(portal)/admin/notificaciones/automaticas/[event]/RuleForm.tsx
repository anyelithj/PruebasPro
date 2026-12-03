"use client"; // [Next.js]: Client Component → vista previa en vivo + useActionState
import { useActionState, useState } from "react";
import { fromFriendly, previewFriendly, toFriendly, VAR_LABEL, type NotificationRule } from "@/lib/notification-rules"; // [Fix build]: módulo puro (sin next/headers) → apto para Client Component
import { saveRuleAction, type RuleFormState } from "../actions";
// [RuleForm · 2026-11-26 · módulo «Notificaciones automáticas»]: título y mensaje con {variables}, correo y estado + vista previa «así lo verá el usuario»
// [Patrón]: Presentational + Command (Server Action) | [Principio]: SRP | [A11y]: <label> en cada campo, errores con role="alert", vista previa con aria-live

export function RuleForm({ rule }: { rule: NotificationRule }) {
  const [state, action, pending] = useActionState<RuleFormState, FormData>(saveRuleAction, null); // `useActionState` (React 19)
  // [2026-11-27]: el texto se edita con palabras ([medio de pago]) y se envía como plantilla ({via}) en los <input type="hidden">
  const [title, setTitle] = useState(toFriendly(rule.title));
  const [body, setBody] = useState(toFriendly(rule.body));
  const insert = (v: string) => setBody((b) => `${b}${b.endsWith(" ") || !b ? "" : " "}[${VAR_LABEL[v] ?? v}]`); // Añade el dato al final del mensaje
  return (
    <form action={action} className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <input type="hidden" name="event" value={rule.event} />
      <input type="hidden" name="title" value={fromFriendly(title)} />
      <input type="hidden" name="body" value={fromFriendly(body)} />
      <section className="surface space-y-4 p-5" aria-labelledby="rule-texts">
        <h2 id="rule-texts" className="title-section">Texto de la notificación</h2>
        {state?.error && <p role="alert" className="rounded-lg bg-tone-danger-soft p-3 text-sm text-tone-danger">{state.error}</p>}
        <label className="grid gap-1 text-sm font-semibold">
          Título <span className="req" aria-hidden>*</span>
          <input required maxLength={200} className="control" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Mensaje <span className="req" aria-hidden>*</span>
          <textarea required maxLength={2000} rows={4} className="control" value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        {rule.vars.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-semibold text-muted-foreground">Datos que puedes añadir (al enviarse se cambian por el dato real; por ejemplo, el nombre del curso):</p>
            <div className="flex flex-wrap gap-1.5">
              {rule.vars.map((v) => (
                <button key={v} type="button" className="chip" onClick={() => insert(v)} aria-label={`Añadir «${VAR_LABEL[v] ?? v}» al mensaje`}>+ {VAR_LABEL[v] ?? v}</button>
              ))}
            </div>
          </div>
        )}
        <fieldset className="grid gap-2 rounded-xl border border-border p-3">
          <legend className="px-1 text-xs font-semibold text-muted-foreground">Envío</legend>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={rule.enabled} className="size-4 accent-[var(--primary)]" /> Activa (si la desactivas no se envía a nadie)</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="email" defaultChecked={rule.email} className="size-4 accent-[var(--primary)]" /> Enviar también por correo</label>
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={() => { setTitle(toFriendly(rule.defaults.title)); setBody(toFriendly(rule.defaults.body)); }}>Usar texto por defecto</button>
          <button type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending}>{pending ? "Guardando…" : "Guardar"}</button>
        </div>
      </section>
      {/* [Vista previa]: plantilla con datos de ejemplo, como en la campana */}
      <aside aria-labelledby="rule-preview" className="surface h-fit space-y-3 p-5">
        <h2 id="rule-preview" className="title-section">Así lo verá el usuario</h2>
        <div aria-live="polite" className="rounded-xl border border-border bg-tone-brand-soft p-4">
          <p className="font-bold">{previewFriendly(title)}</p>
          <p className="text-sm text-muted-foreground">{previewFriendly(body)}</p>
        </div>
        <p className="type-meta text-muted-foreground">Vista con datos de ejemplo: cada dato entre corchetes se cambia por el real al enviarse.</p>
      </aside>
    </form>
  );
}
