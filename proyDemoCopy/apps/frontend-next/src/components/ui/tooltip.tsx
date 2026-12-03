"use client"; // [Next.js]: Client Component → Radix maneja hover/foco en el navegador
import type { ReactNode } from "react";
import { Tooltip as T } from "radix-ui"; // [Radix UI · paquete unificado]: Tooltip accesible (role="tooltip", aria-describedby, Esc cierra) — ya instalado, sin dependencias nuevas
// [Tip · 2026-11-18]: texto flotante al pasar el ratón O al enfocar con Tab sobre un botón de solo icono («Ver», «Editar», «Eliminar»…) | [Patrón]: Decorator (envuelve al hijo sin cambiarlo) + Portal
// [Por qué Radix y no `title`]: `title` tarda ~1 s, no aparece con el teclado ni en pantallas táctiles y se corta dentro de tablas con overflow; el Portal lo pinta sobre todo
// [Principio]: DRY (un solo tooltip para Gestión) + SRP | [Paradigma]: Declarativo | [A11y]: el nombre accesible sigue en el aria-label del botón; el tooltip es la ayuda visual (WCAG 1.4.13: no tapa el puntero y se cierra con Esc)

export function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    // `Provider` por tooltip: `delayDuration` corto (150 ms) → aparece casi al instante sin parpadear al cruzar varios iconos
    <T.Provider delayDuration={150}>
      <T.Root>
        {/* `asChild` (Radix): el disparador es el <span> → funciona aunque el botón esté `disabled` (un botón deshabilitado no emite eventos de ratón; `pointer-events-none` deja pasar el hover al span) */}
        <T.Trigger asChild>
          <span className="inline-flex [&>:disabled]:pointer-events-none">{children}</span>
        </T.Trigger>
        <T.Portal>
          <T.Content sideOffset={6} className="z-[60] rounded-md bg-foreground px-2 py-1 text-xs font-semibold text-background shadow-md data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in">
            {label}
            <T.Arrow className="fill-foreground" />
          </T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  );
}
