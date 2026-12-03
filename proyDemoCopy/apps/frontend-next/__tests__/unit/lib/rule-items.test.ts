// [Test ruleItems · 2026-11-25]: la regla del fonema se lista por ítems sin cortar «EE. UU.»
import { ruleItems } from "@/lib/rule-items";

describe("ruleItems", () => {
  it("separa grafías y oraciones, respeta abreviaturas", () => {
    expect(ruleItems("«e» en sílaba cerrada (bed) y «ea» en palabras como head, bread. En EE. UU. se transcribe /ɛ/.")).toEqual([
      "«e» en sílaba cerrada (bed)",
      "«ea» en palabras como head, bread",
      "En EE. UU. se transcribe /ɛ/",
    ]);
  });
  it("texto de una sola idea → un ítem", () => {
    expect(ruleItems("Vocal corta y relajada")).toEqual(["Vocal corta y relajada"]);
  });
});
