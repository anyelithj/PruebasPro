"use client"; // [Next.js]: Client Component → estado de la diapositiva, teclado y Web Speech API
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { SpeakButton } from "@/components/curriculum/SpeakButton"; // [Reutilizar]: mismo botón de audio (normal y lento) que el resto de fichas
import { IpaTextHost } from "@/components/language/IpaTextHost"; // [Reutilizar]: IPA de la frase (la del docente o calculada)
import { hasSpeech, utterance } from "@/lib/speech";
// [PhraseCarousel · 2026-11-22]: Recursos → Frases en CARRUSEL (estilo lección de conversación): una frase a la vez, grande, con IPA, traducción y audio
// «Reproducir todo» pronuncia cada frase y pasa sola a la siguiente (onend de la Web Speech API) · flechas, puntos y teclas ← → para navegar
// [Patrón]: Presentational + State Machine mínima (índice + reproduciendo) | [Principio]: SRP + DRY (SpeakButton, IpaTextHost) | [Paradigma]: Declarativo + Reactivo (hooks de React 19)
// [A11y]: región `aria-roledescription="carrusel"` con `aria-live="polite"` (anuncia la frase), botones con nombre, «2 de 10» en texto, respeta el teclado

export interface Phrase {
  id: string;
  text: string;
  translationEs?: string;
  romanization?: string;
  emoji?: string; // [2026-11-24 · Vocabulario]: apoyo visual de la palabra (BD)
  image?: string; // Imagen (data URL ≤ 256 px guardada en la ficha) → tiene prioridad sobre el emoji
}

const PAUSE_MS = 900; // Silencio entre frases en «Reproducir todo» (constante nombrada)

// `noun` (2026-11-24): «Frase» o «Palabra» (vocabulario reutiliza el MISMO carrusel) | [Principio]: DRY
export function PhraseCarousel({ phrases, language, label = "Frases", noun = "Frase" }: { phrases: Phrase[]; language: string; label?: string; noun?: string }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false); // Se decide en el navegador (en el servidor no hay Web Speech API) → sin desajuste de hidratación
  useEffect(() => setCanSpeak(hasSpeech()), []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null); // `useRef` (React): id del temporizador sin re-render
  const total = phrases.length;
  const current = phrases[index];

  // `useCallback` (React): funciones estables para efectos y manejadores | `%` → vuelve al principio (carrusel circular)
  const go = useCallback((i: number) => setIndex(((i % total) + total) % total), [total]);
  const stop = useCallback(() => {
    setPlaying(false);
    if (timer.current) clearTimeout(timer.current);
    if (hasSpeech()) speechSynthesis.cancel();
  }, []);

  // [Reproducir todo]: dice la frase actual y al terminar avanza; en la última se detiene
  useEffect(() => {
    if (!playing || !current || !hasSpeech()) return;
    const u = utterance(current.text, language);
    u.onend = () => {
      timer.current = setTimeout(() => (index + 1 < total ? setIndex(index + 1) : setPlaying(false)), PAUSE_MS);
    };
    speechSynthesis.speak(u);
    return () => {
      u.onend = null; // Cambio manual de diapositiva → no encadenar la anterior
      if (timer.current) clearTimeout(timer.current);
    };
  }, [playing, index, current, language, total]);

  useEffect(() => stop, [stop]); // Al desmontar: silencio

  if (!current) return null;

  // [Teclado]: ← y → navegan (solo con el foco dentro del carrusel)
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") go(index + 1);
    if (e.key === "ArrowLeft") go(index - 1);
  };
  const navBtn = "grid size-11 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <section aria-roledescription="carrusel" aria-label={label} className="surface overflow-hidden" onKeyDown={onKey}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <p className="text-sm font-semibold">
          {noun} <span className="tabular-nums">{index + 1}</span> de <span className="tabular-nums">{total}</span>
        </p>
        {canSpeak && (
          <button type="button" className="btn btn-outline btn-sm" onClick={() => (playing ? stop() : setPlaying(true))} aria-pressed={playing}>
            {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />} {playing ? "Pausar" : "Reproducir todo"}
          </button>
        )}
      </div>

      {/* [2026-11-24]: escenario en gris medio (mezcla del token del texto secundario con la tarjeta → se adapta a cada tema) */}
      <div className="flex items-center gap-3 bg-[color-mix(in_oklab,var(--muted-foreground)_18%,var(--card))] px-3 py-8 sm:px-6">
        <button type="button" className={navBtn} onClick={() => { stop(); go(index - 1); }} aria-label={`${noun} anterior`}>
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        {/* `aria-live="polite"`: el lector anuncia la nueva frase al cambiar | `key` → React vuelve a montar (anima la entrada) */}
        <div key={current.id} aria-live="polite" className="fade-in min-w-0 flex-1 space-y-3 text-center" lang={language}>
          {/* [Visual · 2026-11-24]: imagen o emoji de la ficha encima de la palabra (decorativo: la palabra ya está en texto) */}
          {current.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL pequeña guardada en la BD (next/image no optimiza data URLs)
            <img src={current.image} alt="" className="mx-auto size-28 rounded-2xl object-cover shadow-sm" />
          ) : (
            current.emoji && <p aria-hidden className="text-6xl leading-none">{current.emoji}</p>
          )}
          <p className="text-2xl font-bold leading-snug sm:text-3xl">{current.text}</p>
          {current.romanization && <p className="text-muted-foreground">{current.romanization}</p>}
          {language !== "es" && (
            <div className="mx-auto max-w-2xl font-mono text-base text-foreground/80">
              <IpaTextHost text={current.text} language={language} ipaOnly />
            </div>
          )}
          {current.translationEs && (
            <p lang="es" className="text-muted-foreground">
              {current.translationEs}
            </p>
          )}
          <div className="flex justify-center gap-2 pt-1">
            <SpeakButton text={current.text} lang={language} label={`Escuchar «${current.text}»`} size="md" />
            <SpeakButton text={current.text} lang={language} label={`Escuchar despacio «${current.text}»`} slow size="md" />
          </div>
        </div>
        <button type="button" className={navBtn} onClick={() => { stop(); go(index + 1); }} aria-label={`${noun} siguiente`}>
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>

      {/* [Puntos]: ir a una frase concreta | `aria-current` marca la actual (no solo el color) */}
      <nav aria-label={`Elegir ${noun.toLowerCase()}`} className="flex flex-wrap justify-center gap-1.5 border-t border-border px-5 py-3">
        {phrases.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => { stop(); go(i); }}
            aria-label={`Ir a ${noun.toLowerCase()} ${i + 1}`}
            aria-current={i === index ? "true" : undefined}
            className={`h-2.5 rounded-full transition-all ${i === index ? "w-6 bg-primary" : "w-2.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"}`}
          />
        ))}
      </nav>
    </section>
  );
}
