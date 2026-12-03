// [Spec recordSheet · 2026-11-28]: la ficha del fonema toma de los REGISTROS (BD) lo que la config estática no tiene → nada quemado
import { findSheet, phonemeOfRecord, recordSheet } from "@/components/curriculum/PhonemeSheet";
import type { PronunciationContent } from "@/types/curriculum";

const a: PronunciationContent = {
  text: "pão",
  ipa: { value: "/pɐ̃w̃/", variant: "pt-BR", source: "" },
  phoneme: "ɐ̃w̃",
  mouthEs: "Diptongo nasal.",
  words: [{ text: "mão", ipa: "/mɐ̃w̃/", translationEs: "mano" }],
  examples: [{ text: "O pão está quente.", translationEs: "El pan está caliente." }],
  spellings: [{ grapheme: "ão", example: "pão", ipa: "pɐ̃w̃" }],
  articulationParts: { mouth: "Medio abierta", airflow: "Boca y nariz" },
};
// Elemento creado con otra palabra clave del mismo sonido (mismas frases, esta vez con IPA)
const b: PronunciationContent = { ...a, text: "mão", ipa: { value: "/mɐ̃w̃/", variant: "pt-BR", source: "" }, words: [{ text: "pão", ipa: "pɐ̃w̃", translationEs: "pan" }], examples: [{ text: "O pão está quente.", ipa: "u pɐ̃w̃ isˈta ˈkẽtʃi", translationEs: "El pan está caliente." }] };

describe("recordSheet", () => {
  it("une palabras sin repetir y se queda con la traducción y la IPA", () => {
    const s = recordSheet([a, b]);
    expect(s.detail?.words).toEqual([["pão", "pɐ̃w̃", "pan"], ["mão", "mɐ̃w̃", "mano"]]);
    expect(s.sentenceIpa.get("O pão está quente.")).toBe("u pɐ̃w̃ isˈta ˈkẽtʃi");
    expect(s.rows.map((r) => r.part)).toEqual(["Boca", "Salida del aire"]);
    expect(s.detail?.mouthEs).toBe("Diptongo nasal.");
  });
  it("sin registros no inventa nada", () => {
    expect(recordSheet([]).detail).toBeNull();
  });
});

describe("findSheet / phonemeOfRecord", () => {
  it("arma la ficha de un sonido que solo está en la BD", () => {
    const s = findSheet("ru", "ɐ̃w̃", [a]);
    expect(s?.phoneme).toMatchObject({ symbol: "ɐ̃w̃", example: "pão", exampleIpa: "pɐ̃w̃", spellings: "ão" });
  });
  it("lee el símbolo del campo o del tema", () => {
    expect(phonemeOfRecord("/ʃ/ · Schule", { ipa: { value: "", variant: "", source: "" } })).toBe("ʃ");
    expect(phonemeOfRecord("Otro", { phoneme: "ɐ̃w̃", ipa: { value: "", variant: "", source: "" } })).toBe("ɐ̃w̃");
  });
});
