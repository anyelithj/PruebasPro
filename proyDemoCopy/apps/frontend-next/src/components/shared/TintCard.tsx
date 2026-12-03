import type { ReactNode } from "react";
import { levelTint } from "@/lib/level-tint";
import { languageLabel } from "@/lib/languages";
// [TintCard · 2026-11-22 · diseño 38]: tarjeta de catálogo ÚNICA de Next.js (Exámenes, Recursos, Dashboard…) — espejo de <aula-tint-card> de Angular
//   PORTADA teñida con el color del nivel MCER (icono/emoji grande al centro, chips encima: tipo a la izquierda, idioma a la derecha)
//   CUERPO blanco (nivel · idioma, título y lo que pasa quien la usa) · PIE con el botón primario a todo el ancho
// [Patrón]: Presentational Component + Composition (children / foot) | [Principio]: DRY (antes cada página repetía el marcado) + SRP | [Paradigma]: Declarativo
// [Tecnología]: React Server Component (sin estado ni efectos) · utilidades `tint-card*` de globals.css (las mismas que usa Angular)
// [A11y]: <article> con <h2>/<h3>; icono decorativo (aria-hidden); el nivel va en texto, nunca solo en el color

export interface TintCardProps {
  level?: string | null; // A1–C2 → color de la portada (`levelTint`) y chip del cuerpo
  icon: ReactNode; // Icono SVG o emoji de la portada
  image?: string | null; // [2026-11-23 · diseño 38]: imagen de portada (BD) → reemplaza al icono; mismo `tint-card-img` que <aula-tint-card> de Angular
  chips?: ReadonlyArray<ReactNode>; // Chips de la portada (tipo, estado…); los vacíos se omiten
  language?: string | null; // Código ISO → chip «EN» en la portada y «Inglés» en el cuerpo
  title: ReactNode;
  heading?: "h2" | "h3"; // Nivel de encabezado según la página (un solo <h1> por página)
  foot?: ReactNode; // Botón(es) del pie
  className?: string;
  children?: ReactNode; // Cuerpo: descripción, insignias, datos con icono
}

export function TintCard({ level, icon, image, chips = [], language, title, heading: H = "h3", foot, className = "", children }: TintCardProps) {
  return (
    <article className={`tint-card ${className}`} style={levelTint(level)}>
      <div className="tint-card-head">
        {/* `<img alt="">` (HTML): decorativa, el título ya nombra la tarjeta · `loading="lazy"`: no bloquea la rejilla | eslint: data URL/BFF → sin next/image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {image && <img src={image} alt="" loading="lazy" className="tint-card-img" />}
        <div className="tint-card-chips">
          <span className="flex flex-wrap gap-1">{chips.filter(Boolean).map((c, i) => <span key={i} className="tint-chip">{c}</span>)}</span>
          {language && <span className="tint-chip font-mono">{language.toUpperCase()}</span>}
        </div>
        {!image && <span aria-hidden className="tint-card-icon">{icon}</span>}
      </div>
      <div className="tint-card-body">
        {(level || language) && (
          <p className="flex flex-wrap items-center justify-between gap-2">
            {level && <span className="tint-card-level">{level}</span>}
            {language && <span className="type-meta text-muted-foreground">{languageLabel(language)}</span>}
          </p>
        )}
        <H className="title-card line-clamp-2">{title}</H>
        {children}
      </div>
      {foot && <div className="tint-card-foot">{foot}</div>}
    </article>
  );
}
