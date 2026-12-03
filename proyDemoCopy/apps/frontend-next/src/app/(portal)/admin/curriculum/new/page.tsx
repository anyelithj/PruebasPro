import { BackLink } from "@/components/shared/BackLink"; // [2026-10-23]: enlace «volver» uniforme (icono + texto)
import type { Metadata } from "next";
import { CurriculumItemForm } from "@/components/curriculum/CurriculumItemForm";
import { getCurrentUserPayload } from "@/lib/auth";
import { Role } from "@/lib/constants";
import { searchCurriculumSources } from "@/lib/curriculum-api";
import { isLanguage } from "@/lib/languages";
import { KINDS, type CurriculumItemKind } from "@/types/curriculum";
import type { Language } from "@/types/quiz";
// [Página /admin/curriculum/new]: plantilla que compone el organismo de formulario | [Patrón]: Atomic Design (Page) + Container | [Principio]: SRP | [Tecnología]: Next.js Server Component que renderiza un Client Component

export const metadata: Metadata = {
  title: "Crear recurso",
  robots: { index: false, follow: false },
};

// [2026-11-25]: ?kind=&language=&topic= → el alta llega con esos pasos ya elegidos (validados contra el SSOT; un valor raro se ignora)
export default async function NewCurriculumItemPage(props: { searchParams: Promise<{ kind?: string; language?: string; topic?: string }> }) {
  // [Precarga en servidor]: rol (solo UX; el backend autoriza) y fuente "Contenido propio" (primera por orden)
  const [user, sources, sp] = await Promise.all([getCurrentUserPayload(), searchCurriculumSources({ limit: 1 }).catch(() => []), props.searchParams]);
  const preset = {
    kind: KINDS.includes(sp.kind as CurriculumItemKind) ? (sp.kind as CurriculumItemKind) : undefined,
    language: isLanguage(sp.language) ? (sp.language as Language) : undefined,
    topic: sp.topic?.trim().slice(0, 120) || undefined,
  };
  const ownSource = sources.find((s) => s.isOwnContent) ?? null;
  return (
    <div className="w-full space-y-5 py-4">{/* <div>: el layout ya aporta el <main> */}
      <BackLink href="/admin/curriculum" memo="content">Volver a recursos</BackLink>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="title-page">Crear recurso</h1>
          <p className="mt-1 text-muted-foreground">
            Cuatro pasos: tipo, destinatario, contenido y origen. Se guarda como borrador hasta que se publique.
          </p>
        </div>
      </header>
      <CurriculumItemForm canAdmin={user?.role === Role.ADMIN} ownSource={ownSource} preset={preset} />
    </div>
  );
}
