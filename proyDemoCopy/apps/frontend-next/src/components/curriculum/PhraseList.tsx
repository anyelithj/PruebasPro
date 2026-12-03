import type { ReactNode } from "react";
import { SpeakButton } from "@/components/curriculum/SpeakButton"; // [Reutilizar]: audio normal y lento (servidor → voz del navegador)
import { IpaTextHost } from "@/components/language/IpaTextHost"; // [Reutilizar]: IPA de la frase (la del docente o calculada)
import type { Phrase } from "@/components/curriculum/PhraseCarousel";
// [PhraseList · 2026-11-22 · estilo lección de conversación]: debajo del carrusel, TODAS las frases del tema en lista
// [2026-11-23 · Tabla alineada]: columnas fijas nº · frase · IPA · traducción · audio (como el «Corpus de palabras» del fonema) → cada dato en su hilera
// `aside` (opcional): estado y acciones por frase en Gestión → reemplaza las tarjetas que repetían la misma frase debajo
// [Patrón]: Presentational + Slot (render prop `aside`) | [Principio]: SRP + DRY (mismo `Phrase` que el carrusel; misma lista en Gestión y en Recursos) | [Paradigma]: Declarativo
// [A11y]: <ol> (orden de la lección) con encabezados visibles solo desde md (`aria-hidden`: cada celda ya lleva su contenido con `lang`), botones con nombre accesible

// [COLS]: plantilla de columnas compartida por la cabecera y las filas → todo queda alineado | `minmax(0,…)` (CSS Grid): el texto largo envuelve sin desbordar
const COLS = "md:grid-cols-[2rem_minmax(0,1.4fr)_minmax(0,1.3fr)_minmax(0,1.2fr)_auto]";
const COLS_ASIDE = "md:grid-cols-[2rem_minmax(0,1.4fr)_minmax(0,1.3fr)_minmax(0,1.2fr)_auto_auto]";

export function PhraseList({ phrases, language, label, aside }: { phrases: Phrase[]; language: string; label: string; aside?: (p: Phrase) => ReactNode }) {
  const cols = aside ? COLS_ASIDE : COLS;
  return (
    <section aria-label={label} className="surface overflow-hidden p-0">
      <h2 className="title-section flex items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
        {label} <span className="type-meta font-normal text-muted-foreground">{phrases.length} {phrases.length === 1 ? "frase" : "frases"}</span>
      </h2>
      {/* Cabecera de columnas (solo pantallas medianas en adelante; en móvil cada frase es una tarjeta apilada) */}
      <div aria-hidden className={`hidden gap-x-4 border-b border-border bg-muted/50 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground md:grid ${cols}`}>
        <span>Nº</span>
        <span>Frase</span>
        <span>IPA</span>
        <span>Traducción</span>
        <span>Audio</span>
        {aside && <span>Estado · acciones</span>}
      </div>
      <ol className="divide-y divide-border">
        {phrases.map((p, i) => (
          <li key={p.id} className={`grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 gap-y-1 px-4 py-3 md:items-center sm:px-5 ${cols}`}>
            <span aria-hidden className="row-span-4 font-mono text-xs font-bold text-muted-foreground md:row-span-1">{String(i + 1).padStart(2, "0")}</span>
            <div className="min-w-0">
              <p lang={language} className="font-semibold">{p.text}</p>
              {p.romanization && <p className="text-sm italic text-muted-foreground">{p.romanization}</p>}
            </div>
            <div className="min-w-0 text-sm"><IpaTextHost text={p.text} language={language} ipaOnly /></div>
            <p lang="es" className="min-w-0 text-sm text-muted-foreground">{p.translationEs || "—"}</p>
            <span className="flex items-center gap-1">
              <SpeakButton text={p.text} lang={language} label={`Escuchar «${p.text}»`} />
              <SpeakButton text={p.text} lang={language} slow label={`Escuchar «${p.text}» despacio`} />
            </span>
            {aside && <div className="col-start-2 flex flex-wrap items-center gap-2 md:col-start-auto">{aside(p)}</div>}
          </li>
        ))}
      </ol>
    </section>
  );
}
