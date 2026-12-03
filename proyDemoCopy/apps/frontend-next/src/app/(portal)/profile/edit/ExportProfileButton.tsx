"use client"; // [Next.js]: Client Component → crea el archivo en el navegador (Blob)
import { Download } from "lucide-react";
// [ExportProfileButton · 2026-11-22 · diseño 1.1]: «Exportar datos del perfil» → JSON con los datos que ya devolvió GET /profile/me (portabilidad, sin otra petición)
// [Patrón]: Presentational + Command | [Principio]: SRP | [Paradigma]: Declarativo | [A11y]: botón con texto visible

export function ExportProfileButton({ data, label }: { data: Record<string, unknown>; label: string }) {
  // `Blob` + `URL.createObjectURL` + <a download> (Web API): descarga sin servidor · `revokeObjectURL` libera la memoria
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "mi-perfil.json" }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <button type="button" className="btn btn-outline" onClick={download}>
      <Download aria-hidden className="size-4" /> {label}
    </button>
  );
}
