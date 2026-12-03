import { apiFetch } from "./api-client";
import { getCurrentAccessToken } from "./auth";
import {
  LANGUAGE_GROUPS,
  type CourseResponse,
  type PaginatedCoursesResponse,
  type CourseFilterInput,
  type LanguageGroup,
} from "@/types/courses";
// [Wrapper API Courses]: facade server-side hacia NestJS /courses | [Patrón]: Facade + Adapter | [Principio]: SRP + DRY | [Paradigma]: Funcional

// [Helper bearer]: lee cookie httpOnly y la pasa al backend | [Principio]: SSOT
async function withBearer(): Promise<string | undefined> {
  const token = await getCurrentAccessToken();
  return token ?? undefined;
}

// [GET /courses]: listado paginado con filtros | [Patrón]: Facade
export async function listCourses(
  filter: CourseFilterInput = {},
): Promise<PaginatedCoursesResponse> {
  const qs = new URLSearchParams();
  if (filter.group) qs.set("group", filter.group);
  if (filter.category) qs.set("category", filter.category);
  if (filter.eje) qs.set("eje", String(filter.eje));
  if (filter.search) qs.set("search", filter.search);
  if (filter.isProBono !== undefined) qs.set("isProBono", String(filter.isProBono));
  if (filter.page) qs.set("page", String(filter.page));
  if (filter.limit) qs.set("limit", String(filter.limit));
  const q = qs.toString();
  return apiFetch<PaginatedCoursesResponse>(`/courses${q ? `?${q}` : ""}`, {
    bearer: await withBearer(),
  });
}

// [Cursos públicos por idioma · 2026-11-19]: total + primeros cursos publicados de cada grupo → tarjetas con carrusel de la landing | [Patrón]: Facade + Graceful Degradation | [Principio]: SRP
// `Promise.allSettled` (ES2020): un idioma que falle no tumba la página → ese idioma sale sin conteo ni carrusel | sin `bearer`: GET /courses es @Public() (solo publicados)
export interface GroupCourses {
  total: number;
  courses: PaginatedCoursesResponse["data"];
}
export async function publishedByGroup(limit = 10): Promise<Partial<Record<LanguageGroup, GroupCourses>>> {
  const results = await Promise.allSettled(LANGUAGE_GROUPS.map((group) => apiFetch<PaginatedCoursesResponse>(`/courses?group=${group}&limit=${limit}`)));
  // `Object.fromEntries` + `flatMap` (ES2019): [grupo, { total, cursos }] solo de las respuestas exitosas
  return Object.fromEntries(
    results.flatMap((r, i) => (r.status === "fulfilled" ? [[LANGUAGE_GROUPS[i], { total: r.value.total, courses: r.value.data }]] : [])),
  );
}

// [GET /courses/:idOrSlug]: detalle | [Patrón]: Facade
export async function getCourse(idOrSlug: string): Promise<CourseResponse> {
  return apiFetch<CourseResponse>(`/courses/${encodeURIComponent(idOrSlug)}`, {
    bearer: await withBearer(),
  });
}

// [GET /me/favorites · Caso F · 2026-11-13]: «Mis favoritos» del usuario (paginado en el servidor) | [Patrón]: Facade | lectura SSR con el token de la cookie
// [2026-11-16]: `kind` = ⭐ guardados (por defecto) · 👍 like · ❤️ love → el usuario ve dónde quedó cada valoración
export async function getMyFavorites(page = 1, limit = 12, kind: "favorite" | "like" | "love" = "favorite"): Promise<PaginatedCoursesResponse> {
  return apiFetch<PaginatedCoursesResponse>(`/me/favorites?page=${page}&limit=${limit}&kind=${kind}`, { bearer: await withBearer() });
}

// ───────────────────────── GESTIÓN (ADMIN · docente dueño, 2026-10-27) ─────────────────────────

// [Input alta admin]: alinea con backend CreateCourseDto | [Principio]: SSOT
export interface CreateCourseInput {
  title: string;
  slug: string;
  shortDescription: string;
  description?: string | null;
  content?: string | null; // [2026-10-24]: contenido Markdown del curso (columna `text`, sin MaxLength en el DTO)
  category: import("@/types/courses").CourseCategory;
  group?: import("@/types/courses").CourseGroup; // [Idioma del curso]: el backend lo acepta (ACTIVE_COURSE_GROUPS) y es clave para el filtro del catálogo
  instructor: string;
  instructorTitle?: string | null;
  color?: string;
  icon?: string;
  tags?: string[];
  eje?: number;
  lab?: string | null;
  price?: number;
  originalPrice?: number | null;
  currency?: string;
  durationHours?: number;
  level?: string;
  rating?: number;
  studentsCount?: number;
  modality?: string;
  isProBono?: boolean;
  isPublished?: boolean;
}

export type UpdateCourseInput = Partial<CreateCourseInput>;

// [GET /courses/admin]: listado admin (incluye borradores) | [Patrón]: Facade
export async function listCoursesAdmin(
  filter: CourseFilterInput = {},
): Promise<PaginatedCoursesResponse> {
  const qs = new URLSearchParams();
  if (filter.group) qs.set("group", filter.group);
  if (filter.category) qs.set("category", filter.category);
  if (filter.eje) qs.set("eje", String(filter.eje));
  if (filter.search) qs.set("search", filter.search);
  if (filter.isProBono !== undefined) qs.set("isProBono", String(filter.isProBono));
  if (filter.page) qs.set("page", String(filter.page));
  if (filter.limit) qs.set("limit", String(filter.limit));
  if (filter.isPublished) qs.set("isPublished", filter.isPublished); // [2026-10-30]: filtro «Estado» de Gestión → Cursos
  const q = qs.toString();
  return apiFetch<PaginatedCoursesResponse>(`/courses/admin${q ? `?${q}` : ""}`, {
    bearer: await withBearer(),
  });
}

// [POST /courses]: crear curso (TEACHER+; queda como dueño) | [Patrón]: Command
export async function createCourse(input: CreateCourseInput): Promise<CourseResponse> {
  return apiFetch<CourseResponse>(`/courses`, {
    method: "POST",
    body: input,
    bearer: await withBearer(),
  });
}

// [PATCH /courses/:id]: editar curso (ADMIN o docente dueño) | [Patrón]: Command
export async function updateCourse(
  id: string,
  patch: UpdateCourseInput,
): Promise<CourseResponse> {
  return apiFetch<CourseResponse>(`/courses/${id}`, {
    method: "PATCH",
    body: patch,
    bearer: await withBearer(),
  });
}

// [DELETE /courses/:id]: baja dura (ADMIN o docente dueño) | [Patrón]: Command
export async function deleteCourse(id: string): Promise<{ deleted: true; id: string }> {
  return apiFetch<{ deleted: true; id: string }>(`/courses/${id}`, {
    method: "DELETE",
    bearer: await withBearer(),
  });
}

// [PATCH /courses/:id/publish]: activar/desactivar (ADMIN o docente dueño — baja blanda) | [Patrón]: Command
export async function setCoursePublished(
  id: string,
  isPublished: boolean,
): Promise<CourseResponse> {
  return apiFetch<CourseResponse>(`/courses/${id}/publish`, {
    method: "PATCH",
    body: { isPublished },
    bearer: await withBearer(),
  });
}

// [GET /courses/:id/materials]: videos y PDF del curso (Server Components) | [Patrón]: Facade
export async function listCourseMaterials(courseId: string): Promise<import("@/types/courses").CourseMaterial[]> {
  return apiFetch(`/courses/${encodeURIComponent(courseId)}/materials`, { bearer: await withBearer() });
}

// [POST /courses/:id/purchase]: compra (simulada) o inscripción → desbloquea el material | [Patrón]: Command
export async function purchaseCourse(courseId: string): Promise<{ courseId: string; hasAccess: true; purchasedAt: string }> {
  return apiFetch(`/courses/${encodeURIComponent(courseId)}/purchase`, { method: "POST", body: {}, bearer: await withBearer() });
}

// [POST /courses/:id/materials/:mid/complete]: marca un material como visto → progreso recalculado en el backend | [Patrón]: Command
export async function completeMaterial(courseId: string, materialId: string): Promise<{ completedMaterialIds: string[]; progress: number }> {
  return apiFetch(`/courses/${encodeURIComponent(courseId)}/materials/${encodeURIComponent(materialId)}/complete`, { method: "POST", body: {}, bearer: await withBearer() });
}

// [completeTopic · 2026-10-25]: subtema del temario estudiado (o desmarcado) → { completedTopics, progress }
export async function completeTopic(courseId: string, topic: string, done: boolean): Promise<{ completedTopics: string[]; progress: number }> {
  return apiFetch(`/courses/${encodeURIComponent(courseId)}/materials/topics/complete`, { method: "POST", body: { topic, done }, bearer: await withBearer() });
}

// [catalogSummary · 2026-11-19]: cifras públicas de la landing (niveles MCER y planes) calculadas de los cursos PUBLICADOS de la BD | [Patrón]: Facade + Graceful Degradation
// `isFree`/`price`/`currency`/`category` de cada curso → cursos por nivel, gratuitos, de pago y precio mínimo · sin backend → `null` (la landing pinta solo textos)
// ponytail: una página de 100 (máximo del DTO); con más de 100 cursos publicados, añadir un endpoint de agregados en NestJS
export interface CatalogSummary {
  byLevel: Record<string, number>;
  free: number;
  paid: number;
  minPrice: { amount: number; currency: string } | null;
}
export async function catalogSummary(): Promise<CatalogSummary | null> {
  try {
    const { data } = await apiFetch<PaginatedCoursesResponse>("/courses?limit=100");
    const paid = data.filter((c) => !c.isFree && Number(c.price) > 0);
    const cheapest = paid.reduce<(typeof paid)[number] | null>((m, c) => (!m || Number(c.price) < Number(m.price) ? c : m), null);
    return {
      byLevel: data.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.category]: (acc[c.category] ?? 0) + 1 }), {}),
      free: data.length - paid.length,
      paid: paid.length,
      minPrice: cheapest ? { amount: Number(cheapest.price), currency: cheapest.currency } : null,
    };
  } catch {
    return null;
  }
}
