"use server"; // [Server Actions · 2026-11-26]: Gestión → Notificaciones automáticas (el token nunca llega al cliente)
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/admin/RowActions";
import { resetRule, updateRule } from "@/lib/notification-rules-api";
// [Patrón]: Command (Server Action) + Schema Validation (Zod, mismos límites que UpdateRuleBody de NestJS) | [Principio]: Fail Fast + DRY | [Paradigma]: Funcional

const LIST = "/admin/notificaciones/automaticas";
const EVENT = /^[a-z]+\.[a-z]+$/; // Clave del catálogo («exam.passed») → nunca una ruta arbitraria

// [toggleRuleAction]: activar / desactivar un evento (RowActions «Publicar/Despublicar» con otro texto)
export async function toggleRuleAction(event: string, enabled: boolean): Promise<ActionResult> {
  if (!EVENT.test(event)) return { ok: false, message: "Evento no válido." };
  try {
    await updateRule(event, { enabled });
    revalidatePath(LIST);
    return { ok: true, notice: enabled ? "Notificación automática activada." : "Notificación automática desactivada: ya no se envía a nadie." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

// [resetRuleAction]: vuelve a los valores por defecto del catálogo
export async function resetRuleAction(event: string): Promise<ActionResult> {
  if (!EVENT.test(event)) return { ok: false, message: "Evento no válido." };
  try {
    await resetRule(event);
    revalidatePath(LIST);
    return { ok: true, notice: "Se restauraron los valores por defecto." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

const RuleSchema = z.object({
  title: z.string().trim().min(3, "El título necesita al menos 3 caracteres.").max(200),
  body: z.string().trim().min(3, "Escribe el mensaje.").max(2000),
  email: z.boolean(),
  enabled: z.boolean(),
});
export type RuleFormState = { error: string } | null;

// [saveRuleAction]: guarda plantillas, correo y estado; vuelve a la lista con aviso
export async function saveRuleAction(_: RuleFormState, fd: FormData): Promise<RuleFormState> {
  const event = String(fd.get("event") ?? "");
  if (!EVENT.test(event)) return { error: "Evento no válido." };
  const parsed = RuleSchema.safeParse({ title: fd.get("title") ?? "", body: fd.get("body") ?? "", email: fd.get("email") === "on", enabled: fd.get("enabled") === "on" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa los campos." };
  try {
    await updateRule(event, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
  revalidatePath(LIST);
  redirect(`${LIST}?ok=1`); // `redirect` (Next.js): fuera del try para no capturar la navegación
}
