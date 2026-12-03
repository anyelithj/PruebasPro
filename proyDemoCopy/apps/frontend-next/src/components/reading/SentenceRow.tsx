"use client"; // [Next.js]: Client Component → estado local de la fila y audio de prueba
import { useRef, useState } from "react";
import { CheckCircle2, GripVertical, Pencil, Volume2, X } from "lucide-react";
import { Tip } from "@/components/ui/tooltip"; // [Gestión]: tooltip accesible (Radix) en las acciones de icono
import { mmss, speechSeconds, type ReadingSentence } from "@/lib/reading";
// [SentenceRow · Lectura · 2026-10-25 · rediseño 2026-11-19]: fila de la tabla de dictado (diseño docs/12_actividades_editor_de_lectura_y_dictado)
// # (párrafo.frase) · frase original + transcripción IPA · traducción oficial (ES) · audio TTS con duración · acciones (editar)
// «Editar» despliega debajo los campos (texto, traducción, IPA UK/US); el editor guarda todo con UN botón al final
// [Patrón]: Controlled Component + Command (Server Action en el editor) | [Principio]: SRP + la corrección manual prevalece (NestJS marca `reviewed`)
// [A11y]: <tr> dentro de <table> con <th scope>, `lang` del idioma en el original, botones de icono con nombre accesible + Tip

interface Props {
  language: string;
  sentence: ReadingSentence;
  index: string; // «1.3» = párrafo 1, frase 3
  showIpa: boolean; // «Mostrar IPA detallado»
  onResult: (msg: { ok: boolean; text: string }) => void;
  // [2026-11-16]: sin «Guardar» por fila → la fila avisa sus cambios (null = sin cambios) y el editor guarda todo con UN botón al final
  onChange: (id: string, patch: Record<string, string> | null) => void;
}

const COLS = 5; // Columnas de la tabla (para el colSpan de la fila de edición)

export function SentenceRow({ language, sentence, index, showIpa, onResult, onChange }: Props) {
  const initial = { text: sentence.text, translation: sentence.translation ?? "", ipa: sentence.ipa, ipaUs: sentence.ipaUs ?? "" };
  const [v, setV] = useState(initial);
  const [editing, setEditing] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const id = (k: string) => `s-${sentence.id}-${k}`;
  // [set]: actualiza el campo y avisa al editor SOLO con los campos cambiados (NestJS recalcula IPA/traducción si cambió el texto y no se escribieron a mano)
  const set = (k: keyof typeof initial, value: string) => {
    const next = { ...v, [k]: value };
    setV(next);
    const changed = (Object.keys(initial) as Array<keyof typeof initial>).filter((key) => next[key] !== initial[key]);
    onChange(sentence.id, changed.length && next.text.trim() ? Object.fromEntries(changed.map((key) => [key, next[key]])) : null);
  };
  const missing = !sentence.ipa || (language !== "es" && !sentence.translation);
  const secs = speechSeconds(v.text);

  // [listen]: WAV del servidor (espeak-ng con caché) | `new Audio` (DOM): un solo audio por fila
  const listen = () => {
    audio.current?.pause();
    const q = new URLSearchParams({ text: v.text.slice(0, 300), language }); // = MaxLength(300) de AudioQueryDto
    audio.current = new Audio(`/api/audio?${q}`);
    void audio.current.play().catch(() => onResult({ ok: false, text: "No se pudo reproducir el audio de la frase." }));
  };

  return (
    <>
      <tr className={`border-b border-border align-top last:border-0 ${missing ? "bg-tone-warning-soft/40" : ""}`}>
        <td className="whitespace-nowrap px-3 py-3 font-mono text-xs font-bold text-primary">
          <GripVertical aria-hidden className="mr-1 inline size-4 text-muted-foreground" />
          {index}
        </td>
        <td className="min-w-64 px-3 py-3">
          <p lang={language} className="font-medium">{v.text}</p>
          {/* IPA en monoespaciada debajo de la frase; oculto con «Mostrar IPA detallado» desactivado */}
          {showIpa && (v.ipa ? <p className="mt-1 font-mono text-xs text-primary">/{v.ipa.replace(/^\/|\/$/g, "")}/</p> : <p className="mt-1 text-xs text-tone-warning">Falta IPA</p>)}
          {showIpa && language === "en" && v.ipaUs && <p className="font-mono text-xs text-muted-foreground">US /{v.ipaUs.replace(/^\/|\/$/g, "")}/</p>}
          {sentence.reviewed && (
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-tone-brand">
              <CheckCircle2 aria-hidden className="size-3" /> revisada
            </span>
          )}
        </td>
        <td lang="es" className="min-w-56 px-3 py-3 text-sm text-muted-foreground">{v.translation || <span className="text-tone-warning">Falta traducción</span>}</td>
        <td className="whitespace-nowrap px-3 py-3">
          <button type="button" onClick={listen} className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/15" aria-label={`Escuchar la frase ${index} (≈ ${secs} s)`}>
            <Volume2 aria-hidden className="size-4" />
            {mmss(secs)}
          </button>
        </td>
        <td className="whitespace-nowrap px-3 py-3">
          <Tip label={editing ? `Cerrar edición: frase ${index}` : `Editar: frase ${index}`}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing((e) => !e)} aria-expanded={editing} aria-controls={id("edit")} aria-label={editing ? `Cerrar edición: frase ${index}` : `Editar: frase ${index}`}>
              {editing ? <X aria-hidden className="size-4" /> : <Pencil aria-hidden className="size-4" />}
            </button>
          </Tip>
        </td>
      </tr>
      {editing && (
        <tr id={id("edit")} className="border-b border-border bg-muted/30">
          <td colSpan={COLS} className="px-3 py-3">
            <div className="grid gap-2 lg:grid-cols-2">
              <div>
                <label htmlFor={id("text")} className="mb-1 block text-[11px] font-semibold text-muted-foreground">Frase original</label>
                <textarea id={id("text")} lang={language} rows={2} maxLength={1000} value={v.text} onChange={(e) => set("text", e.target.value)} className="control w-full" />
              </div>
              <div>
                <label htmlFor={id("tr")} className="mb-1 block text-[11px] font-semibold text-muted-foreground">Traducción oficial (español)</label>
                <textarea id={id("tr")} lang="es" rows={2} maxLength={1500} value={v.translation} onChange={(e) => set("translation", e.target.value)} className="control w-full" />
              </div>
              <div className={language === "en" ? "" : "lg:col-span-2"}>
                <label htmlFor={id("ipa")} className="mb-1 block text-[11px] font-semibold text-muted-foreground">IPA{language === "en" ? " (UK)" : ""}</label>
                <input id={id("ipa")} maxLength={1500} value={v.ipa} onChange={(e) => set("ipa", e.target.value)} className="control w-full font-mono text-sm" />
              </div>
              {language === "en" && (
                <div>
                  <label htmlFor={id("ipaus")} className="mb-1 block text-[11px] font-semibold text-muted-foreground">IPA (US)</label>
                  <input id={id("ipaus")} maxLength={1500} value={v.ipaUs} onChange={(e) => set("ipaUs", e.target.value)} className="control w-full font-mono text-sm" />
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
