import { BackLink } from "@/components/shared/BackLink";
import type { Metadata } from "next";
import { FaqForm } from "../FaqForm";
// [Página crear FAQ · 2026-11-22]: Gestión → Soporte y Guía → Crear pregunta frecuente | [Patrón]: Container (RSC) + Presentational | [Principio]: SRP + DRY (formulario compartido)

export const metadata: Metadata = { title: "Gestión · Crear pregunta frecuente", robots: { index: false, follow: false } };

export default function NewFaqPage() {
  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href="/admin/soporte" memo="support">Volver a Soporte y Guía</BackLink>
      <header>
        <h1 className="title-page">Crear pregunta frecuente</h1>
        <p className="mt-1 text-muted-foreground">Se publica en Ayuda al guardarla y el Agente Guía la usa para responder.</p>
      </header>
      <FaqForm />
    </div>
  );
}
