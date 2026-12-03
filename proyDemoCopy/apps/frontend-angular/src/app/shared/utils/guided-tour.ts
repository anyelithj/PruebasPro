// [guided-tour · 2026-11-25 · pedido del usuario «el Agente Guía debe mostrar el paso a paso en la plataforma (driver.js) para cambiar la contraseña, pagar, inscribirse…»]
//   Convierte una respuesta de la BD (FAQ, artículo del manual o respuesta del Agente Guía basada en ellos) en pasos de driver.js:
//   cada línea/frase es un paso; si nombra una ruta interna («/profile/edit») o un menú entre comillas («Perfil»), se RESALTA ese enlace real de la pantalla
//   (menú lateral, barra superior…). Nada de pasos escritos a mano: el contenido sale de la respuesta.
// [Patrón]: Adapter (texto → pasos de driver.js) + Lazy Loading (`import('driver.js')` solo al pulsar) | [Principio]: SRP + DRY (chat y FAQ usan lo mismo)
// [Paradigma]: Funcional (stepsFromAnswer es pura sobre el DOM recibido) | [A11y]: driver.js mueve el foco al globo y se cierra con Esc
// ponytail: emparejado por href exacto o por texto visible del enlace; si el manual empieza a nombrar botones internos sin ruta, añadir `data-tour` a esos botones

export interface GuidedStep {
  readonly title: string;
  readonly text: string;
  readonly element?: HTMLElement; // Sin elemento → globo centrado (paso solo de texto)
}

export interface GuidedLabels {
  readonly step: string; // «Paso {n}»
  readonly progress: string;
  readonly next: string;
  readonly prev: string;
  readonly done: string;
}

const ROUTE = /(?:^|[\s(«"“'])(\/[a-z0-9][a-z0-9/_-]*)/gi; // Ruta interna: empieza por «/» (nunca «//», sin esquema) → solo enlaces del mismo origen
const QUOTED = /[«"“]([^»"”]{2,40})[»"”]/g; // Nombre de menú o botón entre comillas: «Perfil», "Pagos"
const BULLET = /^\s*(?:\d+[.)]|[-•*])\s+/; // «1. …», «- …», «• …»

// [visible]: el elemento ocupa espacio en pantalla (oculto en el drawer cerrado = no sirve para resaltar) | `getClientRects` (DOM)
const visible = (el: Element): el is HTMLElement => el instanceof HTMLElement && el.getClientRects().length > 0;

// [findTarget]: enlace con esa ruta exacta (o que empieza por ella) o enlace/botón cuyo texto visible coincide con el nombre citado
function findTarget(line: string, root: ParentNode): HTMLElement | undefined {
  for (const [, path] of line.matchAll(ROUTE)) {
    const clean = path.replace(/[.,;:)]+$/, '');
    // Seguro en el selector: ROUTE solo deja pasar [a-z0-9/_-] (sin comillas ni barras invertidas)
    const el = [...root.querySelectorAll(`a[href="${clean}"], a[href^="${clean}?"]`)].find(visible);
    if (el) return el;
  }
  for (const [, name] of line.matchAll(QUOTED)) {
    const want = name.trim().toLowerCase();
    const el = [...root.querySelectorAll('a, button')].find((e) => visible(e) && e.textContent?.trim().toLowerCase() === want);
    if (el) return el as HTMLElement;
  }
  return undefined;
}

// [stepsFromAnswer]: texto → pasos (máx. 8) | viñetas/números = un paso por línea; si no hay, una frase por paso | Función pura (testeada)
export function stepsFromAnswer(answer: string, labels: Pick<GuidedLabels, 'step'>, root: ParentNode = document): GuidedStep[] {
  const lines = answer.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const bullets = lines.filter((l) => BULLET.test(l));
  const parts = (bullets.length >= 2 ? bullets : answer.split(/(?<=[.!?])\s+/)).map((l) => l.replace(BULLET, '').trim()).filter((l) => l.length > 3);
  return parts.slice(0, 8).map((text, i) => ({ title: labels.step.replace('{n}', String(i + 1)), text, element: findTarget(text, root) }));
}

// [appTourSteps · 2026-11-25 · pedido del usuario «el Recorrido guiado tiene que recorrer toda la aplicación»]: un paso por cada enlace VISIBLE del menú lateral
//   (<aside> → <nav>) con su nombre real → la app explicada desde su propio menú (el menú sale de @aula/shared-nav: nada escrito a mano) | Función pura sobre el DOM
export function appTourSteps(text: (label: string) => string, root: ParentNode = document): GuidedStep[] {
  return [...root.querySelectorAll('aside nav a[href]')]
    .filter(visible)
    .map((el) => {
      const label = (el.getAttribute('title') || el.textContent || '').replace(/\s+/g, ' ').trim();
      return { title: label, text: text(label), element: el };
    })
    .filter((st) => st.title);
}

// [hasTargets]: ¿algún paso señala algo de la pantalla? (si no, el botón «Muéstrame cómo» no se ofrece)
export const hasTargets = (steps: readonly GuidedStep[]): boolean => steps.some((s) => s.element);

// [runGuidedTour]: inicia driver.js con los pasos | `await import()` (ES2020): la librería se descarga solo al usarla
export async function runGuidedTour(steps: readonly GuidedStep[], labels: GuidedLabels): Promise<void> {
  if (!steps.length) return;
  const { driver } = await import('driver.js');
  driver({
    showProgress: true,
    progressText: labels.progress,
    nextBtnText: labels.next,
    prevBtnText: labels.prev,
    doneBtnText: labels.done,
    steps: steps.map((s) => ({ element: s.element, popover: { title: s.title, description: s.text } })),
  }).drive();
}
