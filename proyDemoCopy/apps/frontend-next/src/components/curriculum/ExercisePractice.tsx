"use client"; // [Next.js]: Client Component → guarda la respuesta del estudiante (useState) y la corrige en el navegador
import { useId, useState, type FormEvent } from "react";
import type { ExerciseContent } from "@/types/curriculum";
// [ExercisePractice · 2026-11-18]: el ejercicio se RESUELVE, no se muestra resuelto (Recursos → tema, fonemas y lecciones del curso)
//   opción múltiple → radios (una correcta) o casillas (varias) · verdadero/falso → radios · completar → campo de texto · respuesta abierta → área de texto
//   «Comprobar» marca ✓/✗ con texto y muestra la solución y la explicación; «Reintentar» limpia | Gestión sigue viendo la clave en ResourcePreview
// [Patrón]: Controlled Form + State (respuesta → corregido) | [Principio]: SRP (solo la práctica; el pintado de la ficha sigue en ResourcePreview) | [Paradigma]: Declarativo
// [A11y]: <fieldset>/<legend> agrupan las opciones (WCAG 1.3.1) · etiquetas visibles · resultado en role="status" (se anuncia) · correcto/incorrecto en texto, no solo color (1.4.1)

// [norm]: compara sin mayúsculas, espacios sobrantes ni puntuación final («Am.» = «am»)
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!?¡¿]+$/u, "");
const TF = [
  { value: "true", label: "Verdadero" },
  { value: "false", label: "Falso" },
] as const;

export function ExercisePractice({ content, language }: { content: ExerciseContent; language?: string }) {
  const id = useId(); // `useId` (React 18+): nombres únicos para los radios cuando hay varios ejercicios en la página
  const [picked, setPicked] = useState<string[]>([]); // Opciones elegidas (radios/casillas)
  const [text, setText] = useState(""); // Respuesta escrita
  const [checked, setChecked] = useState(false); // ¿Ya pulsó «Comprobar»?

  const key = content.answerKey;
  const multi = content.type === "multiple_choice" && key.length > 1; // Varias correctas → casillas
  const options = content.type === "true_false" ? TF : (content.options ?? []).map((o) => ({ value: o, label: o }));
  const open = content.type === "open_answer"; // Sin corrección automática: se compara con la respuesta modelo
  const correct = open
    ? null
    : options.length
      ? picked.length === key.length && picked.every((p) => key.includes(p)) // Mismo conjunto de opciones
      : key.some((k) => norm(k) === norm(text)); // Completar: vale cualquiera de las respuestas aceptadas
  const solution = key.map((a) => (a === "true" ? "Verdadero" : a === "false" ? "Falso" : a)).join(" · ");

  const toggle = (v: string) => setPicked((cur) => (multi ? (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]) : [v]));
  const submit = (e: FormEvent) => {
    e.preventDefault(); // Sin recarga: se corrige en el navegador
    setChecked(true);
  };
  const reset = () => {
    setPicked([]);
    setText("");
    setChecked(false);
  };
  const empty = options.length ? picked.length === 0 : !text.trim();

  return (
    <form onSubmit={submit} className="mt-2 space-y-2">
      {options.length > 0 ? (
        <fieldset disabled={checked} className="space-y-1">
          <legend className="sr-only">{multi ? "Elige todas las respuestas correctas" : "Elige una respuesta"}</legend>
          {options.map((o, i) => (
            <label key={`${i}-${o.value}`} className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted has-checked:border-primary has-checked:bg-tone-brand-soft" lang={content.type === "true_false" ? "es" : language}>
              <input type={multi ? "checkbox" : "radio"} name={`ex-${id}`} value={o.value} checked={picked.includes(o.value)} onChange={() => toggle(o.value)} className="accent-primary" />
              {o.label}
            </label>
          ))}
        </fieldset>
      ) : open ? (
        <label className="block text-sm font-semibold">
          Tu respuesta
          <textarea value={text} onChange={(e) => setText(e.target.value)} disabled={checked} rows={3} lang={language} className="control mt-1 block w-full" />
        </label>
      ) : (
        <label className="block text-sm font-semibold">
          Tu respuesta
          <input type="text" value={text} onChange={(e) => setText(e.target.value)} disabled={checked} lang={language} autoComplete="off" spellCheck={false} className="control mt-1 block w-full" />
        </label>
      )}

      {checked ? (
        <div role="status" className={`space-y-1 rounded-lg border p-2 text-sm ${correct === false ? "border-tone-danger-line bg-tone-danger-soft" : "border-tone-brand-line bg-tone-brand-soft"}`}>
          {correct !== null && <p className={`font-semibold ${correct ? "text-tone-brand" : "text-tone-danger"}`}>{correct ? "✓ ¡Correcto!" : "✗ Incorrecto"}</p>}
          <p>
            <span className="font-semibold">{open ? "Respuesta modelo: " : "Solución: "}</span>
            <span lang={language}>{solution}</span>
          </p>
          {content.explanationEs && <p className="text-muted-foreground">{content.explanationEs}</p>}
          <button type="button" onClick={reset} className="btn btn-outline btn-sm">
            Reintentar
          </button>
        </div>
      ) : (
        <button type="submit" disabled={empty} className="btn btn-primary btn-sm">
          Comprobar
        </button>
      )}
    </form>
  );
}
