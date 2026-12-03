import type { Routes } from '@angular/router';
import { roleGuard } from '@core/auth/role.guard';
import { AssessmentFacade } from './application/assessment.facade';
import { LevelExamFacade } from './application/level-exam.facade'; // [2026-11-26]: convocatoria de nivel
import { AssessmentRepository } from './domain/assessment.repository.port';
import { AssessmentHttpRepository } from './infrastructure/assessment.http-repository';
// [Rutas Assessment · 2026-11-22]: /evaluacion — cualquier rol con sesión (el estudiante escribe; docente y admin además crean tareas y revisan) | [Patrón]: Composition Root por funcionalidad + Lazy Loading | [Principio]: DIP

export const ASSESSMENT_ROUTES: Routes = [
  {
    path: '',
    providers: [{ provide: AssessmentRepository, useClass: AssessmentHttpRepository }, AssessmentFacade, LevelExamFacade], // Puerto → adaptador + fachadas
    children: [
      // [2026-11-26 · RF-154/155/159/161 · pedido del usuario «¿para qué esta sección?»]: /evaluacion = convocatoria del examen de nivel (4 destrezas) a la que llevan las tarjetas «Examen Nivel»
      { path: '', canActivate: [roleGuard()], title: 'Examen de nivel · Aula de Idiomas', loadComponent: () => import('./presentation/pages/level-exam.page') },
      // [2026-11-26]: consignas de las 4 destrezas + revisión de Writing/Speaking → solo docente/admin (se llega desde Gestión → Exámenes)
      { path: 'gestion', canActivate: [roleGuard('TEACHER', 'ADMIN')], title: 'Consignas del examen de nivel · Aula de Idiomas', loadComponent: () => import('./presentation/pages/assessment.page') },
    ],
  },
];
