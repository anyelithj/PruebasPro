import { Pagination, paginate } from "@/components/shared/Pagination"; // [2026-10-23 · 4.º pase]: máx. 10 filas por página
import { RememberReturn } from "@/components/shared/RememberReturn"; // [2026-10-23 · 4.º pase]: el «Volver» de los formularios regresa a esta pestaña/filtros
import { FilterPanel } from "@/components/admin/FilterPanel"; // [2026-11-11]: MISMO panel en todas las tablas (y «Limpiar» que sí limpia)
import { Library } from "lucide-react"; // [2026-10-23]: icono SVG del estado vacío (antes emoji)
import { KindIcon } from "@/components/shared/KindIcon"; // [2026-10-23]: iconos SVG uniformes por tipo de recurso
import type { Metadata } from "next";
import Link from "next/link";
import { TopicTitle } from "@/components/language/TopicTitle";
import { listTopicGroups } from "@/lib/curriculum-api";
import { IPA_CHART_EN, phonemeTopic, type Phoneme } from "@/config/ipa-chart"; // [2026-11-25]: los 44 fonemas del inglés = MISMOS registros que las tarjetas de Recursos › Pronunciación
import { getCurrentUserPayload } from "@/lib/auth";
import { isLanguage, languageLabel } from "@/lib/languages";
import { LanguageChips } from "@/components/shared/LanguageChips"; // [2026-10-27]: clasificación por idioma igual que el catálogo de Cursos
import { ManagementHeader } from "@/components/portal/ManagementHeader";
import { ResourceStatsCards } from "@/components/admin/ManagementStats"; // [2026-11-20]: fila de KPIs de la sección
import { toPortalRole } from "@/components/portal/portal-role";
import { RowActions } from "@/components/admin/RowActions"; // [CRUD por fila]: mismo componente que la tabla de cursos | [Principio]: DRY
import { CEFR_LEVELS, Role } from "@/lib/constants";
import { deleteTopicAction, publishPhonemeAction, setTopicPublishedAction } from "./actions";
import { listActivities, type ActivityRow } from "@/lib/activities-api";
import { withReturnTo } from "@/lib/activity-kinds"; // «Volver» del editor regresa a Gestión → Recursos // [2026-11-22]: fichas de gramática (grammar_topics) en la misma tabla
import { deleteActivityAction, setActivityPublishedAction } from "../activities/actions"; // [DRY]: mismas acciones que Gestión → Actividades
import { ContradictionScanButton } from "@/components/curriculum/ContradictionScanButton"; // [Etapa 4]: comparar fuentes del idioma filtrado
import { groupQuery, KIND_META, KINDS, RESOURCE_KINDS, SKILL_LABEL, STATUS_LABEL, type CurriculumItemKind, type CurriculumSkill, type ReviewStatus, type TopicGroup } from "@/types/curriculum";
// [Página /admin/curriculum]: pestaña "Recursos" de Gestión — TABLA AGRUPADA POR TEMA (una fila = tema + idioma + nivel + tipo, p. ej. "Las frutas · Vocabulario · 10"); publicar el tema publica todos sus elementos | [Patrón]: Container (RSC) + URL State (filtros en query) | [Principio]: SRP + consistencia de UI | [Paradigma]: Declarativo
// [Tecnología]: Next.js Server Component — datos pedidos en el servidor; los filtros son un <form method="get"> nativo → funcionan sin JavaScript
// [UX]: el TIPO se elige con chips (qué es: palabra, regla…); los selects con etiqueta visible filtran a quién va dirigido → ya no hay dos listas iguales "Todos los tipos / Todas las competencias"

export const metadata: Metadata = {
  title: "Gestión · Recursos",
  description: "Recursos de aprendizaje: vocabulario, reglas gramaticales, ejemplos, pronunciación, errores frecuentes, ejercicios y rúbricas.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic"; // Datos por usuario/rol: sin caché estática

// `interface` (TS): query params admitidos (todos opcionales, llegan como string)
interface SearchParams {
  language?: string;
  level?: string;
  skill?: string;
  kind?: string;
  status?: string;
  search?: string;
  page?: string; // [Paginación]: página de la tabla
  size?: string; // [2026-11-22]: filas por página («Mostrar [10 ▾]»)
}


// [GroupStatus]: estado del grupo según cuántos elementos están publicados | [Paradigma]: Funcional (derivado, sin estado)
function GroupStatus({ g }: { g: TopicGroup }) {
  const [label, cls] =
    g.approved === g.count ? ["Publicado", "bg-tone-brand-soft text-tone-brand"] : g.approved === 0 ? ["Borrador", "bg-muted text-muted-foreground"] : [`Parcial ${g.approved}/${g.count}`, "bg-tone-warning-soft text-tone-warning"];
  return <span className={`badge ${cls}`}>{label}</span>;
}

// [href]: construye la URL conservando los filtros actuales y aplicando cambios | `Object.entries/fromEntries` (ES2019) | [Paradigma]: Funcional (pura)
function href(sp: SearchParams, patch: Partial<Record<keyof SearchParams, string | undefined>>) {
  const merged = { ...sp, page: undefined, ...patch }; // Cambiar un filtro vuelve a la página 1
  const query = Object.fromEntries(Object.entries(merged).filter(([, v]) => v)) as Record<string, string>; // Sin claves vacías → URL limpia
  return { pathname: "/admin/curriculum", query };
}

export default async function CurriculumListPage(props: { searchParams: Promise<SearchParams> }) {
  // `Promise.all` (ES2015): params y rol en paralelo | el rol solo decide qué pestañas se ven (la autorización real la hace el backend)
  const [sp, user] = await Promise.all([props.searchParams, getCurrentUserPayload()]);
  const role = toPortalRole(user?.role ?? null);
  const isAdmin = user?.role === Role.ADMIN; // Solo ADMIN elimina (el backend lo exige)
  const activeKind = KINDS.includes(sp.kind as CurriculumItemKind) ? (sp.kind as CurriculumItemKind) : undefined;
  const activeLanguage = isLanguage(sp.language) ? sp.language : undefined; // [2026-10-27]: idioma validado contra el SSOT

  let groups: TopicGroup[] = [];
  let loadError: string | null = null;
  try {
    // [perKind]: una fila por tema y tipo | `status` filtra los elementos antes de agrupar
    groups = await listTopicGroups({ ...sp, page: undefined, language: activeLanguage, kind: activeKind, perKind: true }); // `page` es de la tabla (Pagination), no del backend
  } catch (err) {
    loadError = err instanceof Error ? err.message : "error desconocido";
  }
  // [Fichas de gramática · 2026-11-22]: Recursos (estudiante) ya las listaba con «Regla gramatical», pero aquí no salían y tampoco en Actividades → quedaban sin gestión
  // [Por qué difieren las listas]: aquí van TODOS los estados (borradores incluidos); en /resources solo lo publicado | `.catch(() => [])`: fail-soft si Grammar cae
  const withSheets = (!activeKind || activeKind === "grammar_rule") && (!sp.skill || sp.skill === "grammar");
  const q = sp.search?.trim().toLowerCase();
  const sheets: ActivityRow[] = withSheets
    ? (await listActivities("grammar", "mine").catch(() => [] as ActivityRow[])).filter(
        (r) =>
          (!activeLanguage || r.language === activeLanguage) &&
          (!sp.level || (r.level ?? "").includes(sp.level)) &&
          (!sp.status || (sp.status === "approved") === (r.status === "published")) && // «Publicado» ↔ approved; cualquier otro estado ↔ borrador
          (!q || `${r.title} ${r.description}`.toLowerCase().includes(q)),
      )
    : [];
  const totalItems = groups.reduce((n, g) => n + g.count, 0) + sheets.length; // `reduce` (ES5)
  // [Fonemas · 2026-11-25 · pedido del usuario «los registros de las cards de Recursos › Pronunciación deben ser los mismos de la tabla»]:
  //   con «Pronunciación» (inglés o todos) se listan los 44 sonidos del alfabeto que ve el estudiante; los que ya tienen fichas en la BD salen como su tema
  //   y los que no, como fila «Sin fichas» (Ver · Editar abren su tema para añadirlas) | `Set` (ES2015): temas con fichas | filtros de búsqueda aplicados igual
  const withPhonemes = activeKind === "pronunciation" && (!activeLanguage || activeLanguage === "en") && !sp.level && !sp.status && (!sp.skill || sp.skill === "pronunciation");
  const withFiches = new Set(groups.filter((g) => g.language === "en").map((g) => g.topic));
  const phonemes: Phoneme[] = withPhonemes
    ? IPA_CHART_EN.flatMap((t) => t.phonemes).filter((ph) => !withFiches.has(phonemeTopic(ph)) && (!q || `${phonemeTopic(ph)} ${ph.spellings}`.toLowerCase().includes(q)))
    : [];
  // [Filas unificadas]: unión discriminada (TS) → una sola tabla y una sola paginación para temas, fichas de gramática y fonemas sin fichas
  const pg = paginate<{ g: TopicGroup } | { s: ActivityRow } | { ph: Phoneme }>([...groups.map((g) => ({ g })), ...phonemes.map((ph) => ({ ph })), ...sheets.map((s) => ({ s }))], sp.page, sp.size); // [Tabla]: solo 10 filas por página

  return (
    // [Semántica]: <div> (el layout del portal ya aporta el <main>)
    <div className="w-full space-y-5 py-4">
      <RememberReturn memo="content" />
      <ManagementHeader role={role} active="content" />

      {/* [Barra de la pestaña · 2026-10-19]: MISMO patrón que Usuarios, Exámenes y Cursos → resumen a la izquierda y UN botón primario a la derecha
          (se quitó «Exámenes oficiales»: los exámenes ya se gestionan en su pestaña; «Comparar fuentes» pasó a la barra de filtros, donde se elige el idioma) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-2xl text-muted-foreground">
          Material de estudio propio (vocabulario, reglas, ejemplos, ejercicios…). La plataforma lo usa antes de recurrir a la IA.{" "}
          <b className="text-foreground">
            {groups.length + sheets.length + phonemes.length} tema{groups.length + sheets.length + phonemes.length === 1 ? "" : "s"} · {totalItems} elemento{totalItems === 1 ? "" : "s"}
          </b>
          .
        </p>
        <Link href="/admin/curriculum/new" className="btn btn-primary">
          + Crear recurso
        </Link>
      </div>

      {/* [Resumen · 2026-11-20]: 4 tarjetas KPI (diseño docs/03, como Exámenes) encima de los filtros · datos de la BD */}
      <ResourceStatsCards />

      {/* [Filtros]: GET nativo → URL compartible | cada select con etiqueta visible */}
      {/* [Panel de filtros · 2026-10-27]: MISMO panel que el catálogo de Cursos → fila de filtros y, debajo, las pestañas de idioma */}
      {/* [Pills · 2026-11-23]: como estaban antes, pero en su PROPIO contenedor `surface` (fuera de los filtros); el `<nav>` ya es el landmark · Tipos de recurso | [Patrón]: Composition | [Principio]: SRP (navegar ≠ filtrar) */}
      <div className="surface p-3">
        <nav aria-label="Tipo de recurso" className="flex flex-wrap gap-1.5 [&>*]:flex-1 [&>*]:justify-center"> {/* [2026-11-25]: pills al 100 % del ancho */}
          <Link href={href(sp, { kind: undefined })} aria-current={!activeKind ? "page" : undefined} className="chip">
            <KindIcon /> Todos
          </Link>
          {RESOURCE_KINDS.map((k) => ( // [2026-10-23 · 4.º pase]: sin «Traducción» (ahora es el Traductor del menú)
            <Link key={k} href={href(sp, { kind: k })} aria-current={activeKind === k ? "page" : undefined} className="chip">
              <KindIcon kind={k} /> {KIND_META[k].label}
            </Link>
          ))}
        </nav>
      </div>
      <FilterPanel
        label="Filtros de recursos"
        clearHref={href({}, { kind: activeKind })}
        hidden={{ kind: activeKind, language: activeLanguage }}
        search={{ value: sp.search, placeholder: "Tema o palabra clave…" }}
        selects={[
          { name: "level", label: "Nivel", value: sp.level, all: "Todos", options: CEFR_LEVELS.map((l) => ({ value: l, label: l })) },
          { name: "skill", label: "Habilidad", value: sp.skill, all: "Todas", options: (Object.keys(SKILL_LABEL) as CurriculumSkill[]).map((s) => ({ value: s, label: SKILL_LABEL[s] })) },
          { name: "status", label: "Estado", value: sp.status, all: "Todos", options: (Object.keys(STATUS_LABEL) as ReviewStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] })) },
        ]}
        chips={<LanguageChips fill active={activeLanguage} hrefFor={(language) => href(sp, { language })} allLabel="Todos" label="Idioma" />}
      />
      {/* [Comparar fuentes]: depende del idioma filtrado → vive junto a los filtros */}
      <ContradictionScanButton language={sp.language} />

      {loadError && (
        <p role="alert" className="rounded-lg border border-tone-danger-line bg-tone-danger-soft p-4 text-tone-danger">
          No se pudieron cargar los recursos: {loadError}
        </p>
      )}

      {groups.length === 0 && sheets.length === 0 && phonemes.length === 0 && !loadError ? (
        // [Estado vacío]: explica qué hacer (no solo "sin datos")
        <div role="status" className="surface p-10 text-center">
          <Library aria-hidden className="mx-auto size-10 text-tone-brand" />
          <p className="mt-2 text-muted-foreground">No hay recursos con estos filtros.</p>
          <Link href="/admin/curriculum/new" className="btn btn-primary mt-4">
            + Crear el primero
          </Link>
        </div>
      ) : (
        // [Tabla por tema]: overflow-x-auto → responsive | <th scope="col"> → accesible
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3">Tema</th>
                <th scope="col" className="px-4 py-3">Tipo</th>
                <th scope="col" className="px-4 py-3">Idioma · nivel</th>
                <th scope="col" className="px-4 py-3">Elementos</th>
                <th scope="col" className="px-4 py-3">Estado</th>
                <th scope="col" className="px-4 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pg.rows.map((row) => {
                if ("ph" in row) {
                  // [Fila de fonema sin fichas · 2026-11-25]: el sonido existe en Recursos (alfabeto) pero aún no tiene fichas del docente → Ver/Editar abren su tema
                  const topic = phonemeTopic(row.ph);
                  const tq = new URLSearchParams({ topic, language: "en", kind: "pronunciation" }).toString();
                  return (
                    <tr key={`ph-${row.ph.symbol}`} className="border-t border-border hover:bg-muted/40">
                      <td className="px-4 py-2">
                        <Link href={`/admin/curriculum/tema?${tq}`} className="flex items-center gap-2 font-semibold text-primary hover:underline">
                          <KindIcon kind="pronunciation" className="size-5 shrink-0" />
                          <span lang="en-fonipa">{topic}</span>
                        </Link>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap"><span className="inline-flex items-center gap-1.5"><KindIcon kind="pronunciation" /> {KIND_META.pronunciation.label}</span></td>
                      <td className="px-4 py-2 whitespace-nowrap">{languageLabel("en")} · <b>—</b></td>
                      <td className="px-4 py-2"><b className="eeg-mono">0</b></td>
                      <td className="px-4 py-2"><span className="badge bg-muted text-muted-foreground">Sin fichas</span></td>
                      <td className="px-4 py-2">
                        {/* [2026-11-25]: Editar → alta de su primera ficha (tema ya elegido) · Publicar deshabilitado con el motivo hasta que tenga fichas
                            (no hay nada que publicar ni eliminar en la BD todavía; al crearla, la fila pasa a ser un tema con todas sus acciones) */}
                        <RowActions
                          title={topic}
                          viewHref={`/admin/curriculum/tema?${tq}`}
                          editHref={`/admin/curriculum/new?${tq}`}
                          // [2026-11-26 · pedido del usuario]: «Publicar» ya no está bloqueado → crea la ficha mínima del fonema y la publica (luego: Despublicar · Eliminar)
                          publish={{ isPublished: false, toggle: publishPhonemeAction.bind(null, row.ph.symbol) }}
                          deleteTitle={`Eliminar ${topic}`}
                        />
                      </td>
                    </tr>
                  );
                }
                if ("s" in row) {
                  // [Fila de ficha de gramática]: Ver/Editar en /gramatica (Angular) · Publicar/Eliminar con las acciones de Actividades
                  const r = row.s;
                  return (
                    <tr key={`sheet-${r.id}`} className="border-t border-border hover:bg-muted/40">
                      <td className="px-4 py-2">
                        <a href={r.viewHref} className="flex items-center gap-2 font-semibold text-primary hover:underline">
                          <KindIcon kind="grammar_rule" className="size-5 shrink-0" />
                          <span>{r.title}</span>
                        </a>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5"><KindIcon kind="grammar_rule" /> Ficha de gramática</span>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        {r.language ? languageLabel(r.language) : "—"} · <b>{r.level ?? "—"}</b>
                      </td>
                      <td className="px-4 py-2"><b className="eeg-mono">1</b></td>
                      <td className="px-4 py-2">
                        <span className={`badge ${r.status === "published" ? "bg-tone-brand-soft text-tone-brand" : "bg-muted text-muted-foreground"}`}>{r.status === "published" ? "Publicado" : "Borrador"}</span>
                      </td>
                      <td className="px-4 py-2">
                        <RowActions
                          hard
                          title={r.title}
                          viewHref={r.viewHref} // /gramatica/:id (Angular)
                          editHref={r.editHref ? withReturnTo(r.editHref, "/admin/curriculum?kind=grammar_rule") : undefined}
                          publish={{ isPublished: r.status === "published", toggle: setActivityPublishedAction.bind(null, "grammar", r.id, r.status !== "published") }}
                          onDelete={deleteActivityAction.bind(null, "grammar", r.id)}
                          deleteTitle={`Eliminar «${r.title}» · La ficha se archiva.`}
                        />
                      </td>
                    </tr>
                  );
                }
                const g = row.g;
                const kind = g.kinds[0];
                const ref = { topic: g.topic, language: g.language, level: g.level, kind };
                const q = groupQuery(ref);
                const published = g.approved === g.count;
                return (
                  <tr key={q} className="border-t border-border hover:bg-muted/40">
                    <td className="px-4 py-2">
                      <Link href={`/admin/curriculum/tema?${q}`} className="flex items-center gap-2 font-semibold text-primary hover:underline">
                        <KindIcon kind={kind} className="size-5 shrink-0" />
                        <span>
                          {g.topic}
                          {/* [2026-11-13]: título en el idioma estudiado bajo el original (temas a mano o con IA) */}
                          <TopicTitle compact topic={g.topic} language={g.language} />
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5"><KindIcon kind={kind} /> {KIND_META[kind]?.label ?? kind}</span>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      {languageLabel(g.language)} · <b>{g.level}</b>
                    </td>
                    <td className="px-4 py-2">
                      <b className="eeg-mono">{g.count}</b>
                    </td>
                    <td className="px-4 py-2">
                      <GroupStatus g={g} />
                    </td>
                    <td className="px-4 py-2">
                      {/* [Acciones del tema]: ver elementos · editar/añadir más · publicar todos · eliminar todos | `.bind` (JS): Server Action con el grupo aplicado */}
                      <RowActions
                        title={`${g.topic} (${g.count})`}
                        viewHref={`/admin/curriculum/tema?${q}`}
                        editHref={`/admin/curriculum/tema/editar?${q}`}
                        publish={{ isPublished: published, toggle: setTopicPublishedAction.bind(null, ref, !published) }} // [2026-11-26 · pedido del usuario]: Publicar/Despublicar siempre visible (antes oculto al docente con todo en borrador); el backend autoriza
                        onDelete={isAdmin ? deleteTopicAction.bind(null, ref) : undefined}
                        deleteTitle={`Eliminar el tema y sus ${g.count} elementos`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} pathname="/admin/curriculum" query={{ ...sp }} />
    </div>
  );
}
