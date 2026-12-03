import type { NotificationCategory } from './notification-category';
// [Catálogo de notificaciones automáticas · 2026-11-26 · pedido del usuario «un módulo para gestionar las notificaciones que crea el backend»]:
//   cada evento del sistema que genera un aviso, con su categoría, a quién llega, el texto por defecto y las variables que admite la plantilla.
//   El ADMIN puede apagarlo, decidir si va por correo y cambiar título/cuerpo (tabla notification_rules); sin fila → estos valores por defecto.
// [Patrón]: Value Object (catálogo cerrado) + Template Method (plantilla con {variables}) | [Principio]: SSOT + OCP (evento nuevo = una entrada) | [Paradigma]: Funcional

export interface AutomaticEventDef {
  label: string; // Nombre del evento en Gestión
  category: NotificationCategory; // Pestaña de la bandeja y preferencia del usuario
  audience: string; // Quién lo recibe (texto para el ADMIN)
  title: string; // Plantilla del título
  body: string; // Plantilla del cuerpo
  vars: readonly string[]; // Variables {x} que el emisor rellena
  email: boolean; // ¿Por correo además de la campana? (valor por defecto)
}

// `as const satisfies` (TS 4.9): claves literales (tipo AutomaticEvent) y forma comprobada
export const AUTOMATIC_EVENTS = {
  'curriculum.approved': { label: 'Recurso publicado', category: 'content', audience: 'Docente autor del recurso', title: 'Recurso publicado: {topic}', body: 'Tu recurso ya es visible para los estudiantes. {note}', vars: ['topic', 'note'], email: false },
  'curriculum.rejected': { label: 'Recurso devuelto', category: 'content', audience: 'Docente autor del recurso', title: 'Recurso devuelto: {topic}', body: 'Un administrador pidió cambios: {note}', vars: ['topic', 'note'], email: false },
  'forum.reply': { label: 'Respuesta en el foro', category: 'community', audience: 'Autor del hilo', title: 'Nueva respuesta en «{thread}»', body: '{author}: {excerpt}', vars: ['thread', 'author', 'excerpt'], email: false },
  'payment.confirmed': { label: 'Pago confirmado', category: 'courses', audience: 'Comprador', title: 'Pago confirmado', body: 'Pago con {via}: ya tienes acceso a {courses}.', vars: ['via', 'courses'], email: true },
  'report.ready': { label: 'Reporte listo', category: 'reports', audience: 'Quien pidió el reporte', title: 'Tu reporte {format} está listo', body: 'Descárgalo desde Reportes.', vars: ['format'], email: false },
  'report.failed': { label: 'Reporte fallido', category: 'reports', audience: 'Quien pidió el reporte', title: 'No se pudo generar tu reporte', body: '{error}', vars: ['error'], email: false },
  'exam.published': { label: 'Nuevo examen publicado', category: 'exams', audience: 'Examen final: inscritos en el curso · Nivel o práctica: estudiantes activos', title: 'Nuevo examen: {title}', body: 'Ya puedes presentar «{title}».', vars: ['title'], email: false },
  'exam.passed': { label: 'Examen aprobado', category: 'exams', audience: 'Estudiante', title: '¡Aprobaste el examen!', body: 'Obtuviste {percent} % de aciertos.', vars: ['percent'], email: false },
  'course.completed': { label: 'Curso completado', category: 'courses', audience: 'Estudiante', title: 'Curso completado', body: 'Terminaste todo el contenido del curso. Presenta el examen final para obtener tu certificado.', vars: [], email: false },
  'assessment.validated': { label: 'Nota validada por el docente', category: 'exams', audience: 'Estudiante', title: 'Tu {skill} fue revisado', body: 'El docente validó tu nota: EAD {ead}/210. {note}', vars: ['skill', 'ead', 'note'], email: false },
  'account.new_device': { label: 'Inicio de sesión desde un dispositivo nuevo', category: 'account', audience: 'Titular de la cuenta (no se puede desactivar en sus preferencias)', title: 'Nuevo inicio de sesión en tu cuenta', body: 'Se inició sesión desde {device} ({ip}) el {date}. Si no fuiste tú, cambia tu contraseña.', vars: ['device', 'ip', 'date'], email: true },
  'level.certified': { label: 'Certificado de nivel', category: 'exams', audience: 'Estudiante', title: 'Certificado de nivel {level}', body: 'Superaste las 4 destrezas del examen de nivel {level} con EAD global {ead}. Ya puedes ver tu certificado.', vars: ['level', 'ead'], email: true },
} as const satisfies Record<string, AutomaticEventDef>;

export type AutomaticEvent = keyof typeof AUTOMATIC_EVENTS;
export const AUTOMATIC_EVENT_KEYS = Object.keys(AUTOMATIC_EVENTS) as AutomaticEvent[];
export const isAutomaticEvent = (v: string): v is AutomaticEvent => v in AUTOMATIC_EVENTS; // `in` (JS): type guard

// [render]: «Hola {name}» + { name: 'Ana' } → «Hola Ana» · variable sin valor → '' · espacios sobrantes recortados | Función pura (testeada)
export function render(template: string, vars: Readonly<Record<string, string | number | null | undefined>> = {}): string {
  return template
    .replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) // `replace` con función (JS): cada {x} por su valor
    .replace(/\s{2,}/g, ' ')
    .trim();
}
