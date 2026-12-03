import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
// [StatCard]: tarjeta KPI del portal | [Patrón]: Atomic Design (molecule) + Design System (`surface`) | [Principio]: SRP + DRY
// [2026-11-20 · Compacta]: menos alto (p-4, cifra 2xl, pie de una línea) → la fila de KPIs no empuja la tabla fuera de la vista

// [StatTone · 2026-11-22]: tono del icono (tokens `--tone-*` de globals.css) → cada tema lo recalcula, sin colores fijos | `type` union (TypeScript)
export type StatTone = "brand" | "info" | "success" | "warning" | "danger";
// `Record<K, V>` (TypeScript): mapa exhaustivo tono → clases de Tailwind (si se añade un tono, el compilador exige su clase) | [Patrón]: Lookup Table
const TONE: Record<StatTone, string> = {
  brand: "bg-tone-brand-soft text-tone-brand",
  info: "bg-tone-info-soft text-tone-info",
  success: "bg-tone-success-soft text-tone-success",
  warning: "bg-tone-warning-soft text-tone-warning",
  danger: "bg-tone-danger-soft text-tone-danger",
};

// [Diseño 16.1 · 2026-11-22]: KPI plano sin degradados (etiqueta en mayúsculas, cifra grande, icono en cuadro tintado a la derecha, pie en texto) → igual en Gestión y dashboards
export function StatCard({
  label,
  value,
  delta,
  deltaDir = "up",
  icon: Icon,
  valueSuffix,
  footer,
  tone = "brand",
}: {
  label: string;
  value: React.ReactNode;
  delta?: string;
  deltaDir?: "up" | "down";
  icon: LucideIcon;
  valueSuffix?: React.ReactNode;
  footer?: React.ReactNode; // [2026-11-19]: línea inferior con el desglose | `ReactNode` (React)
  tone?: StatTone;
}) {
  return (
    <div className="surface flex flex-col justify-between gap-3 p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
          {/* `tabular-nums` (font-variant-numeric): cifras de ancho fijo → no «bailan» al actualizarse */}
          <div className="mt-0.5 text-[1.75rem] font-bold leading-tight tabular-nums tracking-tight">
            {value}
            {valueSuffix && <span className="ml-1.5 text-sm font-semibold text-muted-foreground">{valueSuffix}</span>}
          </div>
        </div>
        {/* `aria-hidden` (ARIA): icono decorativo, la etiqueta ya describe el dato */}
        <div className={cn("grid size-10 shrink-0 place-items-center rounded-xl", TONE[tone])} aria-hidden="true">
          <Icon className="size-5" strokeWidth={2} />
        </div>
      </div>
      {delta && (
        <div className={cn("text-xs font-semibold", deltaDir === "up" ? "text-tone-success" : "text-tone-danger")}>
          {deltaDir === "up" ? "↑" : "↓"} {delta}
        </div>
      )}
      {footer && <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground">{footer}</div>}
    </div>
  );
}

// [StatGrid · 2026-11-20]: fila de tarjetas KPI de Gestión (Usuarios, Exámenes, Cursos, Recursos, Actividades, Certificados) | `grid auto-fill` (Tailwind): 4 columnas en escritorio, bajan solas en móvil
// [A11y]: <section> con nombre accesible | [Patrón]: Layout Component | [Principio]: DRY (antes la misma clase repetida en cada fila)
export function StatGrid({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4">
      {children}
    </section>
  );
}

// [Meter · 2026-11-20]: barra de progreso del pie de una tarjeta (porcentaje) | `role="progressbar"` (ARIA): el lector anuncia el valor; la barra es apoyo visual
export function Meter({ label, value }: { label: string; value: number }) {
  return (
    <span role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-muted">
      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </span>
  );
}
