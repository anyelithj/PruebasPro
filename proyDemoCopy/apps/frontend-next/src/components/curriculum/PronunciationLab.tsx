"use client"; // [Next.js]: Client Component → micrófono (MediaRecorder), reconocimiento de voz (Web Speech API) y estado
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Mic, RefreshCw, Square, Volume2 } from "lucide-react"; // Iconos SVG (decorativos: cada botón tiene texto)
import { SpeakButton } from "@/components/curriculum/SpeakButton";
import { IpaMarks } from "@/components/curriculum/IpaMarks"; // [2026-11-24]: resalta el fonema practicado en la IPA
// [PronunciationLab · 2026-11-22 · plantillas 30.2 (4.2) · 32.3]: «Laboratorio de grabación fonética» — frase objetivo con su IPA, GRABAR, escuchar mi toma y repetir (máx. 3 intentos)
// La precisión = palabras de la frase que el reconocedor del navegador entendió / palabras de la frase (nada inventado: si el navegador no reconoce voz, solo se graba y se escucha)
// [Patrón]: State Machine (idle → recording → done) + Progressive Enhancement | [Principio]: SRP (scoreWords es pura y se prueba aparte) | [Paradigma]: Reactivo + Funcional
// [A11y]: estado en `role="status"` + `aria-live`, cada palabra marcada con ✓/✗ además del color (WCAG 1.4.1), botones con texto visible

const MAX_TRIES = 3;

// [normalize]: minúsculas sin signos → palabras comparables | `\p{L}` (regex Unicode, ES2018): letras de cualquier idioma | Función pura
const words = (s: string): string[] => s.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, " ").split(/\s+/).filter(Boolean);

// [scoreWords]: qué palabras de la frase objetivo aparecen en lo reconocido (cada palabra reconocida cuenta una sola vez) | Función pura
export function scoreWords(target: string, heard: string): { word: string; ok: boolean }[] {
  const pool = words(heard);
  return target.split(/\s+/).filter(Boolean).map((word) => {
    const i = pool.indexOf(words(word)[0] ?? "");
    if (i >= 0) pool.splice(i, 1); // `splice` (ES): consume la palabra → no se cuenta dos veces
    return { word, ok: i >= 0 };
  });
}

// [Web Speech API]: TypeScript no la declara → tipo mínimo propio (sin `any`)
type Recognition = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; start(): void; stop(): void };
const recognitionCtor = (): (new () => Recognition) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => Recognition) | null;
};

// [LabExercise · 2026-11-24]: un ejercicio del carrusel = frase (o par mínimo) + su IPA + tipo visible («Frase», «Par mínimo», «Ficha del docente»)
export interface LabExercise { text: string; ipa?: string; kind: string; translationEs?: string } // [2026-11-30]: + traducción de la frase objetivo

export interface PronunciationLabProps {
  exercises: ReadonlyArray<LabExercise>; // [2026-11-24]: varias frases para practicar (antes solo la primera de la ficha)
  language: string;
  variant?: string; // en-GB / en-US…
  focus: string; // Fonema que se practica (para la pista)
  marks?: ReadonlyArray<string>; // [2026-11-24]: variantes del símbolo a resaltar en la IPA (UK/US)
}

// [Take · 2026-11-24]: resultado de la última toma de un ejercicio → resumen de todas las frases y precisión total
type Take = { pct: number; result: { word: string; ok: boolean }[]; heard: string };

// [totalPrecision]: media de las precisiones de los ejercicios ya grabados (null si no hay ninguno) | `reduce` (ES5) | Función pura (testeada)
export const totalPrecision = (takes: ReadonlyArray<Pick<Take, "pct">>): number | null =>
  takes.length ? Math.round(takes.reduce((a, t) => a + t.pct, 0) / takes.length) : null;

// [PronunciationLab · carrusel 2026-11-24 · pedido del usuario «más ejercicios»]: ◀ Ejercicio n de N ▶ + puntos; cada ejercicio es una toma independiente
// `key={i}` (React): cambiar de ejercicio monta una toma nueva → intentos, grabación y precisión empiezan de cero sin lógica de reseteo | [Patrón]: Carousel + Composite
// [2026-11-24 · pedido del usuario]: carrusel dentro de un contenedor + «Resumen de la práctica»: todas las frases con su feedback (qué palabra falló y cómo suena bien) y la precisión total
const NAV_BTN = "grid size-11 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"; // = flechas de PhraseCarousel

export function PronunciationLab({ exercises, language, variant, focus, marks = [] }: PronunciationLabProps) {
  const [i, setI] = useState(0); // `useState` (React): ejercicio visible
  const [takes, setTakes] = useState<Record<number, Take>>({}); // Última toma por ejercicio (índice → resultado)
  const [round, setRound] = useState(0); // [2026-11-25]: vuelta de práctica → forma parte de la `key` de LabTake (reinicia intentos y grabación)
  // [restart · 2026-11-25 · pedido del usuario «el resumen se debe limpiar al salir o al volver a empezar»]: vacía resumen, vuelve al ejercicio 1 y monta tomas nuevas
  const restart = () => { setTakes({}); setI(0); setRound((r) => r + 1); };
  // `useEffect` cleanup (React 19): al salir de la sección (desmontar u ocultarse con <Activity> de Next 16) el resumen queda limpio para la próxima visita
  useEffect(() => () => { setTakes({}); setI(0); }, []);
  const ex = exercises[i];
  if (!ex) return null;
  const done = Object.entries(takes).map(([k, t]) => [Number(k), t] as const).sort((a, b) => a[0] - b[0]); // `Object.entries` (ES2017): ejercicios grabados en orden
  const total = totalPrecision(done.map(([, t]) => t));
  // Módulo → circular | [2026-11-25]: pasar del último al primero con todas las frases practicadas = empezar otra vuelta → resumen limpio
  const go = (d: number) => (d > 0 && i === exercises.length - 1 && done.length === exercises.length ? restart() : setI((n) => (n + d + exercises.length) % exercises.length));
  const many = exercises.length > 1;
  return (
    <div className="space-y-4">
      {/* [Carrusel · 2026-11-25 · pedido del usuario «el carrusel debe estar en el contenedor de la frase objetivo, no por fuera»]:
          cabecera «Ejercicio N de M» + toma; flechas ◀ ▶ y puntos viven DENTRO de la caja «Frase objetivo para lectura fonética» (slots `prev`/`next`/`dots` de LabTake) | teclas ← → */}
      <section aria-roledescription="carrusel" aria-label="Ejercicios de pronunciación" className="surface overflow-hidden"
        onKeyDown={(e) => { if (e.key === "ArrowLeft" && (e.target as HTMLElement).tagName !== "INPUT") go(-1); if (e.key === "ArrowRight" && (e.target as HTMLElement).tagName !== "INPUT") go(1); }}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
          <p aria-live="polite" className="text-sm font-semibold">Ejercicio <span className="tabular-nums">{i + 1}</span> de <span className="tabular-nums">{exercises.length}</span></p>
          <span className="badge bg-muted text-muted-foreground">{ex.kind}</span>
        </div>
        <div className="p-4 sm:p-5">
          <LabTake key={`${round}-${i}`} sentence={ex.text} ipa={ex.ipa} translationEs={ex.translationEs} language={language} variant={variant} focus={focus} marks={marks}
            prev={many ? <button type="button" className={NAV_BTN} onClick={() => go(-1)} aria-label="Ejercicio anterior"><ChevronLeft aria-hidden className="size-5" /></button> : null}
            next={many ? <button type="button" className={NAV_BTN} onClick={() => go(1)} aria-label="Ejercicio siguiente"><ChevronRight aria-hidden className="size-5" /></button> : null}
            dots={many ? (
              <nav aria-label="Elegir ejercicio" className="flex flex-wrap justify-center gap-1.5 pt-3">
                {exercises.map((e, n) => (
                  <button key={`${e.text}-${n}`} type="button" onClick={() => setI(n)} aria-label={`Ir al ejercicio ${n + 1}`} aria-current={n === i ? "step" : undefined}
                    className={`h-2.5 rounded-full transition-all ${n === i ? "w-6 bg-primary" : "w-2.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"}`} />
                ))}
              </nav>
            ) : null}
            // [2026-11-30 · pedido del usuario «al repetir el laboratorio el Resumen se limpia solo»]: con TODAS las frases ya grabadas, la toma siguiente
            //   empieza una vuelta nueva → el resumen se queda solo con esta toma
            onTake={(t) => setTakes((m) => (Object.keys(m).length >= exercises.length ? { [i]: t } : { ...m, [i]: t }))} />
        </div>
      </section>

      {/* ── Resumen: todas las frases practicadas con su feedback + precisión total ── */}
      {/* [2026-11-25 · pedido del usuario «que el Resumen de la práctica esté siempre, sin ocultarse»]: <section> fija (antes <details> plegable y solo con tomas) */}
        <section aria-labelledby="lab-summary-h" className="rounded-2xl border border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4">
            <h3 id="lab-summary-h" className="font-bold">Resumen de la práctica</h3>
            <span className="flex flex-wrap items-center gap-2">
              <span className="badge bg-muted text-muted-foreground">{done.length} de {exercises.length} ejercicios</span>
              {total !== null && <span className="badge bg-tone-brand-soft text-tone-brand">Precisión total {total} %</span>}
            </span>
          </div>
          <div className="space-y-3 px-4 pb-4">
          {done.length === 0 && <p className="type-meta text-muted-foreground">Graba una frase del carrusel: aquí verás cada frase con su precisión y la precisión total.</p>}
          <ol className="space-y-2">
            {done.map(([n, t]) => (
              <li key={n} className="space-y-1.5 rounded-xl border border-border p-3 text-sm">
                <p className="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" className="text-left font-semibold hover:underline" onClick={() => setI(n)} lang={language}>{n + 1}. “{exercises[n]?.text}”</button>
                  {/* Tono por tramo + el número siempre visible (no solo color) */}
                  <span className={`badge ${t.pct >= 80 ? "bg-tone-success-soft text-tone-success" : t.pct >= 50 ? "bg-tone-warning-soft text-tone-warning" : "bg-tone-danger-soft text-tone-danger"}`}>{t.pct} %</span>
                </p>
                <ul className="flex flex-wrap gap-1.5" aria-label="Palabras de la frase">
                  {t.result.map((r, k) => (
                    <li key={`${r.word}-${k}`} lang={language} className={`rounded-md px-2 py-0.5 ${r.ok ? "bg-tone-success-soft text-tone-success" : "bg-tone-danger-soft text-tone-danger"}`}>
                      {r.ok ? "✓" : "✗"} {r.word}
                    </li>
                  ))}
                </ul>
                <Feedback take={t} language={language} variant={variant} />
              </li>
            ))}
          </ol>
          {/* [2026-11-25]: «Volver a empezar» → resumen limpio y nueva vuelta desde el ejercicio 1 */}
          <button type="button" className="btn btn-outline btn-sm" onClick={restart}><RefreshCw aria-hidden className="size-4" /> Volver a empezar</button>
          {/* `role="status"` (WAI-ARIA): el total se anuncia al cambiar */}
          {done.length > 0 && <p role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-tone-brand-soft px-4 py-3 font-bold text-tone-brand">
            <span>Precisión total ({done.length} {done.length === 1 ? "ejercicio" : "ejercicios"})</span>
            <span className="text-xl">{total} %</span>
          </p>}
          </div>
        </section>
    </div>
  );
}

// [Feedback · 2026-11-24 · «que sea más claro el error y cómo debe ser»]: lo que se entendió (rojo) + cada palabra fallida con su forma correcta y audio (azul)
function Feedback({ take, language, variant }: { take: Take; language: string; variant?: string }) {
  const missed = take.result.filter((r) => !r.ok);
  if (!missed.length) return <p className="text-sm text-tone-success">✓ Se entendieron todas las palabras.</p>;
  return (
    <div className="space-y-1.5 text-sm">
      <p className="text-muted-foreground">Se entendió: <q lang={language} className="font-medium text-tone-danger">{take.heard}</q></p>
      <p className="flex flex-wrap items-center gap-1.5">
        <span className="text-muted-foreground">Debe sonar así:</span>
        {missed.map((r, k) => (
          <span key={`${r.word}-${k}`} lang={language} className="inline-flex items-center gap-1 rounded-md bg-tone-info-soft px-1.5 py-0.5 font-semibold text-tone-info">
            <SpeakButton text={r.word} lang={language} variant={variant} label={`Escuchar «${r.word}»`} /> {r.word}
          </span>
        ))}
      </p>
    </div>
  );
}

// [LabTake]: una toma de grabación de UNA frase (la lógica de antes, intacta)
// [2026-11-25]: `prev`/`next`/`dots` = slots del carrusel → se pintan dentro de la caja de la frase objetivo | [Patrón]: Slot (composición React)
function LabTake({ sentence, ipa, translationEs, language, variant, focus, marks, onTake, prev, next, dots }: { sentence: string; ipa?: string; translationEs?: string; language: string; variant?: string; focus: string; marks: ReadonlyArray<string>; onTake: (t: Take) => void; prev?: ReactNode; next?: ReactNode; dots?: ReactNode }) {
  const [state, setState] = useState<"idle" | "recording" | "done">("idle");
  const [tries, setTries] = useState(0);
  const [heard, setHeard] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const [error, setError] = useState("");
  const rec = useRef<MediaRecorder | null>(null); // `useRef` (React): instancias que no provocan render
  const sr = useRef<Recognition | null>(null);
  const canRecognize = typeof window !== "undefined" && recognitionCtor() !== null;

  // [Limpieza]: libera la URL del audio grabado al cambiar o desmontar (`URL.revokeObjectURL`, Web API)
  useEffect(() => () => void (audioUrl && URL.revokeObjectURL(audioUrl)), [audioUrl]);

  const result = heard ? scoreWords(sentence, heard) : [];
  const pct = result.length ? Math.round((100 * result.filter((r) => r.ok).length) / result.length) : null;

  async function start() {
    setError("");
    setHeard("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); // `getUserMedia` (Web API): pide permiso del micrófono
      const chunks: Blob[] = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop()); // Apaga el micrófono
        setAudioUrl(URL.createObjectURL(new Blob(chunks, { type: mr.mimeType })));
      };
      mr.start();
      rec.current = mr;
      const Ctor = recognitionCtor();
      if (Ctor) {
        const r = new Ctor();
        r.lang = variant ?? language;
        r.interimResults = false;
        r.onresult = (e) => setHeard(Array.from(e.results, (x) => x[0]?.transcript ?? "").join(" "));
        r.start();
        sr.current = r;
      }
      setState("recording");
    } catch {
      setError("No se pudo usar el micrófono: revisa el permiso del navegador.");
    }
  }

  function stop() {
    rec.current?.stop();
    sr.current?.stop();
    setState("done");
    setTries((n) => n + 1);
  }

  // [Mejor intento]: se guarda la mejor precisión de esta visita
  // [2026-11-24]: + avisa al carrusel (resumen y precisión total) | `onTake` fuera de deps: el padre la recrea en cada render
  useEffect(() => {
    if (pct === null) return;
    setBest((b) => (b === null ? pct : Math.max(b, pct)));
    onTake({ pct, result: scoreWords(sentence, heard), heard });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pct, heard]);

  const left = MAX_TRIES - tries;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="badge bg-muted text-muted-foreground">Intento {Math.min(tries + (state === "recording" ? 1 : 0), MAX_TRIES) || 1} de {MAX_TRIES}</span>
        {best !== null && <span className="badge bg-tone-brand-soft text-tone-brand">Mejor precisión: {best} %</span>}
      </div>
      <div className="rounded-xl border border-border bg-muted/40 p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Frase objetivo para lectura fonética</p>
        {/* `grid-cols-[auto_1fr_auto]` (CSS Grid): ◀ frase ▶ en una fila; `min-w-0` deja que la frase haga wrap en móvil */}
        <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          {prev ?? <span />}
          <div className="min-w-0 text-center">
            <p className="flex flex-wrap items-center justify-center gap-2 text-lg font-semibold" lang={language}>
              “{sentence}” <SpeakButton text={sentence} lang={language} variant={variant} label={`Escuchar «${sentence}»`} />
            </p>
            {ipa && <p lang={`${language}-fonipa`} className="mt-1 font-mono text-sm text-tone-brand">/<IpaMarks ipa={ipa} marks={marks} />/</p>}
            {translationEs && <p lang="es" className="mt-1 text-sm text-muted-foreground">{translationEs}</p> /* [2026-11-30 · pedido del usuario]: traducción de la frase objetivo */}
          </div>
          {next ?? <span />}
        </div>
        {dots}
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        <p role="status" aria-live="polite" className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {state === "recording" ? "Grabando… pulsa para terminar" : left > 0 ? "Listo para grabar" : "Sin intentos: repite para empezar de nuevo"}
        </p>
        {state === "recording" ? (
          <button type="button" onClick={stop} className="grid size-16 place-items-center rounded-full bg-tone-danger text-white shadow-md" aria-label="Detener grabación">
            <Square aria-hidden className="size-6" />
          </button>
        ) : (
          <button type="button" onClick={start} disabled={left <= 0} className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-md disabled:opacity-50" aria-label="Grabar">
            <Mic aria-hidden className="size-7" />
          </button>
        )}
        <p className="max-w-md type-meta text-muted-foreground">
          Presiona el micrófono y pronuncia la frase cuidando el sonido <span className="font-mono font-semibold">/{focus}/</span>.
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-tone-danger">{error}</p>}

      {state === "done" && (
        <div className="space-y-3 rounded-xl border border-border p-4">
          {canRecognize && result.length > 0 ? (
            <>
              <p className="font-semibold">Precisión: {pct} %</p>
              <ul className="flex flex-wrap gap-1.5" aria-label="Palabras reconocidas">
                {result.map((r, i) => (
                  <li key={`${r.word}-${i}`} className={`rounded-md px-2 py-0.5 text-sm ${r.ok ? "bg-tone-brand-soft text-tone-brand" : "bg-tone-danger-soft text-tone-danger line-through"}`} lang={language}>
                    {r.ok ? "✓" : "✗"} {r.word}
                  </li>
                ))}
              </ul>
              <Feedback take={{ pct: pct ?? 0, result, heard }} language={language} variant={variant} />
            </>
          ) : (
            <p className="type-meta text-muted-foreground">{canRecognize ? "No se reconoció voz: acércate al micrófono y repite." : "Tu navegador no reconoce voz (prueba Chrome o Edge): escucha tu toma y compárala con el audio."}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {audioUrl && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => void new Audio(audioUrl).play()}>
                <Volume2 aria-hidden className="size-4" /> Escuchar mi toma
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTries(0); setHeard(""); setState("idle"); }}>
              <RefreshCw aria-hidden className="size-4" /> Repetir intento
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
