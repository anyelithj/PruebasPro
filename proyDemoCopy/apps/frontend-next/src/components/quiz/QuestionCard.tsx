"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2 } from "lucide-react"; // Iconos decorativos (el texto del botón da el significado)
import { AnswerOption } from "./AnswerOption";
import { stripMarkup } from "@/lib/strip-markup";
import { speak } from "@/lib/speech";
import type { QuestionPublic } from "@/types/quiz";
// [QuestionCard]: pregunta + opciones + estado seleccion | [Patron]: Composite | [Principio]: SRP | [Paradigma]: Funcional + JSX
// [2026-11-27 · examen por destrezas]: + completar el espacio (Reading), escucha y responde / dictado (Listening, máx. 2 reproducciones) y decir la frase (Speaking, Web Speech API)
// [A11y]: botones con texto, contador de reproducciones en aria-live, campo con <label> · [Progressive Enhancement]: sin reconocimiento de voz se escribe

const MAX_PLAYS = 2; // Listening: como en los exámenes oficiales, el audio se oye dos veces
const LISTEN_TYPES = new Set(["listening", "dictation"]);
const TEXT_TYPES = new Set(["open_answer", "fill_blank", "listening", "dictation", "speaking"]);

// [Recognizer]: forma mínima de SpeechRecognition (TypeScript no la declara) → sin `any`
interface Recognizer {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

export interface QuestionCardProps {
  question: QuestionPublic;
  selectedAnswer: string | null;
  isLocked?: boolean;
  revealCorrectAnswer?: string | null;
  onSelect: (value: string) => void;
  language?: string; // [2026-11-27]: idioma del examen → voz y reconocimiento
}

export function QuestionCard({
  question,
  selectedAnswer,
  isLocked,
  revealCorrectAnswer,
  onSelect,
  language = "en",
}: QuestionCardProps) {
  const isTrueFalse = question.type === "true_false";
  const isText = TEXT_TYPES.has(question.type);
  const options = isTrueFalse ? ["True", "False"] : question.options ?? [];
  const audio = question.audioText?.trim() ?? "";
  const [plays, setPlays] = useState(0); // `useState` (React): reproducciones usadas
  const [listening, setListening] = useState(false); // ¿micrófono abierto?
  const rec = useRef<Recognizer | null>(null); // `useRef` (React): reconocedor activo

  // Pregunta nueva → contador a cero y micrófono cerrado | `useEffect` (React)
  useEffect(() => {
    setPlays(0);
    return () => rec.current?.stop();
  }, [question.id]);

  const play = () => {
    if (plays >= MAX_PLAYS && LISTEN_TYPES.has(question.type)) return;
    if (speak(audio, language, question.type === "dictation" ? 0.8 : 0.9)) setPlays((n) => n + 1);
  };

  // [record]: Speaking → el navegador transcribe lo dicho y lo pone en el campo (el alumno lo ve antes de enviar)
  const g = typeof window === "undefined" ? {} : (window as unknown as Record<string, unknown>);
  const Ctor = (g["SpeechRecognition"] ?? g["webkitSpeechRecognition"]) as (new () => Recognizer) | undefined;
  const record = () => {
    if (listening) return rec.current?.stop();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = language;
    r.interimResults = true;
    r.onresult = (e) => onSelect(Array.from(e.results, (x) => x[0]?.transcript ?? "").join(" ").trim());
    r.onend = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  };

  const label =
    question.type === "fill_blank" ? "Escribe la palabra que falta"
    : question.type === "dictation" ? "Escribe lo que escuchaste"
    : question.type === "speaking" ? "Lo que dijiste (puedes corregirlo)"
    : "Escribe la respuesta";

  return (
    <article className="surface p-6 sm:p-8">
      <h2 className="title-section mb-6">
        {stripMarkup(question.text)}
      </h2>

      {/* [Audio]: Listening/dictado se escuchan (máx. 2) · Speaking muestra la frase y permite oír el modelo */}
      {audio && (LISTEN_TYPES.has(question.type) || question.type === "speaking") && (
        <div className="mb-4 space-y-2 rounded-xl bg-muted/50 p-4">
          {question.type === "speaking" && <p className="text-lg font-semibold" lang={language}>{audio}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-outline" onClick={play} disabled={isLocked || (LISTEN_TYPES.has(question.type) && plays >= MAX_PLAYS)}>
              <Volume2 aria-hidden className="size-4" /> {question.type === "speaking" ? "Escuchar el modelo" : "Escuchar"}
            </button>
            {LISTEN_TYPES.has(question.type) && <span aria-live="polite" className="type-meta text-muted-foreground">Reproducciones: {plays} de {MAX_PLAYS}</span>}
            {question.type === "speaking" && Ctor && (
              <button type="button" className="btn btn-primary" onClick={record} disabled={isLocked} aria-pressed={listening}>
                {listening ? <Square aria-hidden className="size-4" /> : <Mic aria-hidden className="size-4" />} {listening ? "Detener" : "Decir la frase"}
              </button>
            )}
          </div>
        </div>
      )}

      {isText ? (
        <label className="grid gap-1.5 text-sm font-semibold">
          {label}
          <input
            type="text"
            placeholder="Escribe la respuesta..."
            disabled={isLocked}
            value={selectedAnswer ?? ""}
            onChange={(e) => onSelect(e.target.value)}
            lang={question.type === "open_answer" ? undefined : language}
            className="control w-full font-normal"
          />
        </label>
      ) : (
        <div className="space-y-2.5">
          {options.map((opt, i) => {
            const reveal =
              revealCorrectAnswer && opt === revealCorrectAnswer
                ? "correct"
                : revealCorrectAnswer && selectedAnswer === opt
                  ? "incorrect"
                  : null;
            return (
              <AnswerOption
                key={`${question.id}-${i}`}
                label={opt}
                index={i}
                selected={selectedAnswer === opt}
                disabled={isLocked}
                reveal={reveal as "correct" | "incorrect" | null}
                onSelect={onSelect}
              />
            );
          })}
        </div>
      )}
    </article>
  );
}
