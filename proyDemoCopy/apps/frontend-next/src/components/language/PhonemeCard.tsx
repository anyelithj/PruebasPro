import type { ReactNode } from "react"; // `ReactNode` (React): tipo del rótulo de la cabecera (texto o badge)
import Link from "next/link"; // `Link` (Next.js): navegación del cliente con prefetch
import { ChevronRight } from "lucide-react"; // Indicador «ver detalle» de cada tarjeta
import { SpeakButton } from "@/components/curriculum/SpeakButton"; // [Reutilización]: audio natural del sistema → espeak-ng del servidor → voz del navegador | [Principio]: DRY
import type { Language } from "@/types/quiz";

// [PhonemeCard · 2026-11-27 · pedido del usuario «las cards de Pronunciación con el MISMO diseño que las de inglés»]: tarjeta de un sonido
//   (/ʌ/ grande + rótulo · tabla Ejemplo · Sonido · Se escribe · Regla y uso · «Ver detalle y más ejemplos»), extraída de IpaChart para que el alfabeto de inglés
//   y las tarjetas de los REGISTROS de la BD (Recursos › Pronunciación, cualquier idioma) se vean iguales
// [Patrón]: Presentational Component (RSC; solo los botones de audio se hidratan) | [Principio]: SRP + DRY | [Paradigma]: Declarativo
// [A11y]: «stretched link» → un solo enlace con nombre claro cubre la tarjeta (`after:absolute after:inset-0`) y los audios quedan encima (`relative z-10`)
//   porque un <a> no puede contener <button> (HTML inválido) · tabla semántica con <caption> y <th scope="row"> · IPA con `lang="xx-fonipa"`
export interface PhonemeCardProps {
  symbol: string; // Símbolo IPA sin barras («ʃ»)
  href: string; // Ruta interna del detalle (empieza por «/»)
  label: string; // Nombre accesible del enlace
  tag: ReactNode; // Rótulo de la cabecera («VOCALES CORTAS», badge de fichas, nivel…)
  language: Language;
  example: string; // Palabra clave («Schule»)
  exampleIpa?: string; // IPA de la palabra clave (con o sin barras)
  spellings?: string; // Grafías («sch, ch») o, en los registros, palabras donde se oye
  spellingsLabel?: string; // Rótulo de esa fila (por defecto «Se escribe»)
  ruleEs?: string; // Regla y uso
}

const bare = (ipa: string) => ipa.trim().replace(/^\/|\/$/g, ""); // «/hɒt/» y «hɒt» se ven igual | Función pura

export function PhonemeCard({ symbol, href, label, tag, language, example, exampleIpa, spellings, spellingsLabel = "Se escribe", ruleEs }: PhonemeCardProps) {
  const ipaLang = `${language}-fonipa`; // `lang` BCP 47: transcripción fonética del idioma
  const th = "px-3 py-2 text-left text-[11px] font-semibold uppercase text-muted-foreground";
  return (
    <li className="group relative flex flex-col surface-interactive">
      <div className="flex items-center justify-between gap-2 bg-tone-brand-soft px-4 py-3">
        <Link href={href} aria-label={label} className="font-mono text-3xl font-extrabold text-tone-brand after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
          <span lang={ipaLang}>/{bare(symbol)}/</span>
        </Link>
        {typeof tag === "string" ? <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{tag}</span> : tag}
      </div>
      <table className="w-full text-sm">
        <caption className="sr-only">Fonema /{bare(symbol)}/: ejemplo, grafías y regla</caption>
        <tbody>
          <tr className="border-t border-border align-top">
            <th scope="row" className={`w-28 ${th}`}>Ejemplo</th>
            <td className="px-3 py-2">
              <span className="flex flex-wrap items-center gap-1.5">
                <span lang={language} className="font-semibold">{example}</span>
                {exampleIpa && <span lang={ipaLang} className="font-mono text-xs text-muted-foreground">/{bare(exampleIpa)}/</span>}
              </span>
            </td>
          </tr>
          <tr className="border-t border-border align-top">
            <th scope="row" className={th}>Sonido</th>
            <td className="px-3 py-2">
              <span className="relative z-10 flex flex-wrap items-center gap-1.5">
                {/* Inglés: acento británico y estadounidense; los demás idiomas, su voz */}
                {language === "en" ? (
                  <>
                    <SpeakButton text={example} lang="en" variant="en-GB" label={`Escuchar «${example}» en acento británico`} />
                    <span aria-hidden className="text-[10px] font-semibold text-muted-foreground">UK</span>
                    <SpeakButton text={example} lang="en" variant="en-US" label={`Escuchar «${example}» en acento estadounidense`} />
                    <span aria-hidden className="text-[10px] font-semibold text-muted-foreground">US</span>
                  </>
                ) : (
                  <SpeakButton text={example} lang={language} label={`Escuchar «${example}»`} />
                )}
              </span>
            </td>
          </tr>
          {spellings && (
            <tr className="border-t border-border align-top">
              <th scope="row" className={th}>{spellingsLabel}</th>
              <td lang={language} className="px-3 py-2 font-mono text-xs"><span className="line-clamp-1">{spellings}</span></td> {/* [2026-11-28 · «las cards de FR/DE/PT están muy largas»]: 1 línea → misma altura que las de inglés */}
            </tr>
          )}
          {ruleEs && (
            <tr className="border-t border-border align-top">
              <th scope="row" className={th}>Regla y uso</th>
              <td className="px-3 py-2 text-xs leading-relaxed"><span className="line-clamp-3" title={ruleEs}>{ruleEs}</span></td> {/* `line-clamp-3` (Tailwind): el texto completo está en el detalle */}
            </tr>
          )}
        </tbody>
      </table>
      {/* [Pista visual]: decorativa (el nombre del enlace ya lo dice) */}
      <span aria-hidden className="mt-auto flex items-center justify-end gap-1 border-t border-border px-3 py-2 text-xs font-semibold text-tone-brand group-hover:underline">
        Ver detalle y más ejemplos <ChevronRight className="size-3.5" />
      </span>
    </li>
  );
}
