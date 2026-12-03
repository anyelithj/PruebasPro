import { DownloadMenu } from "@/components/curriculum/DownloadMenu"; // [2026-11-28]: icono «Descargar» como en la cabecera del tema
import { Sparkles, TriangleAlert } from "lucide-react"; // [2026-10-23]: iconos SVG uniformes (antes emojis)
import { ResourceBackLink } from "@/components/curriculum/ResourceBackLink"; // [2026-10-24]: «Volver a vocabulario / pronunciación…» según el tipo
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurriculumItem } from "@/lib/curriculum-api";
import { getCurrentUserPayload } from "@/lib/auth";
import { Role } from "@/lib/constants";
import { ApiError } from "@/lib/errors";
import { languageLabel } from "@/lib/languages";
import { RowActions } from "@/components/admin/RowActions"; // [2026-11-25]: Editar · Publicar · Eliminar en la cabecera
import { deleteResourceAction, setResourcePublishedAction } from "../actions";
import { ProvenanceBadge, StatusBadge } from "@/components/curriculum/CurriculumBadges";
import { ReviewStatusActions } from "@/components/curriculum/ReviewStatusActions";
import { ResourcePreview } from "@/components/curriculum/ResourcePreview";
import { PronunciationItemsTable } from "@/components/curriculum/PronunciationItemsTable"; // [2026-11-27]: pronunciación = MISMA tabla «Cuándo se usa» de la ficha del fonema
import { GenerationTrace } from "@/components/curriculum/GenerationTrace";
import { DetailHeader } from "@/components/shared/DetailHeader"; // [2026-11-24]: misma cabecera que el tema de Gestión
import { KindIcon } from "@/components/shared/KindIcon";
import { TopicTitle } from "@/components/language/TopicTitle"; // Tema en el idioma estudiado + IPA + audio
import { CONTRADICTION_FLAG, KIND_META, PROVENANCE_LABEL, SKILL_LABEL } from "@/types/curriculum";
// [Página /admin/curriculum/:id]: BORRADOR/detalle de un recurso — vista previa, estado de publicación, trazabilidad e historial (la edición vive en /editar desde 2026-11-25) | [Patrón]: Container (RSC) + Composite | [Principio]: SRP | [Tecnología]: Next.js Server Component

export const metadata: Metadata = {
  title: "Recurso",
  robots: { index: false, follow: false }, // Privada: no indexar | [SEO]
};

export const dynamic = "force-dynamic"; // Depende de la sesión → render por petición

// `as const` (TS): literales inmutables para el historial
const CHANGE_LABEL = { created: "Creado", updated: "Editado", status_changed: "Cambio de estado" } as const;

export default async function CurriculumItemPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  // [Guardia UUID]: rutas que no son un id (p. ej. `avatar-svg.component.css.map` que pide el navegador por los source maps de Angular) → 404 sin llamar a la API | `RegExp.test` (JS)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  let view;
  try {
    view = await getCurriculumItem(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound(); // `notFound()` (Next.js): renderiza la página 404
    throw err; // Otros errores → error boundary de la ruta
  }
  const { item, revisions = [], generation = null } = view; // Default en desestructuración (ES2015)
  // [¿Editado por una persona?]: el contenido guardado difiere del que propuso la IA | `JSON.stringify` (JS): comparación estructural simple (ambos normalizados por el mismo esquema)
  const humanEdited = generation ? JSON.stringify(generation.content) !== JSON.stringify(item.content) : undefined;
  const user = await getCurrentUserPayload(); // Rol: solo ADMIN aprueba y elimina
  const isAdmin = user?.role === Role.ADMIN;
  const meta = KIND_META[item.kind];
  const ipaVariant = (item.content.ipa as { variant?: string } | undefined)?.variant; // `?.` (ES2020): solo tipos con IPA

  const isGrammar = item.kind === "grammar_rule"; // [2026-11-25]: la regla gramatical muestra solo la ficha (sin paneles de flujo)
  return (
    // [Semántica]: <div> (el layout del portal ya aporta el <main>)
    <div className="w-full space-y-5 py-4">
      <ResourceBackLink kind={item.kind} href={`/admin/curriculum?kind=${item.kind}`} memo="content" />
      {/* [Cabecera común de Gestión · 2026-11-24 · pedido del usuario]: DetailHeader (surface) → badges ARRIBA · título · tema en el idioma (gris) + IPA (azul) · clave y versión */}
      <DetailHeader
        icon={<KindIcon kind={item.kind} className="size-8" />}
        title={item.topic}
        alignTop
        meta={
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="badge bg-tone-brand-soft text-tone-brand">{meta.label}</span>
            <span className="badge bg-muted text-foreground">{languageLabel(item.language)}</span>
            <span className="badge bg-muted text-foreground">{item.level}</span>
            <span className="badge bg-muted text-foreground">{SKILL_LABEL[item.skill]}</span>
            <StatusBadge status={item.reviewStatus} />
            <ProvenanceBadge provenance={item.provenance} />
          </span>
        }
        // [Acciones de la cabecera · 2026-11-25 · «el encabezado no tiene los iconos de editar, publicar y eliminar»]: RowActions (iconos + Tip)
        //   Editar → página /editar · Publicar recorre el flujo hasta «aprobado» (solo ADMIN aprueba) · Eliminar con confirmación y vuelta al listado
        actions={
          // [2026-11-28 · pedido del usuario «el borrador y Ver detalle deben tener los mismos iconos que el tema»]: Descargar · Editar · Publicar · Eliminar (diseño uniforme)
          <>
          <DownloadMenu iconOnly filters={{ topic: item.topic, language: item.language, level: item.level, kind: item.kind }} />
          <RowActions
            title={item.topic}
            editHref={`/admin/curriculum/${item.id}/editar`}
            publish={{ isPublished: item.reviewStatus === "approved", toggle: setResourcePublishedAction.bind(null, item.id, item.reviewStatus !== "approved") }}
            onDelete={isAdmin ? deleteResourceAction.bind(null, item.id) : undefined}
            deleteTitle={`Eliminar «${item.topic}»`}
            afterDeleteHref={`/admin/curriculum?kind=${item.kind}`}
          />
          </>
        }
      >
        <TopicTitle topic={item.topic} language={item.language} className="mt-1" large />
        <p className="mt-1 font-mono text-[11px] text-muted-foreground">{item.key} · v{item.version}</p>
      </DetailHeader>

      {/* [Vista previa + estado]: lo primero que se ve es CÓMO queda el recurso y en qué punto del flujo está */}
      {/* [2026-11-19]: la ficha de regla gramatical (diseño docs/12) ocupa todo el ancho; el estado de publicación va debajo */}
      <div className={`grid gap-4 ${isGrammar ? "" : "lg:grid-cols-2"}`}>
        <section className="surface p-5" aria-labelledby="preview-title">
          <h2 id="preview-title" className="title-overline mb-3 text-muted-foreground">
            Así lo verá el estudiante
          </h2>
          {/* [Aviso de mezcla de idiomas]: datos creados antes de la regla de coherencia (p. ej. "Francés" con IPA en-GB) → se señalan para corregirlos */}
          {ipaVariant && !ipaVariant.toLowerCase().startsWith(item.language) && (
            <p role="alert" className="mb-3 rounded-lg border border-tone-danger-line bg-tone-danger-soft px-3 py-2 type-meta text-tone-danger">
              <TriangleAlert aria-hidden className="inline size-4 align-[-0.125em]" /> Este recurso es de {languageLabel(item.language)} pero su pronunciación es «{ipaVariant}». Corrige el contenido abajo o usa «<Sparkles aria-hidden className="inline size-4 align-[-0.125em]" /> Generar con IA».
            </p>
          )}
          {/* [2026-11-27 · pedido del usuario «elimine el diseño antiguo»]: Pronunciación → su fila de la tabla del detalle del tema */}
          {item.kind === "pronunciation" ? <PronunciationItemsTable items={[item]} /> : <ResourcePreview kind={item.kind} content={item.content} language={item.language} level={item.level} />}
        </section>

        {/* [2026-11-25 · pedido del usuario «en el borrador de las reglas gramaticales esto no debe ir»]: sin «Estado de publicación», «Trazabilidad» ni «Historial»
            en la regla gramatical → solo la ficha; publicar/despublicar sigue en el icono de la cabecera (RowActions) */}
        {!isGrammar && (
        <section className="surface space-y-3 p-5" aria-labelledby="review-title">
          <h2 id="review-title" className="title-overline text-muted-foreground">
            Estado de publicación
          </h2>
          {/* [Comentario del revisor]: visible y destacado cuando existe (antes era "Nota: …" suelta) */}
          {/* [Etapa 4]: otra fuente dice algo incompatible → el revisor lo ve antes de aprobar | `role="alert"`: se anuncia al cargar */}
          {item.flags?.includes(CONTRADICTION_FLAG) && (
            <p role="alert" className="rounded-lg border border-tone-danger-line bg-tone-danger-soft px-3 py-2 text-tone-danger">
              <b>Contradicción entre fuentes:</b> otra fuente registra un valor incompatible para este elemento. Contrástalo antes de publicarlo.
            </p>
          )}
          {item.reviewNote && (
            <p className="rounded-lg border border-tone-warning-line bg-tone-warning-soft px-3 py-2 text-tone-warning">
              <b>Comentario del revisor:</b> {item.reviewNote}
            </p>
          )}
          <ReviewStatusActions id={item.id} status={item.reviewStatus} version={item.version} canApprove={isAdmin} />
        </section>
        )}
      </div>

      {/* [2026-11-25 · «me tiene que direccionar al borrador para validar y publicar»]: el formulario ya no va aquí → icono «Editar» de la cabecera (/editar)
          Esta página es el BORRADOR: vista del estudiante + estado de publicación + trazabilidad + historial */}

      {!isGrammar && (<>
      {/* [Trazabilidad]: procedencia + traza de la IA (modelo, tokens, latencia, memoria, banderas) — nada se presenta como verificado sin revisión */}
      <section className="surface space-y-3 p-5" aria-labelledby="trace-title">
        <h2 id="trace-title" className="title-overline text-muted-foreground">
          Trazabilidad
        </h2>
        <p className="type-meta">
          Procedencia: <b>{PROVENANCE_LABEL[item.provenance]}</b> · Fuente: <b>{item.source ?? "Contenido propio"}</b> · Versión {item.version} · Creado {new Date(item.createdAt).toLocaleDateString("es")}
        </p>
        {generation ? (
          <GenerationTrace trace={generation} humanEdited={humanEdited} />
        ) : (
          <p className="type-meta text-muted-foreground">
            {item.provenance === "generated" ? "Generado por IA antes de que existiera el registro de trazas (sin métricas disponibles)." : "Contenido sin intervención de IA (LLM_REQUIRED = false)."}
          </p>
        )}
      </section>

      <details className="surface p-5">
        <summary className="cursor-pointer text-base font-bold">Historial de cambios ({revisions.length})</summary>
        {revisions.length === 0 ? (
          <p className="mt-3 text-muted-foreground">Sin historial disponible.</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {revisions.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-x-3 border-b border-border pb-2 last:border-0">
                <span className="font-semibold">v{r.version}</span>
                <span>{CHANGE_LABEL[r.changeType]}</span>
                <time dateTime={r.createdAt} className="text-muted-foreground">
                  {new Date(r.createdAt).toLocaleString("es")}
                </time>
                {r.note && <span className="text-muted-foreground">— {r.note}</span>}
              </li>
            ))}
          </ol>
        )}
      </details>
      </>)}
    </div>
  );
}
