"use client"; // [Next.js]: Client Component → `onChange` del <select> navega sin botón extra
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PAGE_SIZES } from "./page-size";
// [PageSizeSelect · 2026-11-22 · diseño 16.1]: «Mostrar [10 ▾] de 42 preguntas registradas» — filas por página en la URL (?size=) y vuelve a la página 1
// [Patrón]: URL State + Controlled select nativo | [Principio]: Native first (<select> accesible por teclado) + SSOT (PAGE_SIZES) | [Paradigma]: Declarativo
// `useRouter`/`useSearchParams`/`usePathname` (Next.js App Router): conservan los filtros actuales al cambiar el tamaño

export function PageSizeSelect({ size, total, noun, sizes = PAGE_SIZES }: { size: number; total: number; noun: string; sizes?: readonly number[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const change = (value: string) => {
    const next = new URLSearchParams(params); // `URLSearchParams` (Web API): copia mutable de la query
    next.set("size", value);
    next.delete("page"); // Otro tamaño → la página actual puede no existir
    router.push(`${pathname}?${next}`, { scroll: false });
  };
  return (
    <label className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
      Mostrar
      <select className="control h-9 w-auto py-0 pr-8" value={size} onChange={(e) => change(e.target.value)} aria-label="Filas por página">
        {sizes.map((n) => ( // [2026-11-25]: tablas (10/25/50) o tarjetas (12/24/48)
          <option key={n} value={n}>{n}</option>
        ))}
      </select>
      <span>de {total} {noun}</span>
    </label>
  );
}
