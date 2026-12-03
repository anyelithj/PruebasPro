import Link from "next/link";
import { BookMarked } from "lucide-react";
import { listCurriculum } from "@/lib/curriculum-api";
import { SpeakButton } from "@/components/curriculum/SpeakButton"; // [Reutilizar]: mismo botón de audio que Recursos
import { Panel } from "./Panel";
import { withArticle, type VocabularyContent } from "@/types/curriculum";
// [WordOfDay · 2026-11-22]: «Palabra del día» del dashboard del estudiante (diseño 29) — una ficha de VOCABULARIO APROBADA de la BD, distinta cada día
// [Cómo]: 1.ª consulta (limit 1) da el total → la del día = página (díasDesdeEpoch % total) | sin aleatoriedad → misma palabra todo el día para todos
// [Patrón]: Container (RSC async) + Fail-soft (si NestJS falla, el panel no se pinta) | [Principio]: SRP + DRY | [Paradigma]: Declarativo + Funcional

export const dayIndex = (d = new Date()) => Math.floor(d.getTime() / 86_400_000); // Días desde 1970 (UTC) | Función pura

export async function WordOfDay() {
  try {
    const filters = { kind: "vocabulary" as const, status: "approved" as const };
    const { total } = await listCurriculum({ ...filters, limit: 1 });
    if (!total) return null;
    const { data } = await listCurriculum({ ...filters, limit: 1, page: (dayIndex() % total) + 1 });
    const item = data[0];
    if (!item) return null;
    const c = item.content as unknown as VocabularyContent; // `as unknown as` (TS): el contenido es JSON por tipo (kind = vocabulary)
    const example = c.examples?.[0];
    return (
      <Panel>
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <BookMarked aria-hidden className="size-4 text-tone-brand" /> Palabra del día
          </p>
          <span className="badge bg-tone-brand-soft text-tone-brand">
            {item.language.toUpperCase()} · {item.level}
          </span>
        </div>
        <p className="text-2xl font-bold" lang={item.language}>
          {c.emoji && <span aria-hidden className="mr-1">{c.emoji}</span>}
          {withArticle(item.language, c.lemma, c.article) /* [Fix 2026-11-25]: sin artículo repetido («die die Katze») */}
          {c.partOfSpeech && <span className="ml-2 text-sm font-medium italic text-muted-foreground">{c.partOfSpeech}</span>}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {c.ipa?.value && <span className="font-mono text-sm text-tone-brand">{c.ipa.value}</span>}
          <SpeakButton text={c.lemma} lang={c.ipa?.variant ?? item.language} label={`Escuchar «${c.lemma}»`} />
        </div>
        <p className="mt-2 text-sm">{c.translationEs}</p>
        {example && (
          <blockquote className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-sm italic" lang={item.language}>
            «{example.text}»<span className="mt-0.5 block not-italic text-xs text-muted-foreground">{example.translationEs}</span>
          </blockquote>
        )}
        <Link href={`/resources?kind=vocabulary&language=${item.language}`} className="btn btn-outline btn-sm mt-4 w-full">
          Más vocabulario
        </Link>
      </Panel>
    );
  } catch {
    return null;
  }
}
