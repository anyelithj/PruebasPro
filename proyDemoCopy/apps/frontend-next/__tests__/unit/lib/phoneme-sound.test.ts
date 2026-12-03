import { phonemeSoundText } from "@/lib/phoneme-sound";
import { IPA_CHARTS } from "@/config/ipa-chart";
// [Test phonemeSoundText · 2026-11-24]: el sonido aislado del fonema para espeak-ng (`[[mnemónico]]`) | Jest

describe("phonemeSoundText", () => {
  it("traduce el IPA inglés al mnemónico de espeak-ng", () => {
    expect(phonemeSoundText("en", "e")).toBe("[[E]]");
    expect(phonemeSoundText("en", "θ")).toBe("[[T]]");
    expect(phonemeSoundText("en", "tʃ")).toBe("[[tS]]");
  });

  it("cubre todos los fonemas del alfabeto inglés de la app", () => {
    const missing = IPA_CHARTS.en.flatMap((t) => t.phonemes).filter((p) => !phonemeSoundText("en", p.symbol));
    expect(missing.map((p) => p.symbol)).toEqual([]);
  });

  it("devuelve null en otros idiomas", () => {
    expect(phonemeSoundText("fr", "e")).toBeNull();
  });
});
