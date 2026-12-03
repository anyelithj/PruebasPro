"use client"; // [Next.js]: Client Component → edición en línea, Server Actions y audio de prueba
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation"; // [2026-10-27]: `router.refresh()` vuelve a pedir el RSC mientras se genera la IPA/traducción
import { BookOpenText, Download, Languages, RefreshCw } from "lucide-react";
import { deleteActivityAction, setActivityPublishedAction } from "@/app/(portal)/admin/activities/actions"; // [2026-11-24]: mismas acciones de fila que la tabla de Actividades
import { RowActions } from "@/components/admin/RowActions"; // [2026-11-24]: Ver · Editar · Publicar · Eliminar como iconos con tooltip (patrón de Gestión)
import { DetailHeader } from "@/components/shared/DetailHeader"; // [2026-11-24]: cabecera en contenedor `surface` (como los borradores de las demás secciones)
import { Tip } from "@/components/ui/tooltip";
import { enrichReadingAction, replaceReadingTextAction, updateReadingMetaAction, updateSentenceAction } from "@/app/(portal)/admin/activities/lectura/actions";
import { LEVEL_OPTIONS, languageLabel } from "@/lib/languages";
import { mmss, paragraphsFromSentences, READING_GENRE_LABEL, READING_GENRE_OPTIONS, speechSeconds, textToParagraphs, type ReadingTextDetail } from "@/lib/reading"; // [2026-11-19]: + duración estimada del TTS
import { SentenceRow } from "./SentenceRow";
// [ReadingEditor · Lectura · 2026-10-25]: editor de Gestión — datos, texto completo (re-divide en frases), frases con traducción/IPA editables, completar IPA/traducción y publicar
// [Patrón]: Container (cliente) + Command (Server Actions) + Composite (SentenceRow por frase) | [Principio]: SRP + DRY (las mismas funciones puras de lib/reading que «Crear actividad»)
// [A11y]: secciones con <h2>, mensajes con role="status"/"alert", botones con texto visible y estado aria-busy · [Responsive]: rejillas que pasan a una columna en móvil

type Msg = { ok: boolean; text: string } | null;

export function ReadingEditor({ text }: { text: ReadingTextDetail }) {
  const verse = text.genre === "poem";
  const [pending, start] = useTransition(); // `useTransition` (React 19): la UI sigue respondiendo mientras corre la acción
  const [msg, setMsg] = useState<Msg>(null);
  const initialMeta = { title: text.title, level: text.level, genre: text.genre as string, summary: text.summary ?? "", sourceRef: text.sourceRef ?? "" };
  const [meta, setMeta] = useState(initialMeta);
  // [2026-11-16 · UN solo Guardar]: cambios de cada frase (id → campos cambiados) · `resetKey` remonta las filas al cancelar
  const [patches, setPatches] = useState<Record<string, Record<string, string>>>({});
  const [resetKey, setResetKey] = useState(0);
  const [showIpa, setShowIpa] = useState(true); // [2026-11-19]: «Mostrar IPA detallado» (diseño docs/12)
  // `useMemo`: el texto completo solo se recalcula si cambian las frases
  const fullText = useMemo(() => paragraphsFromSentences(text.sentences, verse).join("\n\n"), [text.sentences, verse]);
  const [body, setBody] = useState(fullText);
  const published = text.status === "published";
  const enc = encodeURIComponent;
  const router = useRouter();

  // [Sondeo mientras se enriquece · 2026-10-27]: NestJS guarda las frases al instante y genera IPA + traducción en segundo plano (`enriching`)
  // → cada 5 s se refresca el Server Component (las props `text` llegan con lo ya traducido) hasta que termina | `useEffect` + `setInterval` con limpieza (React)
  // [Patrón]: Polling acotado al estado | el estado local (texto en edición, datos) se conserva: `router.refresh` no remonta el componente
  useEffect(() => {
    if (!text.enriching) return;
    const timer = setInterval(() => router.refresh(), 5_000);
    return () => clearInterval(timer); // Limpieza: deja de sondear al terminar o al salir de la página
  }, [text.enriching, router]);

  // [run]: ejecuta una Server Action y muestra su resultado (el RSC se revalida en el servidor → props nuevas)
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>, okText: string) =>
    start(async () => {
      const res = await fn();
      setMsg(res.ok ? { ok: true, text: okText } : { ok: false, text: res.message ?? "No se pudo completar." });
    });

  const metaDirty = (Object.keys(initialMeta) as Array<keyof typeof initialMeta>).some((k) => meta[k] !== initialMeta[k]);
  const dirty = metaDirty || body !== fullText || Object.keys(patches).length > 0;
  const onRowChange = (id: string, patch: Record<string, string> | null) =>
    setPatches((all) => {
      const next = { ...all };
      if (patch) next[id] = patch;
      else delete next[id];
      return next;
    });

  // [cancel]: descarta TODO lo no guardado (datos, texto completo y frases)
  const cancel = () => {
    setMeta(initialMeta);
    setBody(fullText);
    setPatches({});
    setResetKey((k) => k + 1);
    setMsg(null);
  };

  // [saveAll]: datos → texto completo (si cambió, re-divide y manda sobre las frases) o, si no, cada frase cambiada | secuencial: un error se informa y se detiene
  const saveAll = () =>
    start(async () => {
      if (metaDirty) {
        const r = await updateReadingMetaAction(text.id, meta);
        if (!r.ok) return setMsg({ ok: false, text: r.message ?? "No se pudieron guardar los datos." });
      }
      if (body !== fullText) {
        const res = await replaceReadingTextAction(text.id, textToParagraphs(body, verse));
        if (!res.ok) return setMsg({ ok: false, text: res.message });
        setPatches({});
        return setMsg({ ok: true, text: !res.pending ? "Guardado. El texto se dividió en frases." : res.enriching ? `Guardado. Generando IPA y traducción de ${res.pending} frase(s) en segundo plano…` : `Guardado. ${res.pending} frase(s) sin IPA o traducción: usa «Completar IPA y traducción».` });
      }
      for (const [id, patch] of Object.entries(patches)) {
        const r = await updateSentenceAction(text.id, id, patch);
        if (!r.ok) return setMsg({ ok: false, text: r.message });
      }
      setPatches({});
      setMsg({ ok: true, text: "Cambios guardados." });
    });

  const paragraphsByIndex = useMemo(() => {
    const groups = new Map<number, typeof text.sentences>(); // `Map` (ES2015): párrafo → frases en orden
    for (const s of text.sentences) groups.set(s.paragraph, [...(groups.get(s.paragraph) ?? []), s]);
    return [...groups.entries()];
  }, [text.sentences]);

  return (
    <div className="space-y-5">
      {/* [2026-11-24 · pedido del usuario]: cabecera DENTRO de un contenedor (DetailHeader) con Ver · Editar · Publicar · Eliminar en iconos (RowActions + Tip),
          igual que el borrador de las demás secciones de Gestión (antes título suelto y botones con texto) | «Editar» lleva al primer campo de esta misma página */}
      <DetailHeader
        icon={<BookOpenText className="size-8" />}
        title={text.title}
        meta={
          <span className="flex flex-wrap items-center gap-1.5 type-meta">
            <span className="badge bg-tone-brand-soft text-tone-brand">{languageLabel(text.language)}</span>
            <span className="badge bg-muted">{text.level}</span>
            <span className="badge bg-muted">{READING_GENRE_LABEL[text.genre] ?? text.genre}</span>
            <span className={`badge ${published ? "bg-tone-brand-soft text-tone-brand" : "bg-tone-warning-soft text-tone-warning"}`}>{published ? "Publicada" : "Borrador"}</span>
            <span className="text-muted-foreground">
              {text.sentenceCount} frases · {text.wordCount} palabras{text.source === "ai" ? " · generada con IA (revísala)" : ""}
            </span>
          </span>
        }
        actions={
          <>
            <Tip label="Descargar PDF">
              <a href={`/api/reading/texts/${enc(text.id)}/export?format=pdf&include=translation,ipa`} className="btn btn-ghost btn-sm size-8 p-0" download aria-label={`Descargar PDF: ${text.title}`}>
                <Download aria-hidden className="size-4" />
              </a>
            </Tip>
            <RowActions
              icons
              hard // El lector del estudiante es una pantalla del remoto Angular (rewrite) → navegación completa
              title={text.title}
              viewHref={`/lectura/${enc(text.id)}`}
              editHref="#rd-title"
              publish={{ isPublished: published, toggle: setActivityPublishedAction.bind(null, "reading", text.id, !published) }}
              onDelete={deleteActivityAction.bind(null, "reading", text.id)}
              deleteTitle="Eliminar lectura"
              afterDeleteHref="/admin/activities?tab=reading"
            />
          </>
        }
      />

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`rounded-lg border px-3 py-2 text-sm ${msg.ok ? "border-tone-info-line bg-tone-info-soft text-tone-info" : "border-tone-danger-line bg-tone-danger-soft text-tone-danger"}`}>
          {msg.text}
        </p>
      )}

      {/* ── Datos ── */}
      <section aria-labelledby="reading-meta" className="surface space-y-3 p-5">
        <h2 id="reading-meta" className="title-section">Datos</h2>
        {/* [2026-11-16]: sin «Guardar» propio → lo guarda el botón único del final */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="rd-title" className="mb-1 block text-xs font-semibold text-muted-foreground">Título <span className="req" aria-hidden>*</span></label>
            <input id="rd-title" required minLength={2} maxLength={160} value={meta.title} onChange={(e) => setMeta((m) => ({ ...m, title: e.target.value }))} className="control w-full" />
          </div>
          <div>
            <label htmlFor="rd-level" className="mb-1 block text-xs font-semibold text-muted-foreground">Nivel</label>
            <select id="rd-level" value={meta.level} onChange={(e) => setMeta((m) => ({ ...m, level: e.target.value }))} className="control w-full">
              {LEVEL_OPTIONS.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rd-genre" className="mb-1 block text-xs font-semibold text-muted-foreground">Género</label>
            <select id="rd-genre" value={meta.genre} onChange={(e) => setMeta((m) => ({ ...m, genre: e.target.value }))} className="control w-full">
              {READING_GENRE_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="rd-summary" className="mb-1 block text-xs font-semibold text-muted-foreground">Resumen en español</label>
            <textarea id="rd-summary" rows={2} maxLength={600} value={meta.summary} onChange={(e) => setMeta((m) => ({ ...m, summary: e.target.value }))} className="control w-full" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="rd-source" className="mb-1 block text-xs font-semibold text-muted-foreground">Autor o fuente</label>
            <input id="rd-source" maxLength={300} value={meta.sourceRef} onChange={(e) => setMeta((m) => ({ ...m, sourceRef: e.target.value }))} className="control w-full" />
          </div>
        </div>
      </section>

      {/* ── Texto completo (re-divide en frases) ── */}
      <details className="surface p-5">
        <summary className="cursor-pointer text-lg font-bold">Editar el texto completo</summary>
        <p className="mt-2 type-meta text-muted-foreground">Separa los párrafos con una línea en blanco{verse ? " (en un poema, un verso por línea)" : ""}. Al guardar se vuelve a dividir en frases; las que no cambian conservan su traducción e IPA.</p>
        <label htmlFor="rd-body" className="sr-only">Texto completo</label>
        <textarea id="rd-body" rows={12} value={body} onChange={(e) => setBody(e.target.value)} lang={text.language} className="control mt-3 w-full font-serif leading-relaxed" />
      </details>

      {/* ── Frases ── */}
      <section aria-labelledby="reading-sentences" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="reading-sentences" className="title-section">
            Frases ({text.sentences.length})
            {/* [2026-10-27]: en segundo plano → aviso informativo (role="status": el lector de pantalla lo anuncia sin interrumpir) */}
            {text.pending > 0 &&
              (text.enriching ? (
                <span role="status" className="ml-2 badge bg-tone-brand-soft text-tone-brand">Generando IPA/traducción… ({text.pending})</span>
              ) : (
                <span className="ml-2 badge bg-tone-warning-soft text-tone-warning">{text.pending} sin IPA o traducción</span>
              ))}
          </h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline btn-sm" disabled={pending} aria-busy={pending} onClick={() => run(async () => {
              const r = await enrichReadingAction(text.id);
              return r.ok ? { ok: true } : r;
            }, "IPA y traducción completadas donde faltaban.")}>
              <Languages aria-hidden className="size-4" /> Completar IPA y traducción
            </button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={pending} title="Recalcula las frases que no corregiste a mano" onClick={() => run(() => enrichReadingAction(text.id, true), "Recalculadas las frases no revisadas.")}>
              <RefreshCw aria-hidden className="size-4" /> Recalcular
            </button>
          </div>
        </div>
        {/* [2026-11-19]: conmutador «Mostrar IPA detallado» (role="switch" + aria-checked → el lector anuncia activado/desactivado) */}
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" role="switch" aria-checked={showIpa} checked={showIpa} onChange={(e) => setShowIpa(e.target.checked)} className="size-4 accent-[var(--primary)]" />
          Mostrar IPA detallado
        </label>
        {/* [Tabla por párrafo · 2026-11-19]: diseño docs/12 — cabecera «PÁRRAFO n · N FRASES CONFIGURADAS · Duración total» + tabla semántica con <th scope> | `overflow-x-auto` → responsive */}
        {paragraphsByIndex.map(([p, sentences]) => {
          const total = sentences.reduce((sum, s) => sum + speechSeconds(s.text), 0); // Suma de duraciones estimadas
          return (
            <section key={p} aria-labelledby={`par-${p}`} className="overflow-hidden rounded-xl border border-border bg-card">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-4 py-2.5">
                <h3 id={`par-${p}`} className="text-xs font-bold uppercase tracking-wide text-primary">
                  {verse ? "Estrofa" : "Párrafo"} {p + 1} · {sentences.length} {sentences.length === 1 ? "frase configurada" : "frases configuradas"}
                </h3>
                <span className="type-meta text-muted-foreground">
                  Duración total: <b className="font-mono text-foreground">{mmss(total)}</b>
                </span>
              </header>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <tr className="border-b border-border">
                      <th scope="col" className="px-3 py-2">#</th>
                      <th scope="col" className="px-3 py-2">Frase original ({text.language.toUpperCase()}){showIpa ? " / Transcripción IPA" : ""}</th>
                      <th scope="col" className="px-3 py-2">Traducción oficial (ES)</th>
                      <th scope="col" className="px-3 py-2">Audio TTS</th>
                      <th scope="col" className="px-3 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sentences.map((s, i) => (
                      // `key` con el texto: si el servidor cambia la frase, la fila se reinicia con los valores nuevos
                      <SentenceRow key={`${resetKey}:${s.id}:${s.text}:${s.translation}:${s.ipa}`} index={`${p + 1}.${i + 1}`} showIpa={showIpa} language={text.language} sentence={s} onResult={setMsg} onChange={onRowChange} />
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </section>

      {/* [2026-11-16 · Acciones únicas]: Cancelar + Guardar al final (antes un «Guardar» por frase, por datos y por texto) | barra fija abajo mientras hay cambios */}
      {/* [2026-11-24 · pedido del usuario]: sin contenedor blanco → los botones van sueltos a la derecha, como en el resto de formularios de Gestión */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {dirty && <span className="mr-auto type-meta text-tone-warning">Hay cambios sin guardar.</span>}
        <button type="button" className="btn btn-ghost btn-lg" disabled={pending || !dirty} onClick={cancel}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-lg" disabled={pending || !dirty || !body.trim() || meta.title.trim().length < 2} aria-busy={pending} onClick={saveAll}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </div>
  );
}
