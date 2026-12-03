// [phoneme-sound · 2026-11-24]: el SONIDO aislado de un fonema (no una palabra) con el motor espeak-ng del servidor
// espeak-ng lee `[[…]]` como fonemas en su notación ASCII (Kirshenbaum: /e/ → «E», /θ/ → «T») → `/api/audio?text=[[E]]` devuelve solo el sonido
// [Patrón]: Lookup Table | [Principio]: SRP (traducir IPA → mnemónico) + Tipado seguro | [Paradigma]: Funcional (pura, sin efectos)
// ponytail: solo el alfabeto inglés (el único con audio aislado pedido); otro idioma → null y la ficha usa la palabra clave. Añadir su tabla aquí si hace falta.

// `Readonly<Record<string, string>>` (TS): IPA de config/ipa-chart.ts → mnemónico de espeak-ng (comprobado con `espeak-ng -v en-gb -x`)
const EN_ESPEAK: Readonly<Record<string, string>> = {
  "iː": "i:", "ɪ": "I", e: "E", "ɛ": "E", "æ": "a", "ʌ": "V", "ɑː": "A:", "ɒ": "0", "ɔː": "O:", "ʊ": "U", "uː": "u:", "ɜː": "3:", "ə": "@",
  "eɪ": "eI", "aɪ": "aI", "ɔɪ": "OI", "əʊ": "oU", "aʊ": "aU", "ɪə": "i@", "eə": "e@", "ʊə": "U@",
  p: "p", b: "b", t: "t", d: "d", k: "k", "ɡ": "g", f: "f", v: "v", "θ": "T", "ð": "D", s: "s", z: "z", "ʃ": "S", "ʒ": "Z", h: "h",
  m: "m", n: "n", "ŋ": "N", l: "l", r: "r", w: "w", j: "j", "tʃ": "tS", "dʒ": "dZ",
};

// [phonemeSoundText]: texto que espeak-ng pronuncia como el fonema aislado | null si no hay mnemónico (idioma o símbolo sin tabla)
export const phonemeSoundText = (language: string, symbol: string): string | null =>
  language === "en" && EN_ESPEAK[symbol] ? `[[${EN_ESPEAK[symbol]}]]` : null;
