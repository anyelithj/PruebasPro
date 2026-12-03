"use client"; // [Next.js]: Client Component → estado del acento y de la velocidad (useState) + Web Speech API
import { useState } from "react";
import { AudioLines, Volume2 } from "lucide-react"; // Iconos SVG decorativos (cada botón lleva su nombre accesible)
import { hasNaturalVoice, playServerAudio, speak } from "@/lib/speech";
import { toUsIpa } from "@/config/ipa-chart";
import { phonemeSoundText } from "@/lib/phoneme-sound"; // [2026-11-24]: sonido aislado del fonema (espeak-ng `[[…]]`)
// [PhonemeAudioPanel · 2026-11-22 · rediseño 2026-11-23 · plantillas 3.5.3 «Muestra de referencia canónica» y 32.3 «Audio master nativo»]:
// botón grande ▶ con la palabra clave + selector de velocidad 0.5x · 0.75x · 1.0x + filas palabra [IPA] por acento (British RP / General American)
// El acento elegido cambia a la vez el audio (en-GB/en-US) y la notación IPA (bed /bed/ UK ↔ /bɛd/ US) | datos: palabras de la ficha (nada inventado)
// [Patrón]: Controlled Component + Presentational | [Principio]: SRP + DRY (mismo motor de voz que SpeakButton: voz natural → servidor → navegador) | [Paradigma]: Declarativo + Reactivo
// [A11y]: grupos con `aria-pressed` (toggle WAI-ARIA), IPA con `lang="…-fonipa"`, cada ▶ con nombre accesible

type Accent = "uk" | "us";
const RATES = [0.5, 0.75, 1] as const; // Velocidades del diseño 3.5.3
const ACCENT_NAME: Record<Accent, string> = { uk: "British RP", us: "General American" };

export interface PhonemeAudioPanelProps {
  language: string; // Idioma de la ficha (el interruptor solo existe en inglés)
  symbol: string; // Fonema en notación británica (la de la tabla)
  words: ReadonlyArray<readonly [text: string, ipa: string]>; // Palabras de referencia (la 1.ª es la canónica; se muestran 2 distintas)
}

// [play]: misma cadena que SpeakButton (voz natural del sistema → audio del servidor → voz del navegador) con la velocidad elegida
function play(text: string, lang: string, variant: string, rate: number) {
  if (hasNaturalVoice(variant) && speak(text, variant, rate)) return;
  void playServerAudio(text, lang, rate, variant).then((ok) => ok || speak(text, lang, rate));
}

// [Toggle]: grupo segmentado accesible | [Principio]: DRY (acento y velocidad)
function Toggle<T extends string | number>({ label, options, value, onChange, text }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void; text: (v: T) => string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border border-border bg-card p-0.5 text-[11px] font-bold">
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={`rounded-full px-2.5 py-1 transition-colors ${value === o ? "bg-(--btn-solid) text-white" : "text-muted-foreground hover:text-foreground"}`} /* [2026-11-25 · pedido del usuario «morado de un solo tono, no azul»]: MISMO morado sólido del botón «Filtrar» (--btn-solid) */
        >
          {text(o)}
        </button>
      ))}
    </div>
  );
}

export function PhonemeAudioPanel({ language, symbol, words }: PhonemeAudioPanelProps) {
  const [accent, setAccent] = useState<Accent>("uk"); // `useState` (React): acento activo
  const [rate, setRate] = useState<number>(1); // Velocidad de reproducción
  const en = language === "en";
  const us = en && accent === "us";
  const ipaLang = `${language}-fonipa`;
  const variant = en ? (us ? "en-US" : "en-GB") : language;
  // `Map` (ES2015) por texto → sin palabras repetidas | `slice(0, 3)`: canónica + dos más
  const shown = [...new Map(words.map((w) => [w[0], w])).values()].slice(0, 3);
  const [main, ...rest] = shown;
  const usSymbol = toUsIpa(symbol);
  const ipaOf = (ipa: string) => (us ? toUsIpa(ipa) : ipa);
  if (!main) return null;

  // [2026-11-24]: la muestra canónica es el SONIDO aislado del fonema (`[[E]]` → espeak-ng), no una palabra | sin mnemónico → la palabra clave
  const sound = phonemeSoundText(language, symbol);
  const shownSymbol = us ? usSymbol : symbol;
  const words3 = sound ? shown : rest; // Con sonido aislado, las tres palabras pasan a la fila de apoyo

  return (
    // [2026-11-24 · compacto]: menos alto → acento y velocidad en la misma fila, palabras de apoyo en chips (antes filas apiladas)
    <aside aria-label="Audio de referencia" className="space-y-2.5 self-start rounded-xl border border-border bg-muted/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          <AudioLines aria-hidden className="size-4" /> Audio master nativo
        </p>
        {en && <Toggle label="Acento" options={["uk", "us"] as const} value={accent} onChange={setAccent} text={(a) => a.toUpperCase()} />}
      </div>

      {/* [Muestra de referencia canónica · 3.5.3]: ▶ + sonido /e/ aislado (o la palabra clave si el idioma no tiene mnemónico) */}
      <div className="flex items-center gap-3 rounded-xl bg-card p-2.5">
        <button
          type="button"
          onClick={() => (sound ? void playServerAudio(sound, language, rate, variant) : play(main[0], language, variant, rate))}
          aria-label={sound ? `Reproducir el sonido /${shownSymbol}/ a ${rate}x` : `Reproducir «${main[0]}» a ${rate}x`}
          className="grid size-12 shrink-0 place-items-center rounded-full bg-(--btn-solid) text-white shadow-md transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {/* [2026-11-25 · «use el icono de audio que se usa»]: Volume2 = el mismo de SpeakButton (antes ▶ Play) */}
          <Volume2 aria-hidden className="size-5" />
        </button>
        <span className="min-w-0 flex-1">
          <b className="block text-sm">Muestra de referencia canónica</b>
          <span className="block truncate">
            {sound ? (
              <><span lang={ipaLang} className="font-mono text-2xl font-bold">/{shownSymbol}/</span> <span className="text-muted-foreground">sonido aislado</span></>
            ) : (
              <><span lang={language} className="text-lg font-semibold">{main[0]}</span> <span lang={ipaLang} className="font-mono text-lg">[{ipaOf(main[1])}]</span></>
            )}
          </span>
          <span className="type-meta text-muted-foreground">Voz nativa{en ? ` · ${ACCENT_NAME[accent]}` : ""}</span>
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Velocidad</span>
        <Toggle label="Velocidad" options={RATES} value={rate as (typeof RATES)[number]} onChange={setRate} text={(r) => `${r === 1 ? "1.0" : r}x`} />
      </div>

      {/* [Palabras de apoyo · 32.3]: chips ▶ palabra [IPA] en una sola fila que se ajusta (`flex-wrap`) */}
      {words3.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`Palabras con el sonido · ${en ? ACCENT_NAME[accent] : ""}`}>
          {words3.map(([text, ipa]) => (
            <li key={text}>
              <button
                type="button"
                onClick={() => play(text, language, variant, rate)}
                aria-label={`Reproducir «${text}» a ${rate}x`}
                className="inline-flex items-center gap-2 rounded-full border border-tone-brand-line bg-card px-3 py-1.5 text-base hover:bg-tone-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {/* [2026-11-25 · «los fonemas están muy pequeños»]: palabra base y su IPA en tamaño legible (antes text-xs) + icono de audio de la app */}
                <Volume2 aria-hidden className="size-4 text-tone-brand" />
                <b lang={language}>{text}</b> <span lang={ipaLang} className="font-mono text-base">[{ipaOf(ipa)}]</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* [/e/ o /ɛ/]: solo cuando las dos notaciones difieren → se explica que es el mismo fonema */}
      {en && usSymbol !== symbol && (
        <p className="type-meta text-muted-foreground">
          Mismo sonido, dos notaciones: <span lang={ipaLang} className="font-mono font-semibold">/{symbol}/</span> en diccionarios británicos y{" "}
          <span lang={ipaLang} className="font-mono font-semibold">/{usSymbol}/</span> en estadounidenses.
        </p>
      )}
    </aside>
  );
}
