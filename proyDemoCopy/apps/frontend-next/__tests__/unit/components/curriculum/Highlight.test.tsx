import { render } from "@testing-library/react";
import { graphemeSpan, Highlight, spellLetters } from "@/components/curriculum/PhonemeSheet";
// [Highlight · 2026-11-23 → 2026-11-25]: la palabra clave se busca como palabra completa y SOLO sus letras del fonema van en <mark> (bed → b<e>d · said → s<ai>d)

describe("spellLetters", () => {
  it("quita descripciones y patrones e_e y ordena de más larga a más corta", () => {
    expect(spellLetters("e, ea")).toEqual(["ea", "e"]);
    expect(spellLetters("o, a (tras w)")).toEqual(["o", "a"]);
    expect(spellLetters("ee, ea, e_e, ie")).toEqual(["ee", "ea", "ie"]);
    expect(spellLetters("cualquier vocal átona")).toEqual([]);
  });
});

describe("graphemeSpan", () => {
  it("marca la grafía listada (la más larga primero)", () => {
    expect(graphemeSpan("bread", ["ea", "e"])).toEqual([2, 4]);
    expect(graphemeSpan("bed", ["ea", "e"])).toEqual([1, 2]);
  });
  it("vocal sin grafía listada → primer grupo de vocales («said» → «ai»)", () => {
    expect(graphemeSpan("said", ["ea", "e"], true)).toEqual([1, 3]);
    expect(graphemeSpan("said", ["ea", "e"])).toBeNull(); // consonante: sin pista no se marca
  });
});

describe("Highlight", () => {
  it("resalta solo las letras del fonema dentro de las palabras clave (no subcadenas de otras palabras)", () => {
    const { container } = render(<Highlight text="I put my book on the bookshelf, Book!" words={["book"]} letters={["oo"]} vowel />);
    const marks = [...container.querySelectorAll("mark")].map((m) => m.textContent);
    expect(marks).toEqual(["oo", "oo"]);
    expect(container.textContent).toBe("I put my book on the bookshelf, Book!");
  });
  it("sin palabras → texto tal cual", () => {
    const { container } = render(<Highlight text="Hola" words={[]} letters={["o"]} />);
    expect(container.querySelector("mark")).toBeNull();
  });
});
