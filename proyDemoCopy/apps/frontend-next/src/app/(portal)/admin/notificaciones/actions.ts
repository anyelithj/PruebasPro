"use server"; // [Server Actions · 2026-11-23]: Gestión → Notificaciones (el token nunca llega al cliente)
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/admin/RowActions";
import { deleteAnnouncement, publishAnnouncement, updateAnnouncement } from "@/lib/announcements-api";
// [Patrón]: Command (Server Action) + Schema Validation (Zod, mismas reglas que UpdateAnnouncementDto de NestJS) | [Principio]: Fail Fast + DRY (igual que Soporte y Guía) | [Paradigma]: Funcional

const LIST = "/admin/notificaciones";

// [AnnouncementSchema]: validación en la frontera de confianza | `href`: solo rutas internas («/…», nunca «//») o vacío
const AnnouncementSchema = z.object({
  title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(120),
  body: z.string().trim().min(3, "Escribe el mensaje.").max(1000),
  href: z.union([z.literal(""), z.string().trim().regex(/^\/(?!\/)[\w\-./?=&#%]*$/, "Enlace: una ruta interna que empiece por «/» (p. ej. /courses).")]),
});

export type AnnouncementFormState = { error: string } | null;

// [saveAnnouncementAction]: edita el aviso en TODAS las bandejas y vuelve a la lista
export async function saveAnnouncementAction(_: AnnouncementFormState, fd: FormData): Promise<AnnouncementFormState> {
  const parsed = AnnouncementSchema.safeParse({ title: fd.get("title") ?? "", body: fd.get("body") ?? "", href: fd.get("href") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa los campos." };
  const id = String(fd.get("id") ?? "");
  try {
    await updateAnnouncement(id, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
  revalidatePath(LIST);
  redirect(`${LIST}?ok=editado`); // `redirect` (Next.js): fuera del try para no capturar la navegación
}

// [publishAnnouncementAction · 2026-11-24]: borrador → bandejas (RowActions «Publicar»)
export async function publishAnnouncementAction(id: string): Promise<ActionResult> {
  try {
    const { sent } = await publishAnnouncement(id);
    revalidatePath(LIST);
    return { ok: true, notice: `Notificación publicada: llegó a ${sent} ${sent === 1 ? "usuario" : "usuarios"}.` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

// [deleteAnnouncementAction]: retira el aviso de todas las bandejas (RowActions pide confirmación antes)
export async function deleteAnnouncementAction(id: string): Promise<ActionResult> {
  try {
    const { deleted } = await deleteAnnouncement(id);
    revalidatePath(LIST);
    return { ok: true, notice: deleted ? `Notificación eliminada de ${deleted} ${deleted === 1 ? "bandeja" : "bandejas"}.` : "Borrador eliminado." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}
