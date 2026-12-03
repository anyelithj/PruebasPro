// [Unit · shownEmoji · 2026-11-27]: solo emojis Unicode reales («:job:» o texto → vacío) | [Patrón]: Unit Test (función pura) | [Principio]: Determinista
import { shownEmoji } from "@/lib/emoji";

describe("shownEmoji", () => {
  it("emoji real (también compuesto) → se muestra", () => {
    expect(shownEmoji("👕")).toBe("👕");
    expect(shownEmoji("👩‍🏫")).toBe("👩‍🏫");
  });
  it("shortcode, texto, vacío o emoji cortado → vacío", () => {
    expect(shownEmoji(":job:")).toBe("");
    expect(shownEmoji("shirt")).toBe("");
    expect(shownEmoji(null)).toBe("");
    expect(shownEmoji("👩‍🏫".slice(0, 1))).toBe(""); // Sustituto UTF-16 suelto
  });
});
