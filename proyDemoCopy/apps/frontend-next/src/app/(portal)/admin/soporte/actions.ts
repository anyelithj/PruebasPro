"use server"; // [Server Actions · 2026-11-22]: Gestión → Soporte y Guía (el token nunca llega al cliente)
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/admin/RowActions";
import { createFaq, deleteFaq, FAQ_LOCALES, FAQ_ROLES, updateFaq } from "@/lib/help-api";
// [Patrón]: Command (Server Action) + Schema Validation (Zod, mismas reglas que CreateFaqDto de NestJS) | [Principio]: Fail Fast + DRY (runRow compartido) | [Paradigma]: Funcional

const LIST = "/admin/soporte";

// [FaqSchema]: validación en la frontera de confianza (el formulario es del navegador) | `z.enum` / `z.string().regex` (Zod)
const FaqSchema = z.object({
  question: z.string().trim().min(5, "La pregunta necesita al menos 5 caracteres.").max(300),
  answer: z.string().trim().min(3, "Escribe la respuesta.").max(4000),
  category: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, "Categoría: solo minúsculas, números y guiones (p. ej. «cuenta»)."),
  role: z.enum(FAQ_ROLES),
  locale: z.enum(FAQ_LOCALES),
  manualSlug: z.union([z.literal(""), z.string().regex(/^[a-z0-9-]{2,80}$/, "Artículo del manual: slug en minúsculas con guiones.")]),
});

export type FaqFormState = { error: string } | null;

// [saveFaqAction]: crear (sin id) o editar (con id) · al guardar navega a la lista → el modal de edición (EditModal) se cierra solo
export async function saveFaqAction(_: FaqFormState, fd: FormData): Promise<FaqFormState> {
  const parsed = FaqSchema.safeParse(Object.fromEntries(fd)); // `Object.fromEntries` (ES2019): FormData → objeto plano
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa los campos." };
  const { manualSlug, ...rest } = parsed.data;
  const id = String(fd.get("id") ?? "");
  try {
    if (id) await updateFaq(id, { ...rest, ...(manualSlug ? { manualSlug } : {}) });
    else await createFaq({ ...rest, ...(manualSlug ? { manualSlug } : {}) });
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
  revalidatePath(LIST);
  redirect(`${LIST}?ok=${id ? "editada" : "creada"}`); // `redirect` (Next.js): lanza la navegación (fuera del try para no capturarla)
}

// [runRow]: plantilla de las acciones de fila (RowActions) → { ok, notice } | { ok: false, message } | [Patrón]: Template Method
const runRow = async (fn: () => Promise<unknown>, notice: string): Promise<ActionResult> => {
  try {
    await fn();
    revalidatePath(LIST);
    return { ok: true, notice };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
};

// [toggleFaqAction]: Publicar ↔ Archivar (borrado lógico reversible)
export async function toggleFaqAction(id: string, isPublished: boolean): Promise<ActionResult> {
  return runRow(() => updateFaq(id, { status: isPublished ? "archived" : "published" }), isPublished ? "Pregunta archivada: ya no se muestra en Ayuda." : "Pregunta publicada en Ayuda.");
}

// [deleteFaqAction]: eliminar definitivamente (RowActions pide confirmación antes)
export async function deleteFaqAction(id: string): Promise<ActionResult> {
  return runRow(() => deleteFaq(id), "Pregunta eliminada.");
}
