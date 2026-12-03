import { http, HttpResponse } from 'msw';
// [Handlers msw]: respuestas por defecto de /api/* (BFF de Next.js) para las pruebas — con el envelope de NestJS donde lo hay | [Patrón]: Test Double (Fake server) | [Principio]: DRY (las specs solo sobrescriben lo que cambian)
// [Tecnología]: msw 2 (`http.get/post`, `HttpResponse.json`)

export const API = 'http://localhost/api'; // Base absoluta: fetch de Node no admite rutas relativas

// [envelope]: forma del TransformInterceptor de NestJS → prueba también el envelopeInterceptor
export const envelope = <T>(data: T) => ({ statusCode: 200, data, meta: { timestamp: new Date(0).toISOString(), path: '' } });

export const handlers = [
  http.get(`${API}/auth/me`, () => HttpResponse.json({ user: { id: 'u1', email: 'ana@aula.test', role: 'ADMIN', firstName: 'Ana' } })),
  http.get(`${API}/notifications/me`, () =>
    HttpResponse.json(
      envelope({
        items: [{ id: 'n1', title: 'Hola', body: 'Bienvenida', isRead: false, createdAt: '2026-10-15T10:00:00Z', payload: { href: '/tutor' } }],
        unread: 1,
      }),
    ),
  ),
  http.patch(`${API}/notifications/:id/read`, () => HttpResponse.json(envelope({ updated: 1 }))),
  http.patch(`${API}/notifications/me/read`, () => HttpResponse.json(envelope({ updated: 1 }))),
  // [RF-152]: borrar leídas, borrar una y aviso del ADMIN (rutas estáticas antes de :id, igual que NestJS)
  http.delete(`${API}/notifications/me/read`, () => HttpResponse.json(envelope({ deleted: 1 }))),
  http.delete(`${API}/notifications/:id`, () => HttpResponse.json(envelope({ deleted: 1 }))),
  http.post(`${API}/notifications`, () => HttpResponse.json(envelope({ sent: 3 }))),
  // [RF-152]: buscador de destinatarios (GET /users?search=) — un activo y un inactivo (el inactivo no debe aparecer)
  http.get(`${API}/users`, () =>
    HttpResponse.json(
      envelope({
        data: [
          { id: '0b6e3c1e-8f7a-4d8e-9a43-1d2c3b4a5f60', email: 'ana@aula.test', firstName: 'Ana', lastName: 'Ruiz', role: 'USER', isActive: true },
          { id: '1c7f4d2f-9a8b-4e9f-8b54-2e3d4c5b6a71', email: 'bea@aula.test', firstName: 'Bea', lastName: null, role: 'USER', isActive: false },
        ],
        total: 2,
        page: 1,
        limit: 8,
      }),
    ),
  ),
  http.get(`${API}/reports/export/me`, () => HttpResponse.json(envelope([]))),
  // [Sprint 10.3]: palabras marcadas del diccionario (cualquier texto con <aula-word-lookup> las pide para resaltarlas)
  http.get(`${API}/vocabulary/words`, () => HttpResponse.json(envelope([]))),
  // [2026-10-24]: dominios de letras/streaming del asistente de canciones (GET /music/link-rules) — espejo reducido de NestJS music/domain/media-links.ts
  http.get(`${API}/music/link-rules`, () =>
    HttpResponse.json(envelope({ lyricsHosts: ['letras.com', 'genius.com'], streamingHosts: ['youtube.com', 'youtu.be'] })),
  ),
];
