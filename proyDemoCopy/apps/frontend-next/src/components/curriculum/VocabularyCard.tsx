import type { ReactNode } from "react"; // `ReactNode` (React): tipo del pie opcional (estado + acciones de Gestión)
import { ResourcePreview } from "@/components/curriculum/ResourcePreview";
import { levelTint } from "@/lib/level-tint"; // Tinte del nivel MCER (--lvl) de la cabecera
import { KIND_META, type CurriculumItem } from "@/types/curriculum";
// [VocabularyCard · 2026-11-28 · pedido del usuario «Gestión › Vocabulario › Ver detalle con el MISMO diseño de tarjetas que Recursos › Vocabulario»]:
//   tarjeta extraída de /resources/tema → la usan el estudiante (sin pie) y Gestión (pie con estado y acciones en iconos) | datos de la BD
// [Patrón]: Presentational Component (RSC) + Slot (`footer`) | [Principio]: DRY + SRP | [Paradigma]: Declarativo
// [A11y]: <li> dentro de la <ul> del padre · `lang` en el cuerpo → el lector de pantalla pronuncia la palabra en su idioma
export function VocabularyCard({ item, hideAnswers = false, footer }: { item: CurriculumItem; hideAnswers?: boolean; footer?: ReactNode }) {
  const meta = KIND_META[item.kind];
  return (
    // Cabecera con el TINTE suave del nivel (`levelTint` + color-mix, como tint-card), esquinas 2xl y elevación al pasar el ratón
    <li className="surface flex flex-col overflow-hidden rounded-2xl transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none" style={levelTint(item.level)}>
      <header className="flex items-center justify-between gap-2 bg-[color-mix(in_oklab,var(--lvl,#6D28D9)_10%,var(--card))] px-4 py-2.5">
        <span className="badge bg-card text-tone-brand shadow-sm">
          <span aria-hidden>{meta.icon}</span> {meta.label}
        </span>
        <span className="tint-card-level">{item.level}</span>
      </header>
      <div className="flex-1 p-4" lang={item.language}>
        <ResourcePreview kind={item.kind} content={item.content} language={item.language} level={item.level} hideAnswers={hideAnswers} />
      </div>
      {footer && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5">{footer}</div>}
    </li>
  );
}

// [Rejilla]: mismas columnas que Recursos (auto-fill de 240 px) | `style` porque el mínimo es un valor fijo de diseño
export const VOCAB_GRID = { className: "grid gap-4", style: { gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" } } as const;
