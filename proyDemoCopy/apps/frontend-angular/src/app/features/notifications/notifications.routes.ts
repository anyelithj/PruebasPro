import type { Routes } from '@angular/router';
import { roleGuard } from '@core/auth/role.guard';
import { NOTIFICATIONS_PROVIDERS } from './notifications.providers';
// [Rutas Notifications]: /notificaciones (bandeja, cualquier rol) + /notificaciones/enviar (solo ADMIN · RF-152) — lazy + providers compartidos (puerto → repositorio HTTP) | [Patrón]: Composition Root por funcionalidad | [Principio]: DIP + Lazy Loading + mínimo privilegio

export const NOTIFICATIONS_ROUTES: Routes = [
  {
    path: '',
    providers: NOTIFICATIONS_PROVIDERS, // Un solo cableado para las dos pantallas hijas
    children: [
      {
        path: '',
        canActivate: [roleGuard()],
        title: 'Notificaciones · Aula de Idiomas',
        loadComponent: () => import('./presentation/pages/notifications.page'),
      },
      {
        path: 'enviar',
        canActivate: [roleGuard('ADMIN')], // [UX]: un no-admin vuelve al panel; NestJS exige @Roles(ADMIN) igualmente
        title: 'Crear notificación · Aula de Idiomas',
        loadComponent: () => import('./presentation/pages/send-notification.page'),
      },
    ],
  },
];
