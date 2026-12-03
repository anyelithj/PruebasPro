import { Fragment, type ReactNode } from "react"; // `Fragment` (React): pieza + «+» sin nodo extra · `ReactNode`: tipo del respaldo
import { formulaPieces, ROLE_TONE, sentenceParts, type PartRole, type SentencePart } from "@/lib/sentence-parts";
// [RuleFormula · 2026-11-25 · Cartilla de Inglés (docs/interfaces)]: piezas de presentación de la regla gramatical con los COLORES de la Cartilla
//   · FormulaCell: «Pronombre sujeto (I) + verbo auxiliar (have) + …» de UNA oración (columna «Fórmula» de la tabla)
//   · RuleInContext: texto grande con las oraciones de la BD y SUBRAYADO donde se aplica la regla (auxiliar, not, verbo, palabra interrogativa)
// [Patrón]: Presentational Components (RSC, sin estado) | [Principio]: SRP + DRY (sentenceParts compartida) | [Paradigma]: Declarativo
// [A11y]: el color nunca va solo → cada pieza lleva su nombre escrito («verbo auxiliar (have)») y el subrayado acompaña al color

// Funciones que «aplican la regla» → se subrayan en el texto grande
const RULE_ROLES: ReadonlySet<PartRole> = new Set(["aux", "neg", "verb", "wh"]);

export function FormulaCell({ text, lang }: { text: string; lang?: string }) {
  const parts = sentenceParts(text, lang);
  if (!parts) return <span className="text-muted-foreground">—</span>; // Otros idiomas: sin heurística (ver ponytail en sentence-parts)
  return (
    <p className="text-xs font-semibold leading-relaxed">
      {formulaPieces(parts).map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden className="text-muted-foreground"> + </span>}
          <span className={ROLE_TONE[p.role]}>
            {p.label}
            {p.text && <span lang={lang} className="font-normal"> ({p.text})</span>}
          </span>
        </Fragment>
      ))}
    </p>
  );
}

// [ColorLegend · 2026-11-28]: leyenda de colores en el ORDEN de la oración (sujeto → auxiliar → negación → verbo → interrogativa · adverbio → complemento)
//   compartida por «La regla en contexto» y «Lectura» | [Principio]: DRY | [A11y]: texto + color (el significado no va solo en el color)
export function ColorLegend() {
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold">
      <span className={ROLE_TONE.subject}>sujeto</span>
      <span className={ROLE_TONE.aux}>auxiliar</span>
      <span className={ROLE_TONE.neg}>negación</span>
      <span className={ROLE_TONE.verb}>verbo</span>
      <span className={ROLE_TONE.wh}>interrogativa · adverbio</span>
      <span className={ROLE_TONE.other}>complemento</span>
    </p>
  );
}

export function RuleInContext({ sentences, lang }: { sentences: readonly string[]; lang?: string }) {
  const lines = sentences.map((s) => ({ s, parts: sentenceParts(s, lang) }));
  if (!lines.length || lines.every((l) => !l.parts)) return null;
  return (
    <section aria-labelledby="rule-context-h" className="space-y-3 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id="rule-context-h" className="font-bold">La regla en contexto</h4>
        <ColorLegend />
      </div>
      {/* `lang` (HTML): el lector de pantalla lee el texto en su idioma · una oración por línea (como el modelo «My name's Sam… / I'm celebrating…») */}
      <p lang={lang} className="text-xl leading-loose sm:text-2xl">
        {lines.map(({ s, parts }, k) => (
          <span key={k} className="block">{parts ? <ColoredParts parts={parts} /> : s}</span>
        ))}
      </p>
    </section>
  );
}

// [ColoredParts · 2026-11-27 · pedido del usuario «aplíquele a las oraciones los colores que tiene las fórmulas»]: TODAS las piezas con el color de su función
//   (mismo ROLE_TONE que FormulaCell) y subrayado grueso donde se aplica la regla | [Patrón]: Presentational | [Principio]: DRY (RuleInContext + tabla del corpus)
function ColoredParts({ parts }: { parts: readonly SentencePart[] }) {
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {/* Espacio antes de cada palabra salvo signos y contracciones («I'm», «don't») */}
          {i > 0 && p.role !== "punct" && !p.text.startsWith("'") && p.text !== "n't" && !parts[i - 1]!.text.endsWith("'") ? " " : "" /* [2026-11-30]: sin espacio tras la elisión francesa («j'aime») */}
          <span className={`${ROLE_TONE[p.role]} ${RULE_ROLES.has(p.role) ? "font-semibold underline decoration-[3px] underline-offset-[6px]" : p.role === "subject" ? "font-semibold" : ""}`}>{p.text}</span>
        </Fragment>
      ))}
    </>
  );
}

// [ColoredSentence · 2026-11-27]: oración de la tabla «Corpus» con los colores de la fórmula; idiomas sin heurística (null) → `fallback` (texto con búsqueda de palabras)
export function ColoredSentence({ text, lang, fallback }: { text: string; lang?: string; fallback: ReactNode }) {
  const parts = sentenceParts(text, lang);
  return parts ? <span lang={lang}><ColoredParts parts={parts} /></span> : <>{fallback}</>;
}
