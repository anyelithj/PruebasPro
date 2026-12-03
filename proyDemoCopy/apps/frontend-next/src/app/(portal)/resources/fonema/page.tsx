import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/shared/BackLink"; // [Reutilización]: el «Volver» único que recuerda los filtros de /resources
import { PronunciationItemsTable } from "@/components/curriculum/PronunciationItemsTable"; // [2026-11-24]: fichas del docente como «Cuándo se usa» en tabla numerada
import { findInChart, findSheet, phonemeOfRecord, PhonemeSheet } from "@/components/curriculum/PhonemeSheet"; // [2026-11-14]: la ficha del fonema es un componente → Gestión usa la MISMA
import { phonemeTopic } from "@/config/ipa-chart";
import { listCurriculum } from "@/lib/curriculum-api";
import { isLanguage } from "@/lib/languages";
import { backLabel, type CurriculumItem, type PronunciationContent } from "@/types/curriculum";
import type { Language } from "@/types/quiz";
// [Página /resources/fonema · 2026-10-27]: DETALLE de un fonema al pulsar su tarjeta en Recursos › Pronunciación — explicación, posición de la boca, 10 palabras con IPA y traducción,
// frases, pares mínimos, errores típicos de hispanohablantes y las fichas publicadas por los docentes para ese fonema
// [Patrón]: Container (RSC) + Presentational (PhonemeSheet) + URL State (?language=en&p=ʃ) | [Principio]: SRP + DRY | [Paradigma]: Declarativo
// [Por qué query y no /fonema/[símbolo]]: los símbolos IPA («ʃ», «tʃ», «ɑ̃») llevan diacríticos combinantes → en la query viajan codificados igual que /resources/tema

export const metadata: Metadata = { title: "Sonido del alfabeto fonético", robots: { index: false, follow: false } }; // Privada del portal
export const dynamic = "force-dynamic"; // Depende de la sesión (fichas del docente) y de la query

interface SearchParams {
  language?: string;
  p?: string; // Símbolo IPA sin barras
}

export default async function PhonemePage(props: { searchParams: Promise<SearchParams> }) {
  const sp = await props.searchParams;
  const language: Language = isLanguage(sp.language) ? (sp.language as Language) : "en";
  const chart = sp.p ? findInChart(language, sp.p) : null;
  if (!sp.p) notFound(); // `notFound()` (Next.js): corta el render y muestra la 404 del portal

  // [Fichas del docente]: recursos de Pronunciación publicados de ESTE sonido — por su tema «/ʃ/ · she» o por su campo «phoneme» (BD) | fallo → sin bloque
  // [2026-11-28 · pedido del usuario «la ficha SIEMPRE con el diseño de /resources/fonema»]: un sonido que no está en el alfabeto también abre aquí con sus registros
  // ponytail: se leen hasta 100 registros del idioma y se filtran por sonido; con más, añadir el filtro `phoneme` al endpoint de NestJS
  let teacherItems: CurriculumItem[] = [];
  try {
    const all = (await listCurriculum({ language, kind: "pronunciation", status: "approved", limit: 100 })).data;
    teacherItems = all.filter((it) => (chart && it.topic === phonemeTopic(chart.phoneme)) || phonemeOfRecord(it.topic, it.content as unknown as PronunciationContent) === sp.p);
  } catch {
    teacherItems = [];
  }
  const contents = teacherItems.map((it) => it.content as unknown as PronunciationContent);
  const found = findSheet(language, sp.p, contents);
  if (!found) notFound();

  return (
    <div className="fade-in w-full space-y-5 py-4">
      <BackLink href={`/resources?${new URLSearchParams({ kind: "pronunciation", language })}`} memo="resources">
        {backLabel("pronunciation")}
      </BackLink>
      <PhonemeSheet
        language={language}
        topic={found.topic}
        phoneme={found.phoneme}
        // [2026-11-22]: imagen/video de la boca = la primera ficha del docente que la tenga (campo `mouthMedia`, BD)
        mouthMedia={teacherItems.map((it) => (it.content as { mouthMedia?: string }).mouthMedia).find(Boolean)}
        // [2026-11-24]: frases de las fichas del docente (BD) → ejercicios extra del laboratorio de grabación
        practice={teacherItems.flatMap((it) => ((it.content as unknown as PronunciationContent).examples ?? []).map((e) => ({ text: e.text, ipa: e.ipa, kind: "Ficha del docente", translationEs: e.translationEs })))}
        contents={contents} // [2026-11-28]: bloques de la ficha guardados en la BD (definición, boca, alerta L1, grafías, pares, excepciones)
        items={teacherItems.length > 0 && <PronunciationItemsTable items={teacherItems} />}
      />
    </div>
  );
}
