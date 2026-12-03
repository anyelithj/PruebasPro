import { pageWindow } from "@/components/shared/Pagination";
// [pageWindow · 2026-11-22]: números visibles del paginador (0 = elipsis)
describe("pageWindow", () => {
  it("muestra todas las páginas cuando son pocas", () => expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5]));
  it("pone elipsis a ambos lados en medio", () => expect(pageWindow(6, 12)).toEqual([1, 0, 5, 6, 7, 0, 12]));
  it("sin elipsis izquierda al inicio", () => expect(pageWindow(1, 12)).toEqual([1, 2, 0, 12]));
  it("sin elipsis derecha al final", () => expect(pageWindow(12, 12)).toEqual([1, 0, 11, 12]));
});

// [pageSize / paginate · 2026-11-22]: «Mostrar [10 ▾]» — solo 10/25/50 (lista blanca) y el recorte respeta el tamaño pedido
import { paginate, pageSize } from "@/components/shared/Pagination";
describe("pageSize + paginate", () => {
  it("acepta 10/25/50 y cae a 10 con cualquier otro valor", () => {
    expect([pageSize("25"), pageSize("50"), pageSize("999"), pageSize(undefined)]).toEqual([25, 50, 10, 10]);
  });
  it("recorta con el tamaño pedido", () => {
    const pg = paginate(Array.from({ length: 42 }, (_, i) => i), "2", "25");
    expect([pg.size, pg.pages, pg.rows.length, pg.rows[0]]).toEqual([25, 2, 17, 25]);
  });
});
