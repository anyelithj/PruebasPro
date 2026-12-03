"use client"; // [Next.js]: Client Component → evento `onClick` y estado «copiado»
import { useState } from "react";
import { Check, Copy } from "lucide-react";
// [CopyButton · 2026-11-23 · diseño 12 «Acciones» del corpus]: copia la oración al portapapeles y confirma con icono + texto oculto para lectores
// [Patrón]: Presentational con estado local | [Principio]: SRP | [Paradigma]: Declarativo
// `navigator.clipboard.writeText` (Web API, contexto seguro): sin permiso o en http → el error se ignora (el botón no rompe la ficha)

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = () =>
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setDone(true);
        setTimeout(() => setDone(false), 1500); // `setTimeout` (Web API): vuelve al icono normal
      })
      .catch(() => undefined);
  return (
    <button type="button" onClick={copy} aria-label={label} title={label} className="btn btn-ghost btn-sm size-8 p-0">
      {done ? <Check aria-hidden className="size-4 text-tone-info" /> : <Copy aria-hidden className="size-4" />}
      <span role="status" className="sr-only">{done ? "Copiado" : ""}</span>
    </button>
  );
}
