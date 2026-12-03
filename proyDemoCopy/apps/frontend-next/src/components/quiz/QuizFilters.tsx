import { FilterPanel } from "@/components/admin/FilterPanel"; // [2026-11-11]: panel común («Limpiar» que sí limpia)
import { LanguageChips } from "@/components/shared/LanguageChips";
import { CATEGORIES } from "@/lib/categories";
// [QuizFilters · 2026-10-31]: panel de filtros de Gestión → Exámenes, igual que Cursos, Recursos y Actividades (buscar · nivel · habilidad · estado + pestañas de idioma) | antes solo lo tenía el docente; el ADMIN no veía ninguno
// [Patrón]: Presentational (Server Component sin estado) + URL State | [Principio]: DRY + SRP | [Paradigma]: Declarativo | [A11y]: <section>/<form> con nombre y etiquetas visibles | formulario GET nativo: URL compartible, funciona sin JS

export interface QuizFilterParams {
  search?: string;
  difficulty?: string;
  category?: string;
  status?: string;
  language?: string;
  tab?: string; // Admin: pestaña «examenes» de /admin/users
  kind?: string; // [2026-11-26 · pedido del usuario «falta el filtro Tipo»]: practice | final | level
}

// [EXAM_KINDS · 2026-11-26]: «Tipo» de examen = MISMOS textos que las tarjetas de /quiz | [Patrón]: Lookup Table | [Principio]: SSOT
export const EXAM_KINDS = [{ value: "practice", label: "Práctica" }, { value: "final", label: "Final de curso" }, { value: "level", label: "Examen Nivel" }] as const;
// [examKindParam]: valor del filtro validado → el backend recibe solo practice/final/level o «all» | Función pura
export const examKindParam = (k?: string): "practice" | "final" | "level" | "all" => (EXAM_KINDS.some((x) => x.value === k) ? (k as "practice" | "final" | "level") : "all");

const DIFFICULTIES = [{ value: "easy", label: "Fácil" }, { value: "medium", label: "Media" }, { value: "hard", label: "Difícil" }]; // Valores del enum Difficulty de NestJS | [Patrón]: Lookup Table
const STATUSES = [{ value: "published", label: "Publicado" }, { value: "draft", label: "Borrador" }];

export function QuizFilters({ sp, pathname, activeLanguage }: { sp: QuizFilterParams; pathname: string; activeLanguage?: string }) {
  // [hrefFor]: conserva los filtros y vuelve a la página 1 | `Object.fromEntries` (ES2019): sin claves vacías → URL limpia
  const query = (patch: Partial<QuizFilterParams>) =>
    Object.fromEntries(Object.entries({ search: sp.search, kind: sp.kind, difficulty: sp.difficulty, category: sp.category, status: sp.status, tab: sp.tab, ...patch }).filter(([, v]) => v)) as Record<string, string>;
  return (
    <FilterPanel
      label="Filtros de exámenes"
      clearHref={{ pathname, query: sp.tab ? { tab: sp.tab } : {} }}
      hidden={{ tab: sp.tab, language: activeLanguage }}
      search={{ value: sp.search, placeholder: "Tema o palabra clave…" }}
      // «Nivel» = dificultad (el examen no guarda nivel MCER) · «Habilidad» = categoría
      selects={[
        { name: "kind", label: "Tipo", value: sp.kind, all: "Todos", options: EXAM_KINDS }, // [2026-11-26]: Práctica · Final de curso · Examen Nivel
        { name: "difficulty", label: "Nivel", value: sp.difficulty, all: "Todos", options: DIFFICULTIES },
        { name: "category", label: "Habilidad", value: sp.category, all: "Todas", options: CATEGORIES.map((c) => ({ value: c.value, label: c.label })) },
        { name: "status", label: "Estado", value: sp.status, all: "Todos", options: STATUSES },
      ]}
      chips={<LanguageChips fill active={activeLanguage} hrefFor={(language) => ({ pathname, query: query({ language }) })} allLabel="Todos" label="Idioma" />}
    />
  );
}
