"use client"; // [Next.js]: Client Component → estado de la vista previa y la selección del <textarea>
import { useId, useRef, useState } from "react";
import { Markdown } from "@/components/shared/Markdown";
import { applyRichFormat, type RichFormat } from "@/lib/rich-format";
// [RichTextField · 2026-11-30 · pedido del usuario «Mensaje / Lectura que aplica la regla deben ser un Rich Text Editor (RTE)»]: barra de formato
//   (negrita, título, viñetas, lista numerada) sobre un <textarea> que guarda **Markdown** + «Vista previa» con <Markdown> (render seguro, sin HTML)
//   Controlado (`value` + `onChange`) o no controlado (`defaultValue` + `name` → lo envía un <form action>) | espejo de `aula-rich-text` (Angular)
//   [Patrón]: Presentational + Command (applyRichFormat) | [Principio]: DRY + Seguridad por defecto | [A11y]: role="toolbar", botones con aria-label/title, aria-pressed
// ponytail: Markdown mínimo (lo que pinta <Markdown>); para color/tablas/enlaces pasar a un editor WYSIWYG (Tiptap) con saneado del HTML

const BUTTONS: ReadonlyArray<{ kind: RichFormat; glyph: string; label: string }> = [
  { kind: "bold", glyph: "B", label: "Negrita" },
  { kind: "heading", glyph: "H", label: "Título" },
  { kind: "bullet", glyph: "•", label: "Lista con viñetas" },
  { kind: "number", glyph: "1.", label: "Lista numerada" },
];

type Props = {
  id?: string; // Sin id → `useId` (React): único aunque haya varios editores en la página
  label?: string; // Etiqueta visible propia (si el padre no pone su <label for>)
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  rows?: number;
  maxLength?: number;
  minLength?: number;
  required?: boolean;
  placeholder?: string;
  lang?: string;
};

export function RichTextField({ id: idProp, label, name, value, defaultValue = "", onChange, rows = 5, maxLength, minLength, required, placeholder, lang }: Props) {
  const auto = useId();
  const id = idProp ?? auto;
  const [own, setOwn] = useState(defaultValue); // Estado propio si el padre no controla el valor
  const [preview, setPreview] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const text = value ?? own;
  const set = (v: string) => (onChange ? onChange(v) : setOwn(v));

  // [format]: aplica el formato y deja seleccionado el resultado | `requestAnimationFrame` (DOM): tras el re-render de React
  const format = (kind: RichFormat) => {
    const el = ref.current;
    if (!el) return;
    const r = applyRichFormat(text, el.selectionStart, el.selectionEnd, kind);
    set(r.text);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.start, r.end);
    });
  };

  return (
    <div>
    {label && <label htmlFor={id} className="mb-1 block text-xs font-semibold text-muted-foreground">{label}</label>}
    <div className="overflow-hidden rounded-xl border border-border bg-card focus-within:ring-2 focus-within:ring-ring">
      <div role="toolbar" aria-label="Formato del texto" className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/50 p-1">
        {BUTTONS.map((b) => (
          <button key={b.kind} type="button" className="btn btn-ghost btn-sm min-w-8 px-2 font-bold" aria-label={b.label} title={b.label} disabled={preview} onClick={() => format(b.kind)}>
            {b.glyph}
          </button>
        ))}
        <button type="button" className="btn btn-ghost btn-sm ml-auto" aria-pressed={preview} onClick={() => setPreview((p) => !p)}>
          {preview ? "Editar" : "Vista previa"}
        </button>
      </div>
      {preview && <Markdown text={text} lang={lang} className="rich-text min-h-24 p-3 text-sm" />}
      {/* El <textarea> sigue en el DOM (oculto en la vista previa) → `name` llega al <form action> y `required` valida */}
      <textarea ref={ref} id={id} name={name} hidden={preview} value={text} onChange={(e) => set(e.target.value)} rows={rows} maxLength={maxLength} minLength={minLength} required={required} placeholder={placeholder} lang={lang} className="block min-h-24 w-full resize-y border-0 bg-transparent p-3 text-sm outline-none" />
    </div>
    </div>
  );
}
