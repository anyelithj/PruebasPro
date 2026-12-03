"use client"; // [Next.js]: Client Component → audio de prueba y edición en línea
import { Fragment, useEffect, useRef, useState } from "react";
import { Check, GripVertical, Pencil, Plus, Trash2, Volume2, X } from "lucide-react";
import { Tip } from "@/components/ui/tooltip"; // [Gestión]: tooltip accesible (Radix) en las acciones de icono
import { mmss, speechSeconds, splitSentences } from "@/lib/reading";
// [DraftSentencesTable · 2026-11-22 · diseño 12_actividades_editor_de_lectura_y_dictado]: «Crear actividad → Lectura/Dictado» muestra el texto como TABLA de frases
// # (párrafo.frase) con asa · frase original · IPA · traducción · audio con duración · editar / eliminar — MISMA estructura que el editor (SentenceRow)
// [2026-11-22 · Un solo editor]: antes había DOS partes (cuadros «Párrafo N» + esta tabla) y no quedaba claro dónde editar → ahora la tabla ES el editor:
//   fila de cabecera por párrafo («Párrafo N · K frases» + Añadir frase + Eliminar párrafo) · editar/eliminar por frase · aviso si un dictado no llega al mínimo
// [Datos]: las frases salen de los párrafos del borrador con la MISMA partición que NestJS (splitSentences); IPA y traducción las calcula NestJS al crear → se indica, no se inventan
// [Patrón]: Controlled Component (los párrafos viven en el formulario) + Command (cada acción reescribe la lista de párrafos) | [Principio]: SRP + DRY (lib/reading) | [Paradigma]: Declarativo + Funcional
// [A11y]: <table> con <caption> y <th scope>, cabeceras de párrafo con <th scope="rowgroup">, `lang` en las frases, iconos con nombre «Acción: frase n» + Tip

// [useSentenceLookup · 2026-11-23]: IPA y traducción de la frase AL GENERAR el texto (antes «/IPA al crear/» y «Se traduce al crear»)
// Misma consulta cacheada que el editor de recursos (POST /api/vocabulary/lookup → NestJS → FastAPI) · `AbortController` (Web API): cancela si la frase cambia
// [Patrón]: Custom Hook + Cache-aside (en NestJS) | [Principio]: DRY (no se duplica el traductor) + Fail Soft (sin red → se deja el aviso de siempre)
type SentenceInfo = { ipa: string | null; translation: string | null } | "loading" | null;
function useSentenceLookup(text: string, language: string): SentenceInfo {
  const [info, setInfo] = useState<{ key: string; value: SentenceInfo }>({ key: "", value: null });
  const key = `${language}|${text}`;
  useEffect(() => {
    if (!text.trim() || !language) return;
    const ctrl = new AbortController();
    fetch("/api/vocabulary/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language, text: text.slice(0, 500) }), signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { data?: { result?: LookupResult }; result?: LookupResult } | null) => {
        const r = b?.data?.result ?? b?.result; // Tolerant Reader: con o sin sobre `{ data }`
        setInfo({ key, value: r ? { ipa: r.ipa_uk ?? r.ipa, translation: r.translation?.translation || null } : null });
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [key, text, language]);
  return info.key === key ? info.value : "loading";
}
interface LookupResult { ipa: string | null; ipa_uk: string | null; translation?: { translation: string } }

// [SentenceCells]: celdas «IPA» (bajo la frase) y «Traducción» de una fila | [Patrón]: Presentational
function SentenceCells({ text, language, showIpa = true }: { text: string; language: string; showIpa?: boolean }) {
  const info = useSentenceLookup(text, language);
  const ipa = info && info !== "loading" ? info.ipa?.replace(/^\/|\/$/g, "") : null;
  return (
    <>
      <td className="min-w-64 px-3 py-3">
        <p lang={language} className="font-medium">{text}</p>
        {showIpa && <p lang={`${language}-fonipa`} className="mt-1 font-mono text-xs text-primary">
          {info === "loading" ? <span className="text-muted-foreground">Calculando IPA…</span> : ipa ? `/${ipa}/` : <span className="text-muted-foreground">/IPA al crear/</span>}
        </p>}
      </td>
      <td lang="es" className="min-w-48 px-3 py-3 text-sm text-muted-foreground" aria-live="polite">
        {info === "loading" ? "Traduciendo…" : (info && info.translation) || "Se traduce al crear"}
      </td>
    </>
  );
}

interface Props {
  paragraphs: string[]; // Texto de cada párrafo del borrador
  language: string;
  onChange: (paragraphs: string[]) => void; // Devuelve los párrafos reescritos (puede cambiar cuántos hay)
  minSentences?: number; // [Dictado]: frases mínimas por párrafo → aviso «faltan N»
}

export function DraftSentencesTable({ paragraphs, language, onChange, minSentences }: Props) {
  const [showIpa, setShowIpa] = useState(true); // [2026-11-24]: «Mostrar IPA detallado» (mismo conmutador que el editor)
  const [editing, setEditing] = useState<string | null>(null); // «p.s» de la frase en edición · «p.new» = frase nueva del párrafo p
  const [draft, setDraft] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);
  const rows = paragraphs.map(splitSentences); // `map` (ES5): párrafo → frases

  // [write]: aplica un cambio a las frases del párrafo p y une cada párrafo de nuevo | Función pura sobre copias
  const write = (p: number, fn: (sentences: string[]) => string[]) => onChange(rows.map((r, i) => (i === p ? fn(r) : r).join(" ")));
  const replace = (p: number, s: number, text: string | null) => write(p, (r) => r.flatMap((x, j) => (j === s ? (text === null ? [] : [text.trim()]) : [x])));
  const append = (p: number, text: string) => write(p, (r) => [...r, text.trim()]);
  const removeParagraph = (p: number) => onChange(paragraphs.filter((_, i) => i !== p)); // `filter` (ES5): quita el párrafo entero

  // [listen]: WAV del servidor (espeak-ng con caché, mismo endpoint que el editor) | `new Audio` (DOM)
  const listen = (text: string) => {
    audio.current?.pause();
    audio.current = new Audio(`/api/audio?${new URLSearchParams({ text: text.slice(0, 300), language })}`);
    void audio.current.play().catch(() => undefined);
  };

  const total = rows.reduce((n, r) => n + r.length, 0);
  if (!paragraphs.length) return null;
  const icon = "grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted";
  const close = () => setEditing(null);

  // [Editor en línea]: textarea + Aplicar/Cancelar (mismo para editar y para añadir) | [Principio]: DRY
  const inlineEditor = (key: string, apply: () => void) => (
    <>
      <td colSpan={3} className="min-w-64 px-3 py-3">
        <textarea aria-label={`Frase ${key}`} lang={language} rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} className="control w-full" autoFocus />
      </td>
      <td className="whitespace-nowrap px-3 py-3">
        <span className="inline-flex gap-1">
          <Tip label={`Aplicar: frase ${key}`}>
            <button type="button" className={icon} aria-label={`Aplicar: frase ${key}`} disabled={!draft.trim()} onClick={() => { apply(); close(); }}>
              <Check aria-hidden className="size-4" />
            </button>
          </Tip>
          <Tip label={`Cancelar: frase ${key}`}>
            <button type="button" className={icon} aria-label={`Cancelar: frase ${key}`} onClick={close}>
              <X aria-hidden className="size-4" />
            </button>
          </Tip>
        </span>
      </td>
    </>
  );

  // [2026-11-24 · MISMO diseño que «Editar» (ReadingEditor)]: «Editar el texto completo» · «Frases (N)» · «Mostrar IPA detallado» ·
  // una tabla por párrafo con «PÁRRAFO n · K FRASES CONFIGURADAS · Duración total» y columnas Frase original / IPA · Traducción oficial · Audio TTS · Acciones
  const full = paragraphs.join("\n\n");
  return (
    <div className="space-y-4">
      {/* ── Texto completo: una línea en blanco separa párrafos (se vuelve a dividir en frases) ── */}
      <details className="surface p-5">
        <summary className="cursor-pointer text-lg font-bold">Editar el texto completo</summary>
        <p className="mt-2 type-meta text-muted-foreground">Separa los párrafos con una línea en blanco. Al cambiarlo se vuelve a dividir en frases.</p>
        <label htmlFor="draft-body" className="sr-only">Texto completo</label>
        <textarea
          id="draft-body"
          rows={12}
          lang={language}
          defaultValue={full}
          key={full} // Se reinicia si las frases cambian desde la tabla
          onBlur={(e) => e.target.value !== full && onChange(e.target.value.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean))} // `onBlur`: aplica al salir (no re-divide en cada tecla)
          className="control mt-3 w-full font-serif leading-relaxed"
        />
      </details>

      <section aria-labelledby="draft-sentences" className="space-y-3">
        <h2 id="draft-sentences" className="title-section">Frases ({total})</h2>
        <p className="type-meta text-muted-foreground">Edita, añade o elimina aquí · la IPA y la traducción se guardan al crear la actividad.</p>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" role="switch" aria-checked={showIpa} checked={showIpa} onChange={(e) => setShowIpa(e.target.checked)} className="size-4 accent-[var(--primary)]" />
          Mostrar IPA detallado
        </label>
        {rows.map((sentences, p) => {
          const missing = minSentences ? Math.max(0, minSentences - sentences.length) : 0;
          const newKey = `${p + 1}.new`;
          const secsTotal = sentences.reduce((n, x) => n + speechSeconds(x), 0);
          return (
            <section key={p} aria-labelledby={`dpar-${p}`} className="overflow-hidden rounded-xl border border-border bg-card">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-4 py-2.5">
                <h3 id={`dpar-${p}`} className="text-xs font-bold uppercase tracking-wide text-primary">
                  Párrafo {p + 1} · {sentences.length} {sentences.length === 1 ? "frase configurada" : "frases configuradas"}
                  {missing > 0 && <span className="badge ml-2 bg-tone-warning-soft normal-case text-tone-warning">Faltan {missing} para el dictado</span>}
                </h3>
                <span className="flex items-center gap-2">
                  <span className="type-meta text-muted-foreground">Duración total: <b className="font-mono text-foreground">{mmss(secsTotal)}</b></span>
                  <Tip label={`Añadir frase: párrafo ${p + 1}`}>
                    <button type="button" className={`${icon} hover:text-primary`} aria-label={`Añadir frase: párrafo ${p + 1}`} onClick={() => { setEditing(newKey); setDraft(""); }}>
                      <Plus aria-hidden className="size-4" />
                    </button>
                  </Tip>
                  <Tip label={`Eliminar: párrafo ${p + 1}`}>
                    <button type="button" className={`${icon} hover:text-tone-danger`} aria-label={`Eliminar: párrafo ${p + 1}`} onClick={() => removeParagraph(p)}>
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </Tip>
                </span>
              </header>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <tr className="border-b border-border">
                      <th scope="col" className="px-3 py-2">#</th>
                      <th scope="col" className="px-3 py-2">Frase original ({language.toUpperCase()}){showIpa ? " / Transcripción IPA" : ""}</th>
                      <th scope="col" className="px-3 py-2">Traducción oficial (ES)</th>
                      <th scope="col" className="px-3 py-2">Audio TTS</th>
                      <th scope="col" className="px-3 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sentences.map((text, s) => {
                      const key = `${p + 1}.${s + 1}`;
                      const secs = speechSeconds(text);
                      return (
                        <tr key={key} className="border-t border-border align-top">
                          <td className="whitespace-nowrap px-3 py-3 font-mono text-xs font-bold text-primary">
                            <GripVertical aria-hidden className="mr-1 inline size-4 text-muted-foreground" />
                            {key}
                          </td>
                          {editing === key ? (
                            inlineEditor(key, () => replace(p, s, draft))
                          ) : (
                            <Fragment>
                              <SentenceCells text={text} language={language} showIpa={showIpa} />
                              <td className="whitespace-nowrap px-3 py-3">
                                <button type="button" onClick={() => listen(text)} className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/15" aria-label={`Escuchar la frase ${key} (≈ ${secs} s)`}>
                                  <Volume2 aria-hidden className="size-4" />
                                  {mmss(secs)}
                                </button>
                              </td>
                              <td className="whitespace-nowrap px-3 py-3">
                                <span className="inline-flex gap-1">
                                  <Tip label={`Editar: frase ${key}`}>
                                    <button type="button" className={`${icon} hover:text-primary`} aria-label={`Editar: frase ${key}`} onClick={() => { setEditing(key); setDraft(text); }}>
                                      <Pencil aria-hidden className="size-4" />
                                    </button>
                                  </Tip>
                                  <Tip label={`Eliminar: frase ${key}`}>
                                    <button type="button" className={`${icon} hover:text-tone-danger`} aria-label={`Eliminar: frase ${key}`} onClick={() => replace(p, s, null)}>
                                      <Trash2 aria-hidden className="size-4" />
                                    </button>
                                  </Tip>
                                </span>
                              </td>
                            </Fragment>
                          )}
                        </tr>
                      );
                    })}
                    {editing === newKey && (
                      <tr className="border-t border-border align-top">
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-xs font-bold text-primary">{p + 1}.{sentences.length + 1}</td>
                        {inlineEditor(`${p + 1}.${sentences.length + 1}`, () => append(p, draft))}
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </section>
    </div>
  );
}
