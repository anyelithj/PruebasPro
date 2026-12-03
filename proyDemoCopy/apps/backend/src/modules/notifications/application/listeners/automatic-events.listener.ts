import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EXAM_PASSED_EVENT, type ExamPassedEvent } from '../../../quiz/domain/events/exam-passed.event';
import { COURSE_COMPLETED_EVENT, type CourseCompletedEvent } from '../../../courses/domain/events/course-completed.event';
import { LEVEL_CERTIFIED_EVENT, type LevelCertifiedEvent } from '../../../assessment/domain/events/level-certified.event';
import { SCORE_VALIDATED_EVENT, type ScoreValidatedEvent } from '../../../assessment/domain/events/score-validated.event';
import { PublishNotificationUseCase, type PublishNotificationInput } from '../use-cases/publish-notification.use-case';
import { QUIZ_PUBLISHED_EVENT, type QuizPublishedEvent } from '../../../quiz/domain/events/quiz-published.event';
import { SendAnnouncementUseCase } from '../use-cases/send-announcement.use-case';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Role } from '../../../users/domain/value-objects/role.vo';
// [AutomaticEventsListener · 2026-11-26 · módulo «Notificaciones automáticas»]: eventos de dominio de otros módulos → aviso al alumno
//   (examen aprobado · curso completado · nota validada por el docente · certificado de nivel) · el texto, el correo y si se envía los decide
//   la regla del ADMIN (Gestión → Notificaciones automáticas) dentro de PublishNotification
// [Patrón]: Observer (Async Subscriber) | [Principio]: OCP (un evento nuevo = un handler) + bajo acoplamiento | [Paradigma]: Event-Driven

const SKILL_ES: Readonly<Record<string, string>> = { writing: 'Writing', speaking: 'Speaking', reading: 'Reading', listening: 'Listening' };

@Injectable()
export class AutomaticEventsListener {
  private readonly logger = new Logger(AutomaticEventsListener.name);

  constructor(
    private readonly publish: PublishNotificationUseCase,
    private readonly announcements: SendAnnouncementUseCase, // [2026-11-26]: reutiliza `activeIds` (estudiantes activos) | DRY
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  // [examPublished · 2026-11-26]: examen final → inscritos en su curso · nivel o práctica → estudiantes activos (rol USER)
  //   ponytail: un aviso por destinatario en serie (como los avisos manuales); a una cola Bull si el padrón crece
  @OnEvent(QUIZ_PUBLISHED_EVENT, { async: true })
  async examPublished(e: QuizPublishedEvent): Promise<void> {
    // Fail-soft: si no se pueden leer los destinatarios, se registra y el examen queda publicado igual
    const ids: string[] = await (e.courseId
      ? (this.db.query(`SELECT DISTINCT user_id FROM course_enrollments WHERE course_id = $1`, [e.courseId]) as Promise<Array<{ user_id: string }>>).then((rows) => rows.map((r) => r.user_id))
      : this.announcements.activeIds(Role.USER)
    ).catch((err: unknown) => {
      this.logger.warn(`Destinatarios de «${e.title}» no disponibles: ${err instanceof Error ? err.message : String(err)}`);
      return [] as string[];
    });
    // `for...of` + `await` (ES2018): secuencial → no satura el pool de PostgreSQL
    for (const userId of ids) await this.send({ userId, event: 'exam.published', vars: { title: e.title }, href: '/quiz' });
  }

  // [send]: fail-soft → un aviso perdido nunca rompe la operación que lo originó (se registra en el log)
  private async send(input: PublishNotificationInput): Promise<void> {
    await this.publish.execute(input).catch((err: unknown) => this.logger.warn(`Aviso «${input.event}» no enviado: ${err instanceof Error ? err.message : String(err)}`));
  }

  // `@OnEvent(..., { async: true })` (NestJS): no bloquea al productor
  @OnEvent(EXAM_PASSED_EVENT, { async: true })
  examPassed(e: ExamPassedEvent): Promise<void> {
    return this.send({ userId: e.userId, event: 'exam.passed', vars: { percent: Math.round(e.percent) }, href: e.courseId ? `/courses/${e.courseId}` : '/quiz' });
  }

  @OnEvent(COURSE_COMPLETED_EVENT, { async: true })
  courseCompleted(e: CourseCompletedEvent): Promise<void> {
    return this.send({ userId: e.userId, event: 'course.completed', href: `/courses/${e.courseId}` });
  }

  @OnEvent(SCORE_VALIDATED_EVENT, { async: true })
  scoreValidated(e: ScoreValidatedEvent): Promise<void> {
    return this.send({ userId: e.userId, event: 'assessment.validated', vars: { skill: SKILL_ES[e.skill] ?? e.skill, ead: e.ead ?? '—', note: e.note ? `Motivo del ajuste: ${e.note}` : '' }, href: '/evaluacion' });
  }

  @OnEvent(LEVEL_CERTIFIED_EVENT, { async: true })
  levelCertified(e: LevelCertifiedEvent): Promise<void> {
    return this.send({ userId: e.userId, event: 'level.certified', vars: { level: e.level, ead: Math.round(e.globalEad) }, href: '/certificados' });
  }
}
