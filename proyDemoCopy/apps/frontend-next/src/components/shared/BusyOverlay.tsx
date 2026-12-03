"use client";
import { useEffect, useReducer, useState } from "react";
import { LoadingSpinner } from "./LoadingSpinner";
// [BusyOverlay · 2026-11-16]: capa con el MISMO indicador de carga (LoadingSpinner, «Cargando… puede tardar unos minutos») mientras se crea, edita o elimina algo
// Detecta Server Actions (cabecera `Next-Action`) y escrituras al BFF (/api/*, método ≠ GET) envolviendo `window.fetch` una vez | [Patrón]: Decorator (fetch) + Observer
// Fuera (no bloquean la pantalla): lector, traducción, IA, juego, progreso… — mismo criterio que el notifyInterceptor de Angular | [Principio]: OCP (formularios nuevos sin código extra)
// ponytail: parche global de fetch; si algún día molesta, pasar a un contexto explícito con useTransition

const NOT_CRUD = /\/(speech|auth|events|ai|lookup|translate|attempts|rounds|turn|turns|draft|review|ask|chat|writing-corrections|nonce|verify|checkout-session|end|finish|practice|progress|reindex|ipa|enrich|align|export|tx|orders|payments|flashcards|study-plan|fluency|conversations|sessions|extract-text|import-url|complete|topics-done)(\/|$|\?)/;

let inFlight = 0;
const listeners = new Set<(n: number) => void>();
// [progress · 2026-11-30 · pedido del usuario «que tenga Cargando… y Generando 1 de 10…»]: textos de avance de quien usa `useBusy(active, label)`
//   → la capa muestra el ÚLTIMO bajo «Cargando…» | `Map` (ES2015) con clave por llamada (Symbol) → varios formularios no se pisan
const progress = new Map<symbol, string>();
const emit = () => listeners.forEach((l) => l(inFlight));

function isWrite(input: RequestInfo | URL, init?: RequestInit): boolean {
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  if (headers.has("Next-Action")) return true; // Server Action (alta/edición/borrado desde un <form action>)
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const url = new URL(input instanceof Request ? input.url : String(input), location.href);
  return method !== "GET" && method !== "HEAD" && url.origin === location.origin && url.pathname.startsWith("/api/") && !NOT_CRUD.test(url.pathname);
}

function patchFetch() {
  const w = window as typeof window & { __aulaBusyPatched?: boolean };
  if (w.__aulaBusyPatched) return; // Una sola vez (HMR / varios montajes)
  w.__aulaBusyPatched = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    if (!isWrite(input, init)) return original(input, init);
    inFlight++;
    emit();
    try {
      return await original(input, init);
    } finally {
      inFlight = Math.max(0, inFlight - 1); // `finally`: baja también si falla → nunca queda colgado
      emit();
    }
  };
}

// [useBusy · 2026-11-27 · pedido del usuario «no sale el spinner en medio de la sección al crear, editar y publicar»]: aviso EXPLÍCITO de que una acción corre
//   (p. ej. `pending` de useTransition en RowActions o `submitting` del formulario) → la MISMA capa aunque la detección por fetch no la vea | [Patrón]: Observer
//   `useEffect` (React): suma 1 mientras `active` sea true y lo resta al terminar o desmontar (cleanup)
// [2026-11-30]: `label` opcional → «Generando 1 de 10…», «Generando preguntas 1 de 8…» bajo «Cargando…» (se actualiza sin reabrir la capa)
export function useBusy(active: boolean, label?: string) {
  const [key] = useState(() => Symbol("busy")); // Clave estable por componente | `useState` con inicializador perezoso (React)
  useEffect(() => {
    if (!active) return;
    inFlight++;
    emit();
    return () => {
      inFlight = Math.max(0, inFlight - 1);
      progress.delete(key);
      emit();
    };
  }, [active, key]);
  useEffect(() => {
    if (!active) return;
    if (label) progress.set(key, label);
    else progress.delete(key);
    emit();
  }, [active, label, key]);
}

// [mainLeft · 2026-11-30 · «el spinner en el centro del contenedor de la sección»]: la capa empieza donde empieza <main id="main-content">
//   → el círculo queda centrado en la sección, no detrás de la barra lateral | `getBoundingClientRect` (DOM)
function mainLeft(): number {
  return document.getElementById("main-content")?.getBoundingClientRect().left ?? 0;
}

export function BusyOverlay() {
  // [2026-11-30]: `useReducer` como contador de versión → re-pinta también cuando solo cambia el texto de avance (mismo nº de tareas)
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    patchFetch();
    const l = () => bump();
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  const count = inFlight;
  if (!count) return null;
  const note = [...progress.values()].at(-1); // Último aviso de avance (si lo hay)
  return (
    // [A11y]: LoadingSpinner ya lleva role="status" + aria-live · la capa bloquea clics → sin envíos dobles
    <div className="fixed inset-y-0 right-0 z-[60] grid place-items-center bg-background/60 backdrop-blur-[1px]" style={{ left: mainLeft() }}>
      {/* [2026-11-16]: sin caja blanca → solo el spinner y el texto sobre la capa difuminada · [2026-11-30]: + línea de avance */}
      <div className="flex flex-col items-center">
        <LoadingSpinner className="min-h-0 pt-8 pb-2" />
        {note && <p className="pb-8 text-sm font-semibold text-primary" aria-live="polite">{note}</p>}
      </div>
    </div>
  );
}
