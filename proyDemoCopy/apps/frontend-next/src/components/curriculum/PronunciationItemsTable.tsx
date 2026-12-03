import type { ReactNode } from "react";
import { SpeakButton } from "@/components/curriculum/SpeakButton"; // [Audio]: voz natural del sistema → espeak-ng → navegador
import type { CurriculumItem, PronunciationContent } from "@/types/curriculum";
// [PronunciationItemsTable · 2026-11-24 · pedido del usuario]: las fichas de pronunciación de los docentes (BD) como «CUÁNDO SE USA» en TABLA numerada
// (antes tarjetas sueltas «Fichas de tus docentes») → Nº · Ficha (texto + IPA) · Cuándo se usa (regla) · Ejemplos (palabras y frases con audio) · Acciones (solo Gestión)
// Distinción por número (01, 02…) y por color con texto: palabras en chips de marca, frases en chips informativos con su etiqueta (WCAG 1.4.1: no solo color)
// [Patrón]: Presentational (RSC) + Render Prop (`actions`) | [Principio]: DRY (estudiante y Gestión usan la misma tabla) + SRP | [Paradigma]: Declarativo

// [2026-11-27]: genérico `T` (TS) → también acepta el borrador del formulario (solo id, idioma y contenido) para «Así lo verá el estudiante»
type TableItem = Pick<CurriculumItem, "id" | "language" | "content">;
export interface PronunciationItemsTableProps<T extends TableItem> {
  items: ReadonlyArray<T>; // Fichas de pronunciación de la BD (o del formulario)
  actions?: (item: T) => ReactNode; // [Gestión]: estado + Ver · Editar · Publicar · Eliminar de cada ficha
}

export function PronunciationItemsTable<T extends TableItem>({ items, actions }: PronunciationItemsTableProps<T>) {
  return (
    // `overflow-x-auto`: la tabla se desplaza en móvil sin romper el ancho de la página
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <tr>
            <th scope="col" className="w-12 px-3 py-2">Nº</th>
            <th scope="col" className="px-3 py-2">Ficha</th>
            <th scope="col" className="min-w-[22rem] px-3 py-2">Cuándo se usa</th> {/* [2026-11-30 · pedido del usuario]: más ancho */}
            <th scope="col" className="px-3 py-2">Ejemplos</th>
            {actions && <th scope="col" className="px-3 py-2 text-right">Acciones</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((it, i) => {
            const c = it.content as unknown as PronunciationContent; // `as unknown as` (TS): contenido JSON del tipo «pronunciation»
            const ipaLang = `${it.language}-fonipa`;
            return (
              <tr key={it.id} className="align-top" lang={it.language}>
                {/* Número 01, 02… → orden visible además del color */}
                <td className="px-3 py-3">
                  {/* [2026-11-25 · pedido del usuario]: MISMO estilo de Nº que «Corpus de palabras» (mono, negrita, gris) */}<span className="font-mono text-xs font-bold text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                </td>
                <td className="px-3 py-3">
                  <span className="flex items-center gap-2">
                    <SpeakButton text={c.text} lang={it.language} variant={c.ipa?.variant} label={`Escuchar «${c.text}»`} />
                    <b className="text-base">{c.text}</b>
                  </span>
                  {c.ipa?.value && <span lang={ipaLang} className="mt-1 block font-mono text-sm">{c.ipa.value}</span>}
                </td>
                <td lang="es" className="min-w-[22rem] px-3 py-3 leading-relaxed">
                  {c.ruleEs || c.articulationEs || <span className="text-muted-foreground">—</span>}
                  {c.ruleEs && c.articulationEs && <p className="mt-1 type-meta text-muted-foreground">{c.articulationEs}</p>}
                </td>
                <td className="px-3 py-3">
                  {/* Palabras (chip de marca) y frases (chip informativo con «Frase») → dos colores y dos etiquetas */}
                  {/* [2026-11-30 · pedido del usuario «que las frases estén listadas»]: palabras y frases una debajo de otra (lista vertical) */}
                  <ul className="flex min-w-[16rem] flex-col items-start gap-1.5">
                    {(c.words ?? []).map((w) => (
                      <li key={`w-${w.text}`} className="inline-flex items-center gap-1.5 rounded-lg bg-tone-brand-soft px-2 py-1">
                        <SpeakButton text={w.text} lang={it.language} variant={c.ipa?.variant} label={`Escuchar «${w.text}»`} />
                        <b>{w.text}</b>
                        {w.ipa && <span lang={ipaLang} className="font-mono text-xs">[{w.ipa}]</span>}
                        {w.translationEs && <span lang="es" className="text-xs text-muted-foreground">· {w.translationEs}</span>}
                      </li>
                    ))}
                    {(c.examples ?? []).map((e) => (
                      <li key={`e-${e.text}`} className="inline-flex items-center gap-1.5 rounded-lg bg-tone-info-soft px-2 py-1">
                        <span className="text-[10px] font-bold uppercase text-tone-info">Frase</span>
                        <SpeakButton text={e.text} lang={it.language} variant={c.ipa?.variant} label={`Escuchar «${e.text}»`} />
                        <span>{e.text}</span>
                        {e.translationEs && <span lang="es" className="text-xs text-muted-foreground">· {e.translationEs}</span>}
                      </li>
                    ))}
                    {!c.words?.length && !c.examples?.length && <li className="text-muted-foreground">—</li>}
                  </ul>
                </td>
                {actions && (
                  <td className="px-3 py-3">
                    <span className="flex flex-wrap items-center justify-end gap-2">{actions(it)}</span>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
