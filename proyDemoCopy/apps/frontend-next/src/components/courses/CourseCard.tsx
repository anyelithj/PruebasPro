import Link from "next/link"; // [Next.js]: navegación cliente con prefetch
import { GraduationCap, Lock } from "lucide-react"; // [Iconografía]: mismo set lucide que el resto del portal
import type { CourseResponse } from "@/types/courses";
import { courseGroupColor } from "@/types/courses";
import { fmt, getDictionary, INTL_LOCALE } from "@aula/shared-i18n";
import { getLocale } from "@/lib/i18n-server";
import { CourseBadge } from "./CourseBadge";
import { CoursePrice } from "./CoursePrice";
import { CourseActions } from "./CourseActions";
import { levelTint } from "@/lib/level-tint"; // [2026-11-18]: cabecera teñida con el color del nivel MCER (tarjeta común de catálogo)
// [crc · CourseCard]: tarjeta de curso idéntica a NeuroLearning (thumbnail con marca de agua + icono + badges, categoría/tags, instructor ★ rating · estudiantes, precio, progreso, CTA + Lab, reacciones)
// [Patrón]: Compound Component (Thumbnail privado) + Presentational | [Principio]: SRP | [Tecnología]: React Server Component asíncrono (textos traducidos en el servidor, cero JS salvo CoursePrice/CourseActions)

export interface CourseCardProps {
  course: CourseResponse;
}

// `export async function` (RSC): lee el idioma (memoizado por petición con React.cache → una sola lectura de cookie para toda la grilla)
export async function CourseCard({ course }: CourseCardProps) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const t = dict.courses; // Alias de la sección de cursos del diccionario
  // [Color del idioma]: el del curso o, si falta, el del SSOT de idiomas | `||` (JS): cae al segundo si el primero es vacío
  const color = course.color || courseGroupColor(course.group);
  const href = `/courses/${course.slug || course.id}`;
  const locked = !course.hasAccess; // De pago y sin comprar → candado sobre el thumbnail
  const languageName = dict.languageNames[course.group] ?? course.group; // `??` (ES2020): grupo legacy → código crudo

  return (
    // [Card · 2026-11-18]: tarjeta teñida común (tint-card, globals.css) → misma cabecera-diploma que Exámenes y Recursos con el color del NIVEL MCER (`--lvl`, levelTint)
    // el cuerpo conserva el color del idioma en etiquetas, precio y progreso (identidad del idioma)
    <article
      id={`course-${course.id}`} // [Caso F]: ancla → tras iniciar sesión se vuelve a ESTA card
      className="group tint-card scroll-mt-20"
      style={levelTint(course.category)} // `category` = nivel MCER del curso (A1–C2)
    >
      <Link href={href} className="block focus-visible:outline-none" aria-label={fmt(t.card.view, { title: course.title })}>
        <Thumbnail
          code={course.icon || course.group}
          lab={course.lab}
          locked={locked}
          languageName={languageName}
          levelLabel={fmt(t.card.level, { level: course.category })}
          levelTitle={fmt(t.card.levelTitle, { level: course.category })}
          lockedLabel={t.card.locked}
        />
      </Link>

      <div className="p-3.5">
        {/* Categoría (idioma) + tags */}
        <div className="mb-1.5 flex flex-wrap gap-1">
          <CourseBadge text={languageName} color={color} size="sm" />
          {course.tags.slice(0, 3).map((tag) => (
            <CourseBadge key={tag} text={tag} color={color} size="sm" />
          ))}
        </div>

        {/* Título */}
        <Link href={href} className="block focus-visible:outline-none">
          <h3 className="title-card mb-1 line-clamp-2 text-foreground transition-colors group-hover:text-primary">
            {course.title}
          </h3>
        </Link>

        {/* Instructor ★ rating • estudiantes — mismos datos que el original | `toLocaleString` (ECMA-402): separador de miles del idioma */}
        <p className="mb-2 type-meta text-muted-foreground">
          {course.instructor}&nbsp; ★ {course.rating.toFixed(1)} • {course.studentsCount.toLocaleString(INTL_LOCALE[locale])} {t.card.students}
        </p>

        {/* Precio (Client Component: botón "Aplicar" ProBono) */}
        <CoursePrice
          price={course.price}
          originalPrice={course.originalPrice}
          isFree={course.isFree}
          tokens={course.tokens}
          discountPercent={course.discountPercent}
          isProBono={course.isProBono}
          currency={course.currency}
          color={color}
        />

        {/* Barra de progreso | role="progressbar" + aria-valuenow → accesible */}
        <div
          className="mt-1 h-1.5 overflow-hidden rounded-full"
          style={{ background: `${color}22` }}
          role="progressbar"
          aria-valuenow={course.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={fmt(t.card.progress, { pct: course.progress })}
        >
          <div className="h-full rounded-full transition-[width] duration-1000" style={{ width: `${course.progress}%`, background: color }} />
        </div>

        {/* CTA dinámica + Lab + reacciones (Client Component con Optimistic UI) */}
        <CourseActions
          courseId={course.id}
          progress={course.progress}
          isFree={course.isFree}
          hasAccess={course.hasAccess}
          color={color}
          lab={course.lab}
          engagement={{ isFavorite: course.isFavorite, reaction: course.reaction, likesCount: course.likesCount, lovesCount: course.lovesCount }} // [Caso F]: ⭐ + 👍/❤️ + conteos
          primaryHref={href}
          variant="card"
          purchase={{ title: course.title, price: course.price, currency: course.currency }} // [Carrito]: datos para "Comprar"
        />
      </div>
    </article>
  );
}

// ── Thumbnail ──
interface ThumbnailProps {
  code: string; // Emoji/icono del curso o código ISO del idioma (EN, FR…) en el recuadro del icono
  lab: string | null; // Laboratorio asociado (chip)
  locked: boolean; // Curso bloqueado (de pago y sin comprar)
  languageName: string; // Nombre traducido del idioma (chip)
  levelLabel: string; // Texto traducido del chip ("Nivel B1")
  levelTitle: string; // Tooltip traducido ("Nivel MCER B1")
  lockedLabel: string; // Texto del candado
}

// [Thumbnail · 2026-11-18]: cabecera teñida (tint-card-head) en vez de la miniatura con marca de agua → mismo diseño que las tarjetas de Exámenes, Recursos y Actividades
// [Patrón]: subcomponente presentacional privado del Compound CourseCard | [Paradigma]: Funcional + Declarativo | [A11y]: el nivel y el candado van en texto, no solo en color
function Thumbnail({ code, lab, locked, languageName, levelLabel, levelTitle, lockedLabel }: ThumbnailProps) {
  return (
    <div className="tint-card-head">
      {/* [Diseño 38 · 2026-11-22]: chips SOBRE la portada (arriba) y el icono grande al centro → misma estructura que el resto de tarjetas */}
      <div className="tint-card-chips justify-start">
        <span className="tint-chip">{languageName}</span>
        <span className="tint-chip" title={levelTitle}>
          <GraduationCap aria-hidden className="size-3" /> {levelLabel}
        </span>
        {lab && <span className="tint-chip">{lab}</span>}
        {/* [Candado]: curso de pago sin comprar → chip con texto (no un velo que apague la tarjeta) */}
        {locked && (
          <span className="tint-chip">
            <Lock aria-hidden className="size-3" /> {lockedLabel}
          </span>
        )}
      </div>
      {/* [Icono]: emoji del curso o código del idioma | decorativo (el idioma va en el chip) */}
      <span aria-hidden className="tint-card-icon font-mono text-2xl font-extrabold">
        {code}
      </span>
    </div>
  );
}
