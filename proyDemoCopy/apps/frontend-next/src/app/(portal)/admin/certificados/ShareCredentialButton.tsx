"use client"; // [Next.js]: Client Component → usa APIs del navegador (Web Share, Clipboard)
import { useState } from "react"; // `useState` (React): estado local «enlace copiado»
import { Check, Globe } from "lucide-react"; // Iconos SVG decorativos (el texto del botón da el nombre accesible)
// [ShareCredentialButton · 2026-11-25 · diseño 34.1 «Compartir credencial pública»]: comparte la URL PÚBLICA de verificación del certificado
// `navigator.share` (Web Share API): hoja nativa de compartir en móvil · sin soporte → `navigator.clipboard.writeText` (Clipboard API) y aviso «Enlace copiado»
// [Patrón]: Strategy (share → clipboard como respaldo) | [Principio]: SRP (solo compartir) | [Paradigma]: Declarativo + eventos | [A11y]: aria-live anuncia la copia

export function ShareCredentialButton({ path, title }: { path: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = new URL(path, location.origin).href; // `URL` (Web API): ruta relativa → absoluta con el origen actual (la URL de la BD ya es absoluta y se respeta)
    try {
      if (navigator.share) return await navigator.share({ title, url }); // `?.`/`if`: la API no existe en todos los navegadores de escritorio
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000); // `setTimeout` (Web API): vuelve al texto normal
    } catch {
      /* El usuario canceló la hoja de compartir: no es un error */
    }
  };
  return (
    <button type="button" onClick={share} className="btn btn-ghost btn-sm w-full justify-center bg-muted/60" aria-live="polite">
      {copied ? <Check aria-hidden className="size-4 text-tone-success" /> : <Globe aria-hidden className="size-4" />}
      {copied ? "Enlace copiado" : "Compartir credencial pública"}
    </button>
  );
}
