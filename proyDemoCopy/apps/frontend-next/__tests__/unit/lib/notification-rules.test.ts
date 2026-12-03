// [2026-11-26 · Notificaciones automáticas]: la vista previa rellena las variables conocidas y deja visibles las demás

import { renderPreview } from "@/lib/notification-rules";

describe("renderPreview", () => {
  it("rellena lo que hay y conserva {variable} si falta", () => {
    expect(renderPreview("Aprobaste con {percent} % en {quiz}", { percent: "90" })).toBe("Aprobaste con 90 % en {quiz}");
  });
  it("compacta espacios", () => {
    expect(renderPreview("Hola   {name} ", { name: "Ana" })).toBe("Hola Ana");
  });
});

// [2026-11-27]: la persona ve [medio de pago] (sin llaves) y se guarda {via}
import { fromFriendly, previewFriendly, toFriendly } from "@/lib/notification-rules";

describe("variables legibles", () => {
  it("ida y vuelta {x} ↔ [etiqueta]", () => {
    const t = "Pago con {via}: ya tienes acceso a {courses}.";
    expect(toFriendly(t)).toBe("Pago con [medio de pago]: ya tienes acceso a [cursos comprados].");
    expect(fromFriendly(toFriendly(t))).toBe(t);
    expect(fromFriendly("Nota [importante]")).toBe("Nota [importante]");
  });
  it("vista previa con datos de ejemplo", () => {
    expect(previewFriendly("Pago con [medio de pago]")).toBe("Pago con Mercado Pago");
  });
});
