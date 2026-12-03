import { KindIcon } from "@/components/shared/KindIcon"; // [2026-10-23]: iconos SVG uniformes por tipo de recurso
import { ResourceBackLink } from "@/components/curriculum/ResourceBackLink"; // [2026-10-24]: «Volver a vocabulario / pronunciación…» según el tipo
import type { Metadata } from "next";
import { DownloadMenu } from "@/components/curriculum/DownloadMenu"; // [2026-10-23]: descargar el tema
import Link from "next/link";
import { listCurriculum } from "@/lib/curriculum-api";
import { getCurrentUserPayload } from "@/lib/auth";
import { Role } from "@/lib/constants";
import { languageLabel } from "@/lib/languages";
import { StatusBadge } from "@/components/curriculum/CurriculumBadges";
import { ResourcePreview } from "@/components/curriculum/ResourcePreview";
import { PhraseCarousel } from "@/components/curriculum/PhraseCarousel"; // [2026-11-23 · Gestión → Frases]: MISMO carrusel con audio que ve el estudiante | [Principio]: DRY
import { PhraseList } from "@/components/curriculum/PhraseList"; // [2026-11-23]: listado de frases con audio (normal/lento), IPA y traducción
import { RowActions } from "@/components/admin/RowActions";
import { DetailCard, DetailGrid, DetailHeader } from "@/components/shared/DetailHeader"; // [2026-10-28]: cabecera y tarjetas extraídas → el detalle de Exámenes y Actividades usa el MISMO diseño
import { deleteResourceAction, deleteTopicAction, setResourcePublishedAction, setTopicPublishedAction } from "../actions";
import { groupQuery, KIND_META, KINDS, type CurriculumItem, type CurriculumItemKind, type ExampleContent, type PronunciationContent, type VocabularyContent } from "@/types/curriculum";
import { TopicTitle } from "@/components/language/TopicTitle"; // [2026-10-19]: tema en el idioma estudiado con IPA, audio y traducción
import { VOCAB_GRID, VocabularyCard } from "@/components/curriculum/VocabularyCard"; // [2026-11-28]: MISMAS tarjetas que Recursos › Vocabulario
import { findSheet, phonemeOfRecord, PhonemeSheet } from "@/components/curriculum/PhonemeSheet"; // [2026-11-14]: tema de pronunciación = MISMA ficha que /resources/fonema
import { findPhoneme } from "@/config/ipa-chart";
import { PronunciationItemsTable } from "@/components/curriculum/PronunciationItemsTable"; // [2026-11-24]: fichas del tema como «Cuándo se usa» en tabla numerada (misma que el estudiante)
import { isLanguage } from "@/lib/languages";
import type { Language } from "@/types/quiz";
// [Página /admin/curriculum/tema]: un TEMA de Gestión (tema + idioma + nivel + tipo) con todos sus elementos desplegados; acciones del tema completo y de cada elemento
// [Patrón]: Container (RSC) + Composite Command (acciones del grupo) | [Principio]: SRP + DRY (RowActions y ResourcePreview reutilizados) | [Paradigma]: Declarativo

export const metadata: Metadata = { title: "Gestión · Tema", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic"; // Datos por usuario/rol

interface SearchParams {
  topic?: string;
  language?: string;
  level?: string;
  kind?: string;
}

// [headline]: texto principal de un elemento para la lista | `find` + type guard (TS)
const headline = (c: Record<string, unknown>) => [c.lemma, c.text, c.title, c.source, c.incorrect, c.prompt].find((v): v is string => typeof v === "string") ?? "—";

export default async function AdminTopicPage(props: { searchParams: Promise<SearchParams> }) {
  const [sp, user] = await Promise.all([props.searchParams, getCurrentUserPayload()]);
  const isAdmin = user?.role === Role.ADMIN;
  const kind = KINDS.includes(sp.kind as CurriculumItemKind) ? (sp.kind as CurriculumItemKind) : undefined;
  const ref = { topic: sp.topic ?? "", language: sp.language ?? "", level: sp.level ?? "", kind: kind ?? "vocabulary" };

  let items: CurriculumItem[] = [];
  let loadError: string | null = null;
  try {
    items = sp.topic ? (await listCurriculum({ topic: sp.topic, language: sp.language, level: sp.level, kind, limit: 100 })).data : [];
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }
  const approved = items.filter((i) => i.reviewStatus === "approved").length;
  const allPublished = items.length > 0 && approved === items.length;
  const q = groupQuery(ref);

  // [Acciones del tema]: un solo "Editar" (abre el tema completo y permite añadir elementos), publicar todos, eliminar todos y descargar
  const topicActions = (
    <>
      {/* [Descargar · 2026-10-23]: todo el tema en PDF, Word, Excel o CSV */}
      {items.length > 0 && <DownloadMenu iconOnly filters={{ topic: sp.topic, language: sp.language, level: sp.level, kind }} />}
      <RowActions
        title={`${sp.topic} (${items.length})`}
        editHref={`/admin/curriculum/tema/editar?${q}`}
        publish={items.length && (isAdmin || approved > 0) ? { isPublished: allPublished, toggle: setTopicPublishedAction.bind(null, ref, !allPublished) } : undefined}
        onDelete={isAdmin && items.length ? deleteTopicAction.bind(null, ref) : undefined}
        deleteTitle={`Eliminar el tema y sus ${items.length} elementos`}
      />
    </>
  );
  const errorBox = loadError && (
    <p role="alert" className="rounded-lg border border-tone-danger-line bg-tone-danger-soft p-4 text-tone-danger">
      No se pudieron cargar los elementos: {loadError}
    </p>
  );
  // [Elementos desplegados]: tarjeta por elemento con vista previa (audio incluido), estado y acciones individuales
  // [2026-11-16 · Fichas de pronunciación]: lista a todo el ancho y ficha compacta (antes columnas masonry con huecos y el título repetido)
  // [2026-11-20 · Regla gramatical]: la ficha completa (diseño docs/12_actividades_ficha_de_gramática) va a TODO el ancho, una debajo de otra (antes en columnas de 260 px → ilegible)
  const wide = kind === "grammar_rule";
  const renderItems = (compact: boolean) => (
    <DetailGrid masonry={!compact && !wide} minWidth={compact || wide ? 9999 : 260}>
      {items.map((it) => (
        <DetailCard
          key={it.id}
          lang={it.language}
          title={
            <Link href={`/admin/curriculum/${it.id}`} className="text-primary hover:underline">
              {headline(it.content)}
            </Link>
          }
          badge={<StatusBadge status={it.reviewStatus} />}
          footer={
            <RowActions
              icons // [2026-11-16]: en el cuerpo, ver · editar · publicar · eliminar como iconos (el texto queda en aria-label y title)
              title={headline(it.content)}
              viewHref={`/admin/curriculum/${it.id}`}
              editHref={`/admin/curriculum/${it.id}/editar`} /* [2026-11-25]: la edición tiene su página */
              publish={isAdmin || it.reviewStatus === "approved" ? { isPublished: it.reviewStatus === "approved", toggle: setResourcePublishedAction.bind(null, it.id, it.reviewStatus !== "approved") } : undefined}
              onDelete={isAdmin ? deleteResourceAction.bind(null, it.id) : undefined}
              deleteTitle="Eliminar elemento"
            />
          }
        >
          <ResourcePreview kind={it.kind} content={it.content} language={it.language} level={it.level} compact={compact} />
        </DetailCard>
      ))}
    </DetailGrid>
  );
  // [2026-11-27 · pedido del usuario]: Pronunciación (aunque el tema no sea un fonema del alfabeto) → tabla «Cuándo se usa» con estado y acciones, no tarjetas antiguas
  const itemGrid = kind === "pronunciation" ? (
    <PronunciationItemsTable
      items={items}
      actions={(it) => (
        <>
          <StatusBadge status={it.reviewStatus} />
          <RowActions
            icons
            title={headline(it.content)}
            viewHref={`/admin/curriculum/${it.id}`}
            editHref={`/admin/curriculum/${it.id}/editar`}
            publish={isAdmin || it.reviewStatus === "approved" ? { isPublished: it.reviewStatus === "approved", toggle: setResourcePublishedAction.bind(null, it.id, it.reviewStatus !== "approved") } : undefined}
            onDelete={isAdmin ? deleteResourceAction.bind(null, it.id) : undefined}
            deleteTitle="Eliminar elemento"
          />
        </>
      )}
    />
  ) : kind === "exercise" ? (
    // [2026-11-27 · pedido del usuario «ver detalle de ejercicios como en Recursos › Ejercicios»]: MISMA lista numerada a dos columnas de /resources/tema
    //   (`surface` + número + ResourcePreview); Gestión SÍ ve la clave (sin `hideAnswers`) y cada ejercicio lleva su estado y acciones en iconos
    //   [Patrón]: Presentational reutilizado | [Principio]: DRY (ResourcePreview, RowActions) | HTML semántico: <ol> numerada
    <ol className="grid gap-4 md:grid-cols-2">
      {items.map((it, i) => (
        <li key={it.id} className="surface flex gap-3 p-4" lang={it.language}>
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-tone-brand-soft text-sm font-bold text-tone-brand">{i + 1}</span>
          <div className="min-w-0 flex-1 space-y-3">
            <ResourcePreview kind={it.kind} content={it.content} language={it.language} level={it.level} />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <StatusBadge status={it.reviewStatus} />
              <RowActions
                icons
                title={headline(it.content)}
                viewHref={`/admin/curriculum/${it.id}`}
                editHref={`/admin/curriculum/${it.id}/editar`}
                publish={isAdmin || it.reviewStatus === "approved" ? { isPublished: it.reviewStatus === "approved", toggle: setResourcePublishedAction.bind(null, it.id, it.reviewStatus !== "approved") } : undefined}
                onDelete={isAdmin ? deleteResourceAction.bind(null, it.id) : undefined}
                deleteTitle="Eliminar elemento"
              />
            </div>
          </div>
        </li>
      ))}
    </ol>
  ) : kind === "vocabulary" ? (
    // [2026-11-28 · pedido del usuario «Ver detalle de Vocabulario con las MISMAS cards de Recursos › Vocabulario»]: VocabularyCard común + pie con estado y acciones
    <ul {...VOCAB_GRID}>
      {items.map((it) => (
        <VocabularyCard
          key={it.id}
          item={it}
          footer={
            <>
              <StatusBadge status={it.reviewStatus} />
              <RowActions
                icons
                title={headline(it.content)}
                viewHref={`/admin/curriculum/${it.id}`}
                editHref={`/admin/curriculum/${it.id}/editar`}
                publish={isAdmin || it.reviewStatus === "approved" ? { isPublished: it.reviewStatus === "approved", toggle: setResourcePublishedAction.bind(null, it.id, it.reviewStatus !== "approved") } : undefined}
                onDelete={isAdmin ? deleteResourceAction.bind(null, it.id) : undefined}
                deleteTitle="Eliminar elemento"
              />
            </>
          }
        />
      ))}
    </ul>
  ) : renderItems(false);
  // [phraseRows · 2026-11-23]: frases del tema → filas del carrusel y la lista | `as unknown as` (TS): contenido JSON del tipo «example»
  const phraseRows = kind === "example"
    ? items.map((it) => {
        const c = it.content as unknown as ExampleContent;
        return { id: it.id, text: c.text, translationEs: c.translationEs, romanization: c.romanization };
      })
    : [];

  // [wordRows · 2026-11-24 · Vocabulario]: palabras del tema → MISMO carrusel que Frases, con su emoji o imagen | datos de la BD
  const wordRows = kind === "vocabulary"
    ? items.map((it) => {
        const c = it.content as unknown as VocabularyContent;
        return { id: it.id, text: c.lemma, translationEs: c.translationEs, romanization: c.romanization, emoji: c.emoji, image: c.image };
      })
    : [];

  // [2026-11-14 · Pronunciación]: si el tema es un fonema («/ɒ/ · hot») se muestra IGUAL que /resources/fonema (antes: otra interfaz)
  // y las fichas del docente van en «Fichas del tema» con su estado y acciones | `&&` encadenado: cualquier dato faltante → diseño general
  const language = isLanguage(sp.language) ? (sp.language as Language) : null;
  // [2026-11-28]: sonido del alfabeto o, si no está, el de los registros del tema (BD) → misma ficha que ve el estudiante
  const soundContents = kind === "pronunciation" ? items.map((it) => it.content as unknown as PronunciationContent) : [];
  const symbol = kind === "pronunciation" && language && sp.topic ? (findPhoneme(language, sp.topic)?.symbol ?? (items[0] ? phonemeOfRecord(sp.topic, soundContents[0]!) : "")) : "";
  const chart = symbol && language ? findSheet(language, symbol, soundContents) : null;
  if (chart && language) {
    return (
      <div className="fade-in w-full space-y-5 py-4">
        <ResourceBackLink kind={kind} href="/admin/curriculum?kind=pronunciation" memo="content" />
        {errorBox}
        {/* [2026-11-23 · plantilla 32.3]: MISMA cabecera que /resources/fonema (símbolo, Unicode, chips, audio UK/US) con datos y acciones de Gestión en sus slots
            (antes DetailHeader → el tema de Gestión y el del estudiante no coincidían) | [Principio]: DRY | [Patrón]: Slot (`meta`, `actions`) */}
        <PhonemeSheet
          language={language}
          meta={<>{KIND_META.pronunciation.label} · {languageLabel(language)} · {sp.level} · <b>{items.length}</b> elementos · {approved} publicados</>}
          actions={topicActions}
          topic={chart.topic}
          phoneme={chart.phoneme}
          contents={soundContents} // [2026-11-28]: bloques de la ficha guardados en la BD
          mouthMedia={items.map((it) => (it.content as { mouthMedia?: string }).mouthMedia).find(Boolean)} // [2026-11-22]: imagen de la boca de las fichas del tema
          practice={items.flatMap((it) => ((it.content as unknown as PronunciationContent).examples ?? []).map((e) => ({ text: e.text, ipa: e.ipa, kind: "Ficha del docente", translationEs: e.translationEs })))}
          // [2026-11-24 · pedido del usuario]: «Cuándo se usa» en tabla numerada con estado y acciones en iconos por fila (antes tarjetas «Fichas del tema»)
          items={
            items.length > 0 ? (
              <PronunciationItemsTable
                items={items}
                actions={(it) => (
                  <>
                    <StatusBadge status={it.reviewStatus} />
                    <RowActions
                      icons
                      title={headline(it.content)}
                      viewHref={`/admin/curriculum/${it.id}`}
                      editHref={`/admin/curriculum/${it.id}/editar`} /* [2026-11-25]: la edición tiene su página */
                      publish={isAdmin || it.reviewStatus === "approved" ? { isPublished: it.reviewStatus === "approved", toggle: setResourcePublishedAction.bind(null, it.id, it.reviewStatus !== "approved") } : undefined}
                      onDelete={isAdmin ? deleteResourceAction.bind(null, it.id) : undefined}
                      deleteTitle="Eliminar elemento"
                    />
                  </>
                )}
              />
            ) : (
              <p className="text-muted-foreground">Aún no hay fichas en este tema. Usa «Editar» para añadirlas.</p>
            )
          }
        />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5 py-4">
      <ResourceBackLink kind={kind} href={kind ? `/admin/curriculum?kind=${kind}` : "/admin/curriculum"} memo="content" />

      {/* [Cabecera del tema · 2026-10-28]: DetailHeader (misma pieza que el detalle de Exámenes y Actividades) | TopicTitle va entre el título y los datos (children) */}
      <DetailHeader
        icon={<KindIcon kind={kind} className="size-8" />}
        title={sp.topic}
        alignTop
        meta={
          // [2026-11-24]: tipo · idioma · nivel · elementos · publicados en BADGES (antes texto separado por «·»)
          <span className="flex flex-wrap gap-1.5">
            <span className="badge bg-tone-brand-soft text-tone-brand">{kind ? KIND_META[kind].label : "—"}</span>
            <span className="badge bg-muted text-foreground">{sp.language ? languageLabel(sp.language) : "—"}</span>
            {sp.level && <span className="badge bg-muted text-foreground">{sp.level}</span>}
            <span className="badge bg-muted text-foreground">{items.length} elementos</span>
            <span className="badge bg-tone-success-soft text-tone-success">{approved} publicados</span>
          </span>
        }
        actions={topicActions}
      >
        {sp.topic && sp.language && <TopicTitle topic={sp.topic} language={sp.language} className="mt-1" large />}
      </DetailHeader>

      {errorBox}
      {/* [Frases · 2026-11-23 · estilo lección de conversación]: carrusel (una frase a la vez con audio, IPA y traducción) + listado alineado de todas las frases
          [Corrección 2026-11-23]: sin las tarjetas de abajo (repetían cada frase) → estado y acciones de cada frase van en su fila (`aside`) | Datos de la BD */}
      {phraseRows.length > 0 ? (
        <>
          <PhraseCarousel label={`Frases de ${sp.topic ?? "este tema"}`} language={items[0]!.language} phrases={phraseRows} />
          <PhraseList
            label="Listado de frases"
            language={items[0]!.language}
            phrases={phraseRows}
            aside={(p) => {
              const it = items.find((x) => x.id === p.id)!; // `!` (TS): `phraseRows` sale de `items` → siempre existe
              return (
                <>
                  <StatusBadge status={it.reviewStatus} />
                  <RowActions
                    icons
                    title={p.text}
                    viewHref={`/admin/curriculum/${it.id}`}
                    editHref={`/admin/curriculum/${it.id}/editar`} /* [2026-11-25]: la edición tiene su página */
                    publish={isAdmin || it.reviewStatus === "approved" ? { isPublished: it.reviewStatus === "approved", toggle: setResourcePublishedAction.bind(null, it.id, it.reviewStatus !== "approved") } : undefined}
                    onDelete={isAdmin ? deleteResourceAction.bind(null, it.id) : undefined}
                    deleteTitle="Eliminar elemento"
                  />
                </>
              );
            }}
          />
        </>
      ) : wordRows.length > 0 ? (
        // [Vocabulario · 2026-11-24]: carrusel (una palabra a la vez con su imagen/emoji, IPA, traducción y audio) + las tarjetas con estado y acciones
        <>
          <PhraseCarousel label={`Vocabulario de ${sp.topic ?? "este tema"}`} noun="Palabra" language={items[0]!.language} phrases={wordRows} />
          {itemGrid}
        </>
      ) : (
        itemGrid
      )}
    </div>
  );
}
