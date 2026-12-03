import { asCategory, relativeTime } from "@/lib/notification-categories";
// [Test notification-categories · 2026-11-22 · diseño 58]: categoría tolerante y «hace 10 min» con Intl.RelativeTimeFormat | Jest

describe("notification-categories", () => {
  it("asCategory: conocida tal cual; desconocida o ausente → system", () => {
    expect(asCategory("exams")).toBe("exams");
    expect(asCategory("otra")).toBe("system");
    expect(asCategory(undefined)).toBe("system");
  });

  it("relativeTime: minutos, horas y días en el idioma activo", () => {
    const now = Date.parse("2026-11-22T12:00:00Z");
    expect(relativeTime("2026-11-22T11:50:00Z", "es", now)).toBe("hace 10 minutos");
    expect(relativeTime("2026-11-22T10:00:00Z", "en", now)).toBe("2 hours ago");
    expect(relativeTime("2026-11-21T12:00:00Z", "es", now)).toBe("ayer");
  });
});
