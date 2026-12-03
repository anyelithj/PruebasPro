# Prompt de diseño de interfaces — «Aula de Idiomas»

> ## ⚠️ ORDEN DE PRIORIDAD (OBLIGATORIO)
>
> | Prioridad | Fase | Qué se diseña |
> |---|---|---|
> | **1** | **DESKTOP 1440 · TEMA CLARO · PANEL ADMIN (Gestión) · ROL ADMINISTRADOR** | Base de diseño + Gestión completa (Usuarios → Cursos → Exámenes → Certificados → Recursos → Actividades) |
> | **2** | **LANDING PAGE** | Solo cuando la fase 1 esté terminada |
> | **3** | **ROL ADMINISTRADOR** (resto del aside) | Después de la landing |
> | **4** | **ROL ESTUDIANTE** | Después del administrador |
> | **5** | **ROL DOCENTE** | Al final |
>
> **Solo desktop 1440 × 1024 y solo tema CLARO.** Móvil y otros temas NO se diseñan en estas fases.
> **Una sección completa antes de pasar a la siguiente** (todas sus interfaces y sus alertas).
> **Sin modales** para crear, editar, ver detalle, listar ni borrador: son **páginas**. **Modales SOLO para las alertas.**

> **Cómo usarlo:** pega los prompts **en orden y uno por uno** (PROMPT 1 → 5). Cada uno es directo y completo.
> Revisión 2026-11-19 (4.ª) · versiones anteriores en `promptInterfaces.BACKUP_*.md`.

---

## PROMPT 1 — Base de diseño + PANEL ADMIN (Gestión) · desktop · claro

```text
Actúa como diseñador UI/UX senior de dashboards LMS (Figma, Atomic Design, WCAG 2.1 AA).

REGLAS (cúmplelas todas)
1. NO HAGAS PREGUNTAS. Ejecuta todo de principio a fin.
2. Diseña SOLO lo que pide este prompt. No agregues pantallas, secciones, botones ni funciones que no estén aquí, en el aside o en el navbar.
3. Desktop 1440 × 1024, rejilla 12 columnas, márgenes 32 px, gutter 24 px. Tema CLARO únicamente.
4. Diseño UNIFORME y ESTÁNDAR: todas las secciones usan las mismas plantillas, el mismo aside, el mismo navbar, las mismas tablas, formularios y alertas. Nada cambia de una sección a otra salvo los campos.
5. Sigue el ORDEN y el CONSECUTIVO del aside. Termina una sección completa (todas sus interfaces y alertas) antes de pasar a la siguiente.
6. NADA DE MODALES para Listar, Crear, Editar, Ver detalle ni Borrador: son páginas completas dentro del shell. Los modales se usan SOLO para las alertas.
7. Nombres sencillos de frame: «N · Listar cursos», «N · Crear curso», «N · Borrador de registro del curso», «N · Editar curso», «N · Ver detalle de curso», «N · Alerta de curso creado», «N · Alerta de curso actualizado», «N · Alerta de curso publicado», «N · Alerta de curso eliminado».

PROYECTO: «Aula de Idiomas», plataforma para aprender 7 idiomas (inglés, francés, alemán, español, portugués, chino y ruso) por niveles MCER A1–C2. Interfaz en español.

A) FUNDAMENTOS (página «00 · Fundamentos»)
- Marca: primary #6366F1 · primary-dark #4F46E5 · texto sobre primario #FFFFFF · degradado 135° #6366F1 → #8B5CF6.
- Superficies: fondo #F4F2FF · superficie #FFFFFF · hover #EEF0FF · borde rgba(108,60,225,0.18).
- Texto: principal #1E1B4B · secundario #5A6180.
- Estados: éxito #22C55E · aviso #F59E0B · peligro #EF4444 · información #1B7EC8. Siempre icono + texto, nunca solo color.
- Nivel MCER (chips y tarjetas, sin verde): A1 #F97316 · A2 #0891B2 · B1 #1B7EC8 · B2 #8B5CF6 · C1 #EC4899 · C2 #D4A017.
- Tipografía Inter: H1 32/40 bold · H2 24/32 · H3 20/28 · cuerpo 16/24 · pequeño 14/20 · etiqueta de campo 11 px MAYÚSCULAS. IPA en JetBrains Mono.
- Espaciado 4·8·12·16·24·32. Radios 8 controles · 12 tarjetas · pill en botones y chips. Iconos Lucide 18–20 px. Contraste AA.

B) SHELL ÚNICO (página «01 · Shell»)
- ASIDE 264 px: logo + «Aula de Idiomas» arriba; ítems icono + texto; avatar, nombre y rol abajo.
  Estados del ítem (todos diseñados):
  · Reposo: texto secundario.
  · HOVER: fondo #EEF0FF + texto principal + cursor mano (indica dónde está el puntero).
  · ACTIVO (sección actual): fondo primario al 12 % + texto primario semibold + barra izquierda 3 px. Siempre visible para saber en qué sección estás.
  · Foco con teclado: anillo 2 px primario.
- NAVBAR 64 px: plegar aside · buscador · campana con número · menú de perfil (Mi perfil, Cerrar sesión). Nada más.
- CONTENIDO: breadcrumb («Gestión / Cursos / Crear curso») · H1 con el nombre sencillo de la interfaz · botón principal a la derecha.

C) COMPONENTES (página «02 · Componentes»)
- Botones pill: primario · contorno · fantasma · peligro.
- Formularios: etiqueta arriba, control 40 px, ayuda debajo, error = borde rojo + icono + mensaje.
- Chips: idioma · nivel MCER · estado (Borrador · Publicado).
- Filtros: barra blanca a todo el ancho: Buscar · Idioma · Nivel · Estado · «Filtrar» · «Limpiar».
- Tabla: cabecera con orden ↑↓, filas 56 px con HOVER de fila, última columna «Acciones» con iconos y tooltip en este orden: Ver · Editar · Publicar · Eliminar. Paginación «Anterior · Página N de M · Siguiente».
- Modal de alerta (ÚNICO modal del sistema): overlay 50 %, panel blanco 480 px radio 16, icono grande en círculo del color del estado, título, mensaje con el nombre del registro, botón «Aceptar».

D) PLANTILLAS ESTÁNDAR (página «03 · Plantillas»; todas son PÁGINAS, no modales)
- T1 · Listar <registros>: H1 + «+ Crear <registro>» → filtros → tabla → paginación. Estados: con datos · vacío · cargando.
- T2 · Crear <registro>: formulario en página (tarjeta blanca), campos de la sección, «Cancelar» y «Guardar como borrador». Al guardar → Alerta de creado → abre T3.
- T3 · Borrador de registro de <registro>: página con banda «Borrador — pendiente de aprobación», resumen de los datos, checklist de lo que falta y botones «Editar», «Aprobar y publicar».
- T4 · Editar <registro>: misma página del formulario de T2 con los datos cargados, «Cancelar» y «Guardar cambios». Al guardar → Alerta de actualizado → vuelve a T1.
- T5 · Ver detalle de <registro>: «← Volver», título, chips (idioma, nivel, estado), tarjetas con pares «Etiqueta: valor» y acciones Editar · Publicar · Eliminar.

E) ALERTAS ESTÁNDAR (modales; mismo texto en todas las secciones; <registro> = nombre del elemento)
- A1 · Alerta de <registro> creado:      ✅ «Registro creado con éxito» — «“<registro>” se guardó como borrador.» [Aceptar]
- A2 · Alerta de <registro> actualizado: ✅ «Registro actualizado» — «Los cambios de “<registro>” se guardaron.» [Aceptar]
- A3 · Alerta de <registro> publicado:   primero «¿Publicar “<registro>”?» [Cancelar] [Publicar] → ✅ «Registro publicado» [Aceptar]
- A4 · Alerta de <registro> eliminado:   primero «¿Eliminar “<registro>”? Esta acción no se puede deshacer.» [Cancelar] [Eliminar] → ✅ «Registro eliminado» [Aceptar]

F) PANEL ADMIN — GESTIÓN (página «04 · Gestión»)
Gestión muestra pestañas en fila en este orden: Usuarios · Cursos · Exámenes · Certificados · Recursos · Actividades.
Cada sección y subsección entrega OBLIGATORIAMENTE sus 9 frames: Listar (tabla) · Crear · Borrador de registro · Editar · Ver detalle · Alerta de creado · Alerta de actualizado · Alerta de publicado · Alerta de eliminado.

| N.º | Sección | Columnas de la tabla | Campos de Crear / Editar |
|---|---|---|---|
| 1 | Usuarios | Nombre, correo, rol, estado, último acceso | Nombre, apellido, correo, rol (Estudiante/Docente/Administrador), teléfono, contraseña temporal |
| 2 | Cursos | Título, idioma, nivel, precio, estudiantes, estado | Título, idioma, nivel, descripción, portada, precio, temario (módulos → lecciones) |
| 3 | Exámenes | Título, idioma, nivel, n.º de preguntas, estado | Título, idioma, nivel, preguntas (opción múltiple, verdadero/falso, abierta) con respuesta correcta y explicación |
| 4 | Certificados | Estudiante, curso, nivel, código, fecha, estado | Estudiante, curso, nivel, fecha de emisión |
| 5 | Recursos | (pestañas en fila con las 4 subsecciones; cada una por separado) | |
| 5.1 | Recursos · Vocabulario | Palabra, IPA, traducción, idioma, nivel, estado | Palabra, IPA, traducción, imagen, audio, ejemplos |
| 5.2 | Recursos · Gramática | Regla, idioma, nivel, estado | Regla, uso, fórmula, afirmativa, negativa, interrogativa, ejemplos |
| 5.3 | Recursos · Pronunciación | Fonema, idioma, nivel, estado | Fonema, regla, palabras de ejemplo con audio |
| 5.4 | Recursos · Frases | Frase, traducción, idioma, nivel, estado | Frase, IPA, traducción, situación de uso, audio |
| 6 | Actividades | (pestañas en fila con las 6 subsecciones; cada una por separado) | |
| 6.1 | Actividades · Prácticas | Título, idioma, nivel, n.º de ítems, estado | Instrucciones, ítems, respuesta correcta, feedback |
| 6.2 | Actividades · Juegos | Título, tipo de juego, idioma, nivel, estado | Título, tipo de juego, tarjetas (palabra, imagen, IPA, traducción) |
| 6.3 | Actividades · Diálogos | Título, idioma, nivel, n.º de líneas, estado | Personajes, líneas (original, IPA, traducción, audio) |
| 6.4 | Actividades · Canciones | Título, artista, idioma, nivel, estado | Título, artista, letra con IPA y traducción, audio |
| 6.5 | Actividades · Políglotas | Concepto, n.º de idiomas, nivel, estado | Concepto, término en los 7 idiomas con IPA y audio |
| 6.6 | Actividades · Lectura | Título, idioma, nivel, n.º de párrafos, estado | Título, párrafos (original, IPA, traducción), audio |

ENTREGABLES: 00 Fundamentos · 01 Shell · 02 Componentes · 03 Plantillas (T1–T5 + A1–A4) · 04 Gestión (secciones 1 → 6.6 en orden, 9 frames cada una).
```

---

## PROMPT 2 — LANDING PAGE · desktop · claro (después del PROMPT 1)

```text
NO HAGAS PREGUNTAS. Ejecuta todo y entrega solo lo listado aquí.
Diseña la LANDING PAGE pública (página «05 · Landing») con los mismos fundamentos, colores, tipografía y botones del PROMPT 1. Desktop 1440, tema claro. Sin aside. Sin modales.
Secciones en este orden (no agregues otras):

| N.º | Sección | Contenido |
|---|---|---|
| 7 | Navbar pública | Logo, enlaces a las secciones, «Iniciar sesión» y «Registrarse» |
| 8 | Hero | Título, subtítulo, botón «Empieza gratis» |
| 9 | Idiomas | Tarjetas de los 7 idiomas con bandera y n.º de cursos |
| 10 | Niveles MCER | A1–C2 con su color y descripción |
| 11 | Características | Rejilla de características con icono |
| 12 | Cómo funciona | Pasos numerados |
| 13 | IA local y privacidad | Explicación de que la IA corre en local |
| 14 | Precios | Planes en tarjetas |
| 15 | Preguntas frecuentes | Acordeones |
| 16 | CTA + Footer | Llamado final y pie con enlaces |
```

---

## PROMPT 3 — ROL ADMINISTRADOR · resto del aside (después de la landing)

```text
NO HAGAS PREGUNTAS. Ejecuta todo y entrega solo lo listado aquí.
Diseña el resto del rol ADMINISTRADOR (página «06 · Administrador») con EXACTAMENTE el shell, plantillas T1–T5 y alertas A1–A4 del PROMPT 1. Sin modales salvo alertas. Gestión ya está hecha (PROMPT 1).
ASIDE en este orden (el ítem activo marca la sección actual; hover en todos): Mi perfil · Dashboard · Gestión · Estudiantes · Reportes · Tareas automáticas · Cursos · Mis favoritos · Recursos · Exámenes · Certificados · Actividades · Traductor · Tutor IA · Corrector de ortografía · Soporte y Guía.

| N.º | Sección | Interfaces | Contenido |
|---|---|---|---|
| 17 | Mi perfil | Ver detalle · Editar · A2 | Avatar, nombre, correo, rol, idioma, contraseña |
| 18 | Dashboard | Página única | 4 KPI, actividad, tabla «Últimos usuarios» |
| 19 | Estudiantes | Listar · Ver detalle | Estudiante, curso, progreso, nivel, último examen |
| 20 | Reportes | Listar · A4 | Filtros de periodo, gráficos, «Exportar» PDF/Excel |
| 21 | Tareas automáticas | Listar · Ver detalle | Tarea, frecuencia, última ejecución, resultado |
| 22 | Cursos | Listar (tarjetas) · Ver detalle | Catálogo de cursos publicados con favorito |
| 23 | Mis favoritos | Listar (tarjetas) · A4 | Cursos marcados con ⭐ |
| 24 | Recursos | Listar · Ver detalle por subsección | Vocabulario · Gramática · Pronunciación · Frases |
| 25 | Exámenes | Listar (tarjetas) · Ver detalle | Exámenes publicados |
| 26 | Certificados | Listar · Ver detalle | Diploma y «Verificar un certificado» |
| 27 | Actividades | Listar · Ver detalle por subsección | Prácticas · Juegos · Diálogos · Canciones · Políglotas · Lectura |
| 28 | Traductor | Página única | Origen ⇄ destino, IPA, 🔊, copiar |
| 29 | Tutor IA | Página única | Conversaciones y chat |
| 30 | Corrector de ortografía | Página única | Editor y errores con sugerencia |
| 31 | Soporte y Guía | Listar · Crear · Borrador · Editar · Ver detalle · A1–A4 | Preguntas frecuentes (pregunta, categoría, respuesta) |
| 32 | Notificaciones (campana del navbar) | Listar · A4 | Bandeja de notificaciones |
```

---

## PROMPT 4 — ROL ESTUDIANTE (después del administrador)

```text
NO HAGAS PREGUNTAS. Ejecuta todo y entrega solo lo listado aquí.
Diseña el rol ESTUDIANTE (página «07 · Estudiante») con EXACTAMENTE el mismo shell, plantillas y alertas del PROMPT 1. Sin modales salvo alertas.
El estudiante NO crea, edita, publica ni elimina contenido del catálogo. Los ejercicios se resuelven («Comprobar» → Correcto / Incorrecto), nunca se muestran resueltos.
ASIDE en este orden: Mi perfil · Dashboard · Cursos · Mis favoritos · Recursos · Exámenes · Feedback · Plan de estudio · Progreso · Certificados · Actividades · Traductor · Tutor IA · Corrector de ortografía · Soporte y Guía.

| N.º | Sección | Interfaces | Contenido |
|---|---|---|---|
| 33 | Mi perfil | Ver detalle · Editar · A2 | Igual que la fila 17 con rol Estudiante |
| 34 | Dashboard | Página única | KPI, «Continuar donde lo dejaste» |
| 35 | Cursos | Listar (tarjetas) · Ver detalle | Temario e «Inscribirme» |
| 36 | Mis favoritos | Listar (tarjetas) · A4 | Cursos con ⭐ |
| 37 | Recursos | Listar · Ver detalle por subsección | Vocabulario · Gramática · Pronunciación · Frases |
| 38 | Exámenes | Listar · Ver detalle · Presentar · Resultado | Temporizador, «Pregunta N de M», «Entregar», puntaje |
| 39 | Feedback | Listar · Ver detalle | Feedback de la IA por pregunta |
| 40 | Plan de estudio | Listar · Ver detalle | Tema, precisión, recomendación |
| 41 | Progreso | Página única | KPI, tendencia, distribución por nivel |
| 42 | Certificados | Listar · Ver detalle | Diploma, «Descargar PDF», «Verificar» |
| 43 | Actividades | Listar · Ver detalle (resolver/jugar) por subsección | Prácticas · Juegos · Diálogos · Canciones · Políglotas · Lectura |
| 44 | Traductor | Página única | Igual que la fila 28 |
| 45 | Tutor IA | Página única | Igual que la fila 29 |
| 46 | Corrector de ortografía | Página única | Igual que la fila 30 |
| 47 | Soporte y Guía | Listar · Ver detalle | Preguntas frecuentes (sin crear) |
| 48 | Notificaciones (campana del navbar) | Listar · A4 | Bandeja de notificaciones |
```

---

## PROMPT 5 — ROL DOCENTE (al final)

```text
NO HAGAS PREGUNTAS. Ejecuta todo y entrega solo lo listado aquí.
Diseña el rol DOCENTE (página «08 · Docente») con EXACTAMENTE el mismo shell, plantillas y alertas del PROMPT 1. Sin modales salvo alertas.
ASIDE en este orden: Mi perfil · Dashboard · Gestión · Estudiantes · Cursos · Mis favoritos · Recursos · Exámenes · Certificados · Actividades · Traductor · Tutor IA · Corrector de ortografía · Soporte y Guía.
Gestión del docente = la misma del PROMPT 1 SIN la pestaña Usuarios y solo con SUS registros: Cursos · Exámenes · Certificados · Recursos (4 subsecciones) · Actividades (6 subsecciones), cada una con sus 9 frames.

| N.º | Sección | Interfaces | Contenido |
|---|---|---|---|
| 49 | Mi perfil | Ver detalle · Editar · A2 | Igual que la fila 17 con rol Docente |
| 50 | Dashboard | Página única | KPI de sus cursos y estudiantes |
| 51 | Gestión | 9 frames por sección y subsección | Cursos · Exámenes · Certificados · Recursos 5.1–5.4 · Actividades 6.1–6.6 (filas 2–6.6) |
| 52 | Estudiantes | Listar · Ver detalle | Sus estudiantes, progreso y nivel |
| 53 | Cursos | Listar (tarjetas) · Ver detalle | Igual que la fila 22 |
| 54 | Mis favoritos | Listar (tarjetas) · A4 | Igual que la fila 23 |
| 55 | Recursos | Listar · Ver detalle | Igual que la fila 24 |
| 56 | Exámenes | Listar · Ver detalle | Igual que la fila 25 |
| 57 | Certificados | Listar · Ver detalle | Igual que la fila 26 |
| 58 | Actividades | Listar · Ver detalle | Igual que la fila 27 |
| 59 | Traductor | Página única | Igual que la fila 28 |
| 60 | Tutor IA | Página única | Igual que la fila 29 |
| 61 | Corrector de ortografía | Página única | Igual que la fila 30 |
| 62 | Soporte y Guía | Listar · Ver detalle | Igual que la fila 47 |
| 63 | Notificaciones (campana del navbar) | Listar · A4 | Bandeja de notificaciones |
```
