"use client"; // [Next.js]: Client Component → el modal (Radix Dialog) necesita estado y eventos
import { Plus } from "lucide-react"; // Icono SVG decorativo (el botón lleva nombre accesible y tooltip)
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tip } from "@/components/ui/tooltip"; // [Gestión/Recursos]: globo al pasar el ratón o enfocar (Radix Tooltip)
import { SpeakButton } from "@/components/curriculum/SpeakButton";
import type { GrammarExample } from "@/types/curriculum";
// [MoreExamplesButton · 2026-11-24 · pedido del usuario]: «+» en «Acciones» de la tabla de la regla gramatical → modal con TODOS los ejemplos de esa modalidad
// (afirmativa, negativa o interrogativa con su respuesta corta y larga) | datos de la BD (los ejemplos guardados en la regla) | nada inventado
// [Patrón]: Presentational + Dialog (WAI-ARIA: foco atrapado, Esc, aria-modal lo da Radix) | [Principio]: SRP (la tabla sigue siendo RSC; solo esto es cliente)

const slashes = (ipa: string) => `/${ipa.trim().replace(/^\/|\/$/g, "")}/`; // «hɒt» y «/hɒt/» se ven igual | Función pura

export function MoreExamplesButton({ modeLabel, examples, lang }: { modeLabel: string; examples: ReadonlyArray<GrammarExample>; lang?: string }) {
  return (
    <Dialog>
      <Tip label={`Más ejemplos: ${modeLabel}`}>
        <DialogTrigger asChild>
          <button type="button" aria-label={`Más ejemplos: ${modeLabel}`} className="grid size-8 place-items-center rounded-lg text-primary hover:bg-tone-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Plus aria-hidden className="size-4" />
          </button>
        </DialogTrigger>
      </Tip>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Más ejemplos · {modeLabel}</DialogTitle>
          <DialogDescription>{examples.length} {examples.length === 1 ? "ejemplo" : "ejemplos"} de esta regla con su pronunciación y traducción.</DialogDescription>
        </DialogHeader>
        {/* <ol> (HTML): numerados → el orden se ve sin depender del color */}
        <ol className="space-y-2">
          {examples.map((ex, i) => (
            <li key={`${ex.text}-${i}`} className="flex gap-3 rounded-xl border border-border p-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-tone-brand-soft font-mono text-xs font-bold text-tone-brand">{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-0.5 text-sm">
                <p lang={lang} className="flex flex-wrap items-center gap-2 font-semibold">
                  {lang && <SpeakButton text={ex.text} lang={lang} label={`Escuchar «${ex.text}»`} />} {ex.text}
                </p>
                {ex.ipa && <p lang={`${lang ?? "en"}-fonipa`} className="font-mono text-xs">{slashes(ex.ipa)}</p>}
                {ex.translationEs && <p lang="es" className="text-muted-foreground">{ex.translationEs}</p>}
                <Answers ex={ex} lang={lang} />
              </div>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}

// [Answers]: respuesta corta y larga de una interrogativa (Cartilla «Respuesta: Yes + pronombre + auxiliar») | se reutiliza en la tabla | [Principio]: DRY
export function Answers({ ex, lang }: { ex: Pick<GrammarExample, "shortAnswer" | "longAnswer">; lang?: string }) {
  if (!ex.shortAnswer && !ex.longAnswer) return null;
  return (
    <dl className="mt-1 grid gap-0.5 text-xs">
      {ex.shortAnswer && (
        <div className="flex flex-wrap gap-1.5">
          <dt className="font-semibold text-tone-brand">Respuesta corta:</dt>
          <dd lang={lang}>{ex.shortAnswer}</dd>
        </div>
      )}
      {ex.longAnswer && (
        <div className="flex flex-wrap gap-1.5">
          <dt className="font-semibold text-tone-info">Respuesta larga:</dt>
          <dd lang={lang}>{ex.longAnswer}</dd>
        </div>
      )}
    </dl>
  );
}
