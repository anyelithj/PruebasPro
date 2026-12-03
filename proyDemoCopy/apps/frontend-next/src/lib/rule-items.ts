// [ruleItems · 2026-11-25 · «Cuándo se usa y sus reglas listada por ítems»]: parte la regla (texto de la BD) en ítems legibles
//   1) por oración (`.`/`;` seguido de mayúscula o «) sin cortar abreviaturas en mayúscula («EE. UU.») · 2) cada grafía nueva introducida con «y «…»» va en su propio ítem
// [Patrón]: Pure Function | [Principio]: SRP (solo texto → lista; la página decide cómo pintarla) | [Paradigma]: Funcional (split/reduce/flatMap, sin mutar la entrada)
export function ruleItems(text: string): string[] {
  const sentences = text
    .trim()
    .split(/(?<=[.;])\s+(?=[«¿¡A-ZÁÉÍÓÚÑ])/) // `(?<=…)` (ES2018 lookbehind): corta DESPUÉS del punto sin perderlo
    .reduce<string[]>((acc, part) => {
      const prev = acc.at(-1); // `at(-1)` (ES2022): último ítem
      if (prev && /\b[A-ZÁÉÍÓÚ]{1,3}\.$/.test(prev)) acc[acc.length - 1] = `${prev} ${part}`; // «EE.» + «UU. …» = misma oración
      else acc.push(part);
      return acc;
    }, []);
  return sentences
    .flatMap((s) => s.split(/,?\s+y\s+(?=«)/)) // «"e" en sílaba cerrada y "ea" en…» → dos grafías
    .map((s) => s.trim().replace(/[.;]$/, "")) // Sin el punto final: cada ítem es una línea de lista
    .filter(Boolean);
}
