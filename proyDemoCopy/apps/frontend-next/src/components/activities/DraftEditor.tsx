"use client"; // [Next.js]: Client Component → edición en línea de las filas del borrador
import { useState } from "react"; // `useState` (React): fila que se está regenerando
import { LoaderCircle, RefreshCw, Trash2 } from "lucide-react";
import { Tip } from "@/components/ui/tooltip"; // Tooltip Radix (mismo que las acciones de Gestión)
import { ROW_ID, type Entry, type KindStrategy } from "@/lib/activity-kinds";
import { FieldInput } from "./FieldInput";
import { VisualAid } from "@/components/curriculum/ContentEditor"; // [2026-11-03]: mismo «Imagen o emoji» que Recursos → vocabulario
// [DraftEditor · 2026-10-24]: lista editable de filas (ítems, turnos, ejemplos, conceptos) — los campos los declara la estrategia del tipo
// SIN ventanas modales: cada fila es una tarjeta en la página (como los elementos de «Crear recurso») | [Patrón]: Composite + Controlled Component
// [Principio]: OCP (el editor no conoce los tipos) + DRY | [A11y]: <ol> con aria-label, cada fila con título y botón «Quitar» con nombre accesible

export const UID = "_uid"; // Clave técnica de cada fila → `key` estable de React (se ignora al guardar: las estrategias leen solo sus campos)

interface DraftEditorProps {
  strategy: KindStrategy;
  entries: Entry[];
  onChange: (entries: Entry[]) => void;
  invalid?: boolean;
  meta?: Record<string, string>; // [2026-11-11]: datos del borrador → campos y etiquetas que dependen de ellos (juego elegido)
  // [2026-11-27 · pedido del usuario «icono refrescar junto a eliminar»]: la IA propone otra fila (null = sin propuesta) · omitido → sin botón
  onRegenerate?: (entry: Entry, entries: Entry[]) => Promise<Entry | null>;
}

export function DraftEditor({ strategy, entries, onChange, invalid = false, meta = {}, onRegenerate }: DraftEditorProps) {
  const [busy, setBusy] = useState<number | null>(null); // Índice de la fila que espera a la IA
  const [error, setError] = useState<string | null>(null);
  // [Inmutabilidad]: copia nueva del array y de la fila → React detecta el cambio | [Paradigma]: Funcional
  const update = (i: number, key: string, value: string) => onChange(entries.map((e, j) => (j === i ? { ...e, [key]: value } : e)));
  const patch = (i: number, values: Record<string, string>) => onChange(entries.map((e, j) => (j === i ? { ...e, ...values } : e)));
  const remove = (i: number) => onChange(entries.filter((_, j) => j !== i));
  // [regenerate]: la fila nueva conserva su `UID` (misma `key` de React → mismo lugar) | fallo → aviso accesible (role="alert") y la fila queda igual
  const regenerate = async (i: number) => {
    if (!onRegenerate) return;
    setBusy(i);
    setError(null);
    const next = await onRegenerate(entries[i]!, entries).catch(() => null);
    setBusy(null);
    if (next) onChange(entries.map((e, j) => (j === i ? { ...next, [UID]: e[UID] ?? "" } : e)));
    else setError(`La IA no pudo proponer otro ${strategy.entryLabel.toLowerCase()}. Intenta de nuevo o edítalo a mano.`);
  };
  // [rowActions]: «Regenerar con IA» (si la estrategia lo permite) + «Quitar», iconos con tooltip (Tip, Radix) y nombre accesible «Acción: fila»
  const rowActions = (i: number) => (
    <span className="flex items-center gap-1">
      {onRegenerate && (
        <Tip label="Regenerar con IA">
          <button type="button" onClick={() => void regenerate(i)} disabled={busy !== null} aria-label={`Regenerar con IA: ${strategy.entryLabel.toLowerCase()} ${i + 1}`} className="btn btn-ghost btn-sm size-8 px-0!">
            {busy === i ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : <RefreshCw aria-hidden className="size-4" />}
          </button>
        </Tip>
      )}
      <Tip label="Quitar">
        <button type="button" onClick={() => remove(i)} aria-label={`Quitar ${strategy.entryLabel.toLowerCase()} ${i + 1}`} className="btn btn-ghost btn-sm size-8 px-0! text-tone-danger">
          <Trash2 aria-hidden className="size-4" />
        </button>
      </Tip>
    </span>
  );
  const many = strategy.entry.length > 3; // Muchos campos → rejilla de 4 columnas en pantallas grandes (Poliglota usa `pairs`)
  const fields = strategy.entry.filter((f) => !f.when || f.when(meta)).map((f) => (f.labelFor ? { ...f, label: f.labelFor(meta) } : f)); // Campos visibles con su etiqueta final

  if (!entries.length) return <p className="rounded-xl border border-dashed border-border p-4 text-center type-meta text-muted-foreground">Aún no hay {strategy.entryLabel.toLowerCase()}s. Añádelos a mano, con IA o importando.</p>;

  return (
    <>
    {error && <p role="alert" className="mb-3 rounded-lg border border-tone-danger-line bg-tone-danger-soft p-3 text-sm text-tone-danger">{error}</p>}
    <ol aria-label={strategy.entriesTitle} className="space-y-3">
      {entries.map((e, i) => (
        <li key={e[UID] ?? i} id={e[ROW_ID] ? `row-${e[ROW_ID]}` : undefined} aria-invalid={invalid || undefined} className="scroll-mt-20 surface-item target:ring-2 target:ring-primary">
          <header className="mb-3 flex items-center justify-between gap-2">
            <h3 className="title-card">
              {strategy.entryLabel} {i + 1}
            </h3>
            {/* Acciones a la derecha de la cabecera → en Poliglota la columna lateral «Imagen o emoji» queda justo DEBAJO de ellas */}
            {rowActions(i)}
          </header>
          {strategy.pairs ? (
            // [2026-11-27 · pedido del usuario «Poliglota: no se lee bien, que se pinte vertical, idiomas en parejas, que el Tipo se diferencie»]:
            //   (1) el «Tipo» (select corto) va como botones de opción en una franja propia → no se confunde con los campos de idioma
            //   (2) los idiomas en parejas (2 columnas) de arriba abajo · (3) «Imagen o emoji» en una columna lateral (abajo en móvil)
            //   [Patrón]: Composite (mismas piezas FieldInput/VisualAid) | [Principio]: OCP (lo decide la forma de los campos, no el tipo de actividad) | [A11y]: <fieldset>+<legend> y radios nativos
            <div className="grid gap-4 lg:grid-cols-[1fr_17rem]">
              <div className="min-w-0 space-y-3">
                {fields.filter((f) => f.type === "select").map((f) => (
                  <fieldset key={f.key} className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2">
                    <legend className="sr-only">{f.label}</legend>
                    <span aria-hidden className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{f.label}</span>
                    {f.options?.map((o) => (
                      <label key={o.value} className={`btn btn-sm cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${(e[f.key] ?? "") === o.value ? "btn-primary" : "btn-outline"}`}>
                        <input type="radio" className="sr-only" name={`entry-${e[UID] ?? i}-${f.key}`} value={o.value} checked={(e[f.key] ?? "") === o.value} onChange={() => update(i, f.key, o.value)} />
                        {o.label}
                      </label>
                    ))}
                  </fieldset>
                ))}
                <div className="grid gap-3 sm:grid-cols-2">
                  {fields.filter((f) => f.type !== "select" && f.type !== "visual").map((f) => (
                    <FieldInput key={f.key} id={`entry-${e[UID] ?? i}-${f.key}`} field={f} value={e[f.key] ?? ""} onChange={(v) => update(i, f.key, v)} />
                  ))}
                </div>
              </div>
              {/* [2026-11-27 · pedido del usuario «Imagen o emoji debajo del icono eliminar»]: columna lateral alineada a la derecha, bajo las acciones de la cabecera */}
              <div className="min-w-0 space-y-2">
                {fields.filter((f) => f.type === "visual").map((f) => (
                  <VisualAid key={f.key} value={{ emoji: e.emoji || undefined, image: e.image || undefined }} onChange={(v) => patch(i, { emoji: v.emoji ?? "", image: v.image ?? "" })} />
                ))}
              </div>
            </div>
          ) : (
          <div className={many ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-4" : "grid gap-3 sm:grid-cols-2"}>
            {fields.map((f) =>
              f.type === "visual" ? (
                <VisualAid key={f.key} value={{ emoji: e.emoji || undefined, image: e.image || undefined }} onChange={(v) => patch(i, { emoji: v.emoji ?? "", image: v.image ?? "" })} />
              ) : (
                <FieldInput key={f.key} id={`entry-${e[UID] ?? i}-${f.key}`} field={f} value={e[f.key] ?? ""} onChange={(v) => update(i, f.key, v)} />
              ),
            )}
          </div>
          )}
        </li>
      ))}
    </ol>
    </>
  );
}
