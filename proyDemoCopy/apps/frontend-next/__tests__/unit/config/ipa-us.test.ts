import { toUsIpa } from "@/config/ipa-chart";
// [Test toUsIpa · 2026-11-22]: notación UK → US del interruptor de la ficha del fonema | [Patrón]: Table-driven test (Jest)

describe("toUsIpa", () => {
  it.each([
    ["bed", "bɛd"], // /e/ (UK) = /ɛ/ (US)
    ["ˈeni", "ˈɛni"],
    ["deɪ", "deɪ"], // «eɪ» no se toca
    ["həʊm", "hoʊm"],
    ["heə", "hɛr"], // el diptongo va antes que la «e» suelta
    ["hɒt", "hɑt"],
  ])("%s → %s", (uk, us) => expect(toUsIpa(uk)).toBe(us));
});
