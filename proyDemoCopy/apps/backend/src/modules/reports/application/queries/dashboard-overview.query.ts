import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  QUIZ_REPOSITORY,
  type IQuizRepository,
} from '../../../quiz/domain/interfaces/quiz.repository.interface';
import { toExamStats } from '../../../quiz/domain/exam-stats'; // [Reutilizar]: misma métrica de exámenes que Gestión → Exámenes
import {
  growth,
  toLevels,
  toWeekdays,
  type DashboardOverview,
} from '../../domain/dashboard-overview';
// [DashboardOverviewQuery · 2026-11-19]: resumen institucional del panel de Reportes (diseño docs/02) — KPIs, actividad semanal, distribución MCER, últimos usuarios y contenido pendiente
// [Patrón]: Query (CQRS ligero) + Read Model + Aggregator | [Principio]: SRP + DRY (exámenes vía el puerto de Quiz) | [Paradigma]: POO + async/await
// `@InjectDataSource` (NestJS/TypeORM): lecturas agregadas en SQL (COUNT FILTER, date_trunc) → una consulta por bloque, sin cargar entidades
// ponytail: lee tablas de otros módulos (users, courses, payments…) en modo solo-lectura; si crecen las reglas, pasar a puertos por módulo

export const USER_PAGE_SIZES = [5, 10, 25, 50] as const; // [2026-11-23]: lista blanca del select «Mostrando N de M usuarios»
const PENDING_ITEMS = 3;

@Injectable()
export class DashboardOverviewQuery {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @Inject(QUIZ_REPOSITORY) private readonly quizzes: IQuizRepository,
  ) {}

  // [execute]: `days` = ventana de la gráfica de actividad (7 · 30 · 90) | parámetros enlazados ($1) → sin inyección SQL
  // [2026-11-23]: `usersPage`/`usersLimit` → paginación de «Últimos usuarios registrados y activos» (LIMIT/OFFSET enlazados)
  async execute(
    days: number,
    usersPage = 1,
    usersLimit: number = USER_PAGE_SIZES[0],
  ): Promise<DashboardOverview> {
    // `Promise.all` (ES2015): todos los bloques en paralelo
    const [
      students,
      courses,
      revenue,
      activity,
      levels,
      latestUsers,
      pending,
      pendingTotal,
      exams,
    ] = await Promise.all([
      this
        .one(`SELECT COUNT(*) FILTER (WHERE role = 'USER' AND is_active) AS now,
                       COUNT(*) FILTER (WHERE role = 'USER' AND is_active AND created_at < date_trunc('month', now())) AS prev
                FROM users`),
      this.one(`SELECT COUNT(*) FILTER (WHERE is_published) AS published,
                       COUNT(*) FILTER (WHERE is_published AND created_at >= date_trunc('month', now())) AS new
                FROM courses`),
      // [Facturación]: pagos cobrados (menos reembolsos) del mes y del anterior en la moneda con más ingresos
      this.one(`SELECT currency,
                       COALESCE(SUM(amount_minor - refunded_minor) FILTER (WHERE created_at >= date_trunc('month', now())), 0) AS cur,
                       COALESCE(SUM(amount_minor - refunded_minor) FILTER (WHERE created_at >= date_trunc('month', now()) - interval '1 month' AND created_at < date_trunc('month', now())), 0) AS prev
                FROM payments WHERE status IN ('succeeded', 'partially_refunded')
                GROUP BY currency ORDER BY cur DESC LIMIT 1`),
      // [Actividad]: intentos de examen terminados + respuestas de práctica por día ISO de la semana (1 = lunes) | `extract(isodow …)` (PostgreSQL)
      // [2026-11-23]: + horas de estudio = duración de las sesiones terminadas (`extract(epoch …)` en segundos → /3600) + certificados emitidos (`issued_at`)
      // ponytail: «horas» solo mide sesiones de examen/juego (started_at → completed_at, tope 3 h por sesión); lecturas sin sesión no suman tiempo
      this.ds.query<
        {
          day: number;
          quizzes: number;
          practice: number;
          hours: number;
          certificates: number;
        }[]
      >(
        `SELECT extract(isodow FROM t.at)::int AS day,
                COUNT(*) FILTER (WHERE t.k = 'q') AS quizzes,
                COUNT(*) FILTER (WHERE t.k = 'p') AS practice,
                COALESCE(SUM(t.secs) FILTER (WHERE t.k = 'q'), 0) / 3600.0 AS hours,
                COUNT(*) FILTER (WHERE t.k = 'c') AS certificates
         FROM (SELECT completed_at AS at, 'q' AS k, LEAST(extract(epoch FROM completed_at - started_at), 10800) AS secs
                 FROM quiz_sessions WHERE completed_at >= now() - make_interval(days => $1)
               UNION ALL
               SELECT created_at, 'p', 0 FROM practice_attempts WHERE created_at >= now() - make_interval(days => $1)
               UNION ALL
               SELECT issued_at, 'c', 0 FROM certificates WHERE issued_at >= now() - make_interval(days => $1)) t
         GROUP BY 1`,
        [days],
      ),
      // [MCER]: alumnos distintos inscritos por nivel del curso (columna category = A1…C2)
      this.ds.query<{ level: string; students: number }[]>(
        `SELECT c.category::text AS level, COUNT(DISTINCT e.user_id)::int AS students
         FROM course_enrollments e JOIN courses c ON c.id = e.course_id GROUP BY 1`,
      ),
      // [Últimos usuarios]: último acceso = sesión de login más reciente (o el alta) · cohorte = último curso inscrito
      // [2026-11-23]: `LEFT JOIN LATERAL` (PostgreSQL) → del último curso inscrito salen cohorte, idioma (category_group) y nivel MCER (category) en una subconsulta
      this.ds.query<DashboardOverview['latestUsers']>(
        `SELECT u.id, u.first_name || ' ' || u.last_name AS name, u.email, u.role::text AS role, u.is_active AS "isActive",
                COALESCE(MAX(s.created_at), u.created_at) AS "lastAccess",
                lc.category || ' · ' || lc.title AS cohort, lc.category_group AS language, lc.category AS level
         FROM users u LEFT JOIN auth_sessions s ON s.user_id = u.id
         LEFT JOIN LATERAL (SELECT c.category::text AS category, c.category_group::text AS category_group, c.title
                            FROM course_enrollments e JOIN courses c ON c.id = e.course_id
                            WHERE e.user_id = u.id ORDER BY e.created_at DESC LIMIT 1) lc ON true
         GROUP BY u.id, lc.category, lc.category_group, lc.title ORDER BY "lastAccess" DESC LIMIT $1 OFFSET $2`,
        [usersLimit, (usersPage - 1) * usersLimit],
      ),
      // [Pendiente de revisión]: cursos en borrador (los más recientes)
      this.ds.query<DashboardOverview['pendingReview']['items']>(
        `SELECT id, title, instructor AS author, category::text AS level, created_at AS "createdAt"
         FROM courses WHERE NOT is_published ORDER BY updated_at DESC LIMIT $1`,
        [PENDING_ITEMS],
      ),
      this.one(`SELECT COUNT(*) AS n FROM courses WHERE NOT is_published`),
      this.quizzes.examStatsRaw().then(toExamStats),
    ]);
    // [2026-11-23 · Dashboard admin]: bloques extra en un segundo `Promise.all` (la inferencia de tuplas de TS se pierde con >10 promesas mezcladas)
    const [usersTotal, languages, certs, latestCourse] = await Promise.all([
      this.one(`SELECT COUNT(*) AS n FROM users`),
      // [Idiomas monitoreados · 2026-11-23]: grupos de idioma con cursos publicados
      this.ds.query<{ g: string }[]>(
        `SELECT DISTINCT category_group::text AS g FROM courses WHERE is_published ORDER BY 1`,
      ),
      // [Destacados · 2026-11-23]: certificados emitidos en la ventana + el nivel MCER más certificado (`days` ya viene de la lista blanca 7·30·90)
      this.one(`SELECT COUNT(*) AS n,
                       (SELECT cefr_level FROM certificates WHERE issued_at >= now() - make_interval(days => ${days}) AND cefr_level IS NOT NULL
                        GROUP BY 1 ORDER BY COUNT(*) DESC LIMIT 1) AS top
                FROM certificates WHERE issued_at >= now() - make_interval(days => ${days})`),
      // [Destacados]: último curso publicado
      this.one(
        `SELECT title, category::text AS level, category_group::text AS language FROM courses WHERE is_published ORDER BY created_at DESC LIMIT 1`,
      ),
    ]);

    const n = (v: unknown) => Number(v ?? 0); // COUNT/SUM de PostgreSQL llegan como texto → `Number` (JS)
    return {
      kpis: {
        activeStudents: n(students?.now),
        studentsGrowth: growth(n(students?.now), n(students?.prev)),
        publishedCourses: n(courses?.published),
        newCoursesMonth: n(courses?.new),
        examsToday: exams.gradedToday,
        examsDelta: exams.deltaVsYesterday,
        examsPassRate: exams.passRateToday,
        // ponytail: asume 2 decimales en `amount_minor` (como Stripe/Mercado Pago con COP/USD/EUR); monedas de 0 o 3 decimales necesitarían tabla ISO 4217
        revenueMonth: revenue
          ? { amount: n(revenue.cur) / 100, currency: String(revenue.currency) }
          : null,
        revenueGrowth: revenue ? growth(n(revenue.cur), n(revenue.prev)) : null,
      },
      activity: toWeekdays(activity),
      levels: toLevels(levels),
      latestUsers: latestUsers.map((u) => ({
        ...u,
        lastAccess: new Date(u.lastAccess).toISOString(),
      })),
      usersTotal: n(usersTotal?.n),
      languages: languages.map((l) => l.g),
      highlights: {
        certificates: n(certs?.n),
        topCertLevel: (certs?.top as string | null) ?? null,
        latestCourse: latestCourse
          ? {
              title: String(latestCourse.title),
              level: String(latestCourse.level),
              language: String(latestCourse.language),
            }
          : null,
      },
      pendingReview: {
        total: n(pendingTotal?.n),
        items: pending.map((p) => ({
          ...p,
          createdAt: new Date(p.createdAt).toISOString(),
        })),
      },
    };
  }

  // [one]: primera fila o undefined | `DataSource.query` (TypeORM) devuelve filas crudas
  private async one(sql: string): Promise<Record<string, unknown> | undefined> {
    const rows = await this.ds.query<Record<string, unknown>[]>(sql); // `query<T>` (TypeORM): tipa las filas crudas
    return rows[0];
  }
}
