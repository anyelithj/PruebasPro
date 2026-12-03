import { Fragment } from "react";
// [IpaMarks · 2026-11-24 · pedido del usuario «resalte dónde están los fonemas /ɒ/»]: pinta la transcripción IPA y resalta cada aparición del fonema practicado
// Sin "use client": componente puro → vale en RSC (PhonemeSheet) y en cliente (PronunciationLab) | [Patrón]: Presentational | [Paradigma]: Funcional
// [A11y]: <mark> (HTML) + negrita + subrayado → el resalte no depende solo del color (WCAG 1.4.1)
// ponytail: busca el símbolo como subcadena → /e/ también se marca dentro de /eə/; separar por segmentos IPA si molesta

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // Escapa metacaracteres de RegExp | Función pura

export function IpaMarks({ ipa, marks }: { ipa: string; marks: ReadonlyArray<string> }) {
  const keys = marks.filter(Boolean).sort((a, b) => b.length - a.length).map(escape); // Más largos primero → «ɒː» antes que «ɒ»
  if (!keys.length) return <>{ipa}</>;
  // `split` con grupo de captura (JS): los fonemas quedan en los índices impares
  return (
    <>
      {ipa.split(new RegExp(`(${keys.join("|")})`, "gu")).map((part, i) =>
        i % 2 ? (
          <mark key={i} className="rounded-sm bg-tone-brand-soft px-0.5 font-bold text-tone-brand underline decoration-2 underline-offset-4">{part}</mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
