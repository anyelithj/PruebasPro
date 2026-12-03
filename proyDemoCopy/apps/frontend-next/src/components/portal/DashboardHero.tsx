import type { ReactNode } from "react";
// [DashboardHero · 2026-11-22]: banner de bienvenida de los dashboards (diseños 29 estudiante · 45 docente · 02 administrador)
// Izquierda: etiqueta, saludo (<h1> único de la página), texto y acciones · derecha: tarjeta «paso recomendado» opcional
// [Patrón]: Presentational Component (slots con ReactNode) | [Principio]: DRY (un banner para los tres roles) + OCP (cada rol inyecta su contenido) | [Paradigma]: Declarativo
// [A11y]: <section aria-labelledby> con el <h1>; texto blanco sobre `bg-gradient-brand` (contraste AA) | [Responsive]: columnas en escritorio, apiladas en móvil

export function DashboardHero({
  eyebrow,
  title,
  children,
  actions,
  aside,
}: {
  eyebrow?: ReactNode; // Línea pequeña superior (p. ej. «Campus docente · Semana 47»)
  title: ReactNode; // Saludo → <h1>
  children?: ReactNode; // Párrafo con el resumen (datos de la BD)
  actions?: ReactNode; // Botones principales
  aside?: ReactNode; // Tarjeta «paso recomendado» a la derecha
}) {
  return (
    <section aria-labelledby="dashboard-hero-title" className="my-4 overflow-hidden rounded-2xl bg-gradient-brand p-6 text-white shadow-lg sm:p-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 max-w-2xl space-y-3">
          {eyebrow && <p className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white/15 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider">{eyebrow}</p>}
          <h1 id="dashboard-hero-title" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {title}
          </h1>
          {children && <div className="text-sm leading-relaxed text-white/90 sm:text-base">{children}</div>}
          {actions && <div className="flex flex-wrap gap-2.5 pt-1">{actions}</div>}
        </div>
        {aside && <div className="w-full shrink-0 rounded-xl bg-white/15 p-4 backdrop-blur lg:w-80">{aside}</div>}
      </div>
    </section>
  );
}

// [heroBtn]: estilos de los botones sobre el degradado (blanco sólido = primario · borde blanco = secundario) | [Principio]: DRY
export const heroBtn = {
  primary: "inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-primary shadow-sm transition hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
  ghost: "inline-flex items-center gap-2 rounded-lg border border-white/40 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
} as const;
