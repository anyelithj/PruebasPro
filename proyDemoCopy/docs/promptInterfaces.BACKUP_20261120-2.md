# Prompt de diseño de interfaces — «Aula de Idiomas»

> ## ⚠️ ORDEN OBLIGATORIO
>
> | Prioridad | Fase | Qué se diseña |
> |---|---|---|
> | **1** | **DESKTOP 1440 · TEMA CLARO · ROL ADMINISTRADOR (con su panel de Gestión)** | Base de diseño + **todos los ítems del aside del administrador, EN EL ORDEN DEL ASIDE**, empezando por el ítem 1 «Mi perfil» |
> | **2** | **LANDING PAGE** | Solo cuando la fase 1 esté terminada |
> | **3** | **ROL ESTUDIANTE** | En el orden de su aside |
> | **4** | **ROL DOCENTE** | En el orden de su aside |
>
> **TODAS LAS INTERFACES DEBEN TENER EL MISMO DISEÑO ESTÁNDAR** (mismo shell, aside, navbar, tablas, formularios, botones, tarjetas, colores, tipografía, espaciados y alertas) en todas las secciones y en todos los roles.
> **SE EMPIEZA SIEMPRE POR EL PRIMER ÍTEM DEL ASIDE Y SE SIGUE UNO POR UNO, SIN SALTAR NINGUNO.**
> **No se pasa al siguiente ítem hasta entregar TODAS las interfaces y alertas del actual.**
> **Solo desktop 1440 × 1024 y solo tema CLARO.** Móvil y otros temas NO se diseñan en estas fases.
> **Sin modales** para crear, editar, ver detalle, listar ni borrador: son **páginas**. **Modales SOLO para las alertas.**
> **MISMOS DATOS EN CREAR, BORRADOR, EDITAR Y VER DETALLE** (y en «Mi perfil»: Ver detalle = Editar). Son interfaces **separadas**, pero comparten el mismo formulario: mismos campos, mismo orden, mismas tarjetas y misma rejilla. Solo cambian los pocos elementos de la tabla «Qué cambia entre vistas» (sección D).

> **Cómo usarlo:** pega los prompts **en orden y uno por uno** (PROMPT 1 → 4). Cada uno es directo y completo.
> Revisión 2026-11-19 (6.ª: contrato «un formulario, cuatro vistas») · versiones anteriores en `promptInterfaces.BACKUP_*.md`.
> Revisión 2026-11-20: **Recursos · Gramática → Ver tema**: cada regla ocupa todo el ancho con la ficha completa del diseño `docs/12_actividades_ficha_de_gramática` (competencia + descriptor, foco pedagógico L1, fórmula canónica en dos partes, estructuras afirmativa/negativa/interrogativa, corpus con modalidad e IPA, reactivos LMS); los bloques nuevos se editan en «Ficha completa (opcional)» y solo se pintan si tienen datos · **Actividades · Dictado**: al crearse abre el editor de frases (Párrafo N · frases configuradas · duración, tabla IPA/traducción/audio TTS).

---

## PROMPT 1 — Base de diseño + ROL ADMINISTRADOR · desktop · claro

```text
Actúa como diseñador UI/UX senior de dashboards LMS (Figma, Atomic Design, WCAG 2.1 AA).

REGLAS (OBLIGATORIAS, sin excepción)
1. NO HAGAS PREGUNTAS. Ejecuta todo de principio a fin.
2. ORDEN DEL ASIDE OBLIGATORIO: primero diseña la base (A–E). Después diseña los ítems del aside EXACTAMENTE en el orden de la tabla F, empezando por el N.º 1 «Mi perfil», luego el N.º 2, luego el N.º 3 y así sucesivamente. PROHIBIDO empezar por otro ítem, saltar ítems, cambiar el orden o adelantar pantallas de ítems posteriores.
3. Un ítem se da por terminado solo cuando tiene TODAS sus interfaces y alertas. Hasta entonces no se empieza el siguiente.
4. Diseña SOLO lo que pide este prompt. No agregues pantallas, secciones, botones ni funciones que no estén aquí, en el aside o en el navbar.
5. Desktop 1440 × 1024, rejilla 12 columnas, márgenes 32 px, gutter 24 px. Tema CLARO únicamente.
6. TODAS LAS INTERFACES DEBEN TENER EL MISMO DISEÑO ESTÁNDAR: mismas plantillas T1–T5, mismo aside, mismo navbar, mismas tablas, formularios, botones, chips, tarjetas, colores, tipografía, espaciados y alertas A1–A4. Ninguna pantalla tiene un estilo propio; de una sección a otra solo cambian los campos y los textos.
7. NADA DE MODALES para Listar, Crear, Editar, Ver detalle ni Borrador: son páginas completas dentro del shell. Los modales se usan SOLO para las alertas.
8. Nombres sencillos de frame con el N.º del ítem delante: «3.2 · Listar cursos», «3.2 · Crear curso», «3.2 · Borrador de registro del curso», «3.2 · Editar curso», «3.2 · Ver detalle de curso», «3.2 · Alerta de curso creado», «3.2 · Alerta de curso actualizado», «3.2 · Alerta de curso publicado», «3.2 · Alerta de curso eliminado».
9. UN FORMULARIO, CUATRO VISTAS: Crear, Borrador de registro, Editar y Ver detalle de un mismo registro son frames SEPARADOS pero muestran EXACTAMENTE los mismos campos de la columna «Campos» de la tabla F, en el mismo orden, en las mismas tarjetas y posiciones. PROHIBIDO que una vista tenga un dato más o uno menos que otra. Diseña primero «Crear», DUPLICA ese frame para Borrador, Editar y Ver detalle y cambia SOLO lo indicado en la tabla «Qué cambia entre vistas» (sección D). Lo mismo en «Mi perfil»: Ver detalle y Editar son el mismo frame duplicado.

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
- ASIDE 264 px: logo + «Aula de Idiomas» arriba; ítems icono + texto EN EL ORDEN DE LA TABLA F; avatar, nombre y rol abajo.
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
- Tarjeta de catálogo (la misma en Cursos, Recursos, Exámenes y Actividades): 3 columnas a 1440 (rejilla auto-fill, mín. 320 px), radio 12, HOVER = sombra + borde primario. Cabecera con degradado del color del nivel MCER + icono de la sección + chips (idioma, nivel) + título · cuerpo con 2–3 datos de la sección · pie con UN botón primario. Sin estado (solo se listan registros PUBLICADOS) y sin iconos de Editar/Publicar/Eliminar.
- Modal de alerta (ÚNICO modal del sistema): overlay 50 %, panel blanco 480 px radio 16, icono grande en círculo del color del estado, título, mensaje con el nombre del registro, botón «Aceptar».

D) PLANTILLAS ESTÁNDAR (página «03 · Plantillas»; todas son PÁGINAS, no modales)
- T1 · Listar <registros>: H1 + «+ Crear <registro>» → filtros → tabla → paginación. Estados: con datos · vacío · cargando.
- T2 · Crear <registro>: formulario en página (tarjeta blanca), campos de la sección, «Cancelar» y «Guardar como borrador». Al guardar → Alerta de creado → abre T3.
- T3 · Borrador de registro de <registro>: página con banda «Borrador — pendiente de aprobación», resumen de los datos, checklist de lo que falta y botones «Editar», «Aprobar y publicar».
- T4 · Editar <registro>: misma página del formulario de T2 con los datos cargados, «Cancelar» y «Guardar cambios». Al guardar → Alerta de actualizado → vuelve a T1.
- T5 · Ver detalle de <registro>: «← Volver», título, chips (idioma, nivel, estado), tarjetas con pares «Etiqueta: valor» y acciones Editar · Publicar · Eliminar.
- T6 · Catálogo de <registros> (ítems 7–12 del aside; NO es Gestión, NO lleva tabla): H1 + subtítulo → pestañas de subsección si las hay → barra de filtros (Buscar · Idioma · Nivel · «Filtrar» · «Limpiar»; sin Estado) → rejilla de TARJETAS DE CATÁLOGO → paginación. Estados: con tarjetas · vacío («Aún no hay <registros> publicados») · cargando (tarjetas esqueleto). El botón del pie abre T7.
- T7 · Ver <registro> del catálogo: misma cabecera y misma tarjeta «Datos de <registro>» que T5, en solo lectura, SIN «Información del registro» y SIN botones de gestión; solo «← Volver al catálogo» y la acción de consulta (escuchar 🔊, practicar, jugar, leer…).

E) ALERTAS ESTÁNDAR (modales; mismo texto en todas las secciones; <registro> = nombre del elemento)
- A1 · Alerta de <registro> creado:      ✅ «Registro creado con éxito» — «“<registro>” se guardó como borrador.» [Aceptar]
- A2 · Alerta de <registro> actualizado: ✅ «Registro actualizado» — «Los cambios de “<registro>” se guardaron.» [Aceptar]
- A3 · Alerta de <registro> publicado:   primero «¿Publicar “<registro>”?» [Cancelar] [Publicar] → ✅ «Registro publicado» [Aceptar]
- A4 · Alerta de <registro> eliminado:   primero «¿Eliminar “<registro>”? Esta acción no se puede deshacer.» [Cancelar] [Eliminar] → ✅ «Registro eliminado» [Aceptar]

F) ROL ADMINISTRADOR — ÍTEMS DEL ASIDE EN ORDEN (página «04 · Administrador»)
Diseña fila por fila, de arriba abajo, sin saltar ninguna. «9 frames» = Listar (tabla) · Crear · Borrador de registro · Editar · Ver detalle · Alerta de creado · Alerta de actualizado · Alerta de publicado · Alerta de eliminado.
El ítem 3 «Gestión» muestra pestañas en fila en este orden: Usuarios · Cursos · Exámenes · Certificados · Recursos · Actividades; se diseñan en ese orden (3.1 → 3.6.6).

| N.º | Ítem del aside | Interfaces | Contenido / columnas / campos |
|---|---|---|---|
| 1 | Mi perfil | Ver detalle · Editar · A2 | Avatar, nombre, correo, rol, idioma, contraseña |
| 2 | Dashboard | Página única | 4 KPI, actividad, tabla «Últimos usuarios» |
| 3 | Gestión | Pestañas 3.1 → 3.6 | |
| 3.1 | Gestión · Usuarios | 9 frames | Tabla: nombre, correo, rol, estado, último acceso · Campos: nombre, apellido, correo, rol (Estudiante/Docente/Administrador), teléfono, contraseña temporal |
| 3.2 | Gestión · Cursos | 9 frames | Tabla: título, idioma, nivel, precio, estudiantes, estado · Campos: título, idioma, nivel, descripción, portada, precio, temario (módulos → lecciones) |
| 3.3 | Gestión · Exámenes | 9 frames | Tabla: título, idioma, nivel, n.º de preguntas, estado · Campos: título, idioma, nivel, preguntas (opción múltiple, verdadero/falso, abierta) con respuesta correcta y explicación |
| 3.4 | Gestión · Certificados | 9 frames | Tabla: estudiante, curso, nivel, código, fecha, estado · Campos: estudiante, curso, nivel, fecha de emisión |
| 3.5 | Gestión · Recursos | Pestañas 3.5.1 → 3.5.4 (cada una por separado) | |
| 3.5.1 | Recursos · Vocabulario | 9 frames | Tabla: palabra, IPA, traducción, idioma, nivel, estado · Campos: palabra, IPA, traducción, imagen, audio, ejemplos |
| 3.5.2 | Recursos · Gramática | 9 frames | Tabla: regla, idioma, nivel, estado · Campos: regla, uso, fórmula, afirmativa, negativa, interrogativa, ejemplos |
| 3.5.3 | Recursos · Pronunciación | 9 frames | Tabla: fonema, idioma, nivel, estado · Campos: fonema, regla, palabras de ejemplo con audio |
| 3.5.4 | Recursos · Frases | 9 frames | Tabla: frase, traducción, idioma, nivel, estado · Campos: frase, IPA, traducción, situación de uso, audio |
| 3.6 | Gestión · Actividades | Pestañas 3.6.1 → 3.6.6 (cada una por separado) | |
| 3.6.1 | Actividades · Prácticas | 9 frames | Tabla: título, idioma, nivel, n.º de ítems, estado · Campos: instrucciones, ítems, respuesta correcta, feedback |
| 3.6.2 | Actividades · Juegos | 9 frames | Tabla: título, tipo de juego, idioma, nivel, estado · Campos: título, tipo de juego, tarjetas (palabra, imagen, IPA, traducción) |
| 3.6.3 | Actividades · Diálogos | 9 frames | Tabla: título, idioma, nivel, n.º de líneas, estado · Campos: personajes, líneas (original, IPA, traducción, audio) |
| 3.6.4 | Actividades · Canciones | 9 frames | Tabla: título, artista, idioma, nivel, estado · Campos: título, artista, letra con IPA y traducción, audio |
| 3.6.5 | Actividades · Políglotas | 9 frames | Tabla: concepto, n.º de idiomas, nivel, estado · Campos: concepto, término en los 7 idiomas con IPA y audio |
| 3.6.6 | Actividades · Lectura | 9 frames | Tabla: título, idioma, nivel, n.º de párrafos, estado · Campos: título, párrafos (original, IPA, traducción), audio |
| 4 | Estudiantes | Listar · Ver detalle | Estudiante, curso, progreso, nivel, último examen |
| 5 | Reportes | Listar · A4 | Filtros de periodo, gráficos, «Exportar» PDF/Excel |
| 6 | Tareas automáticas | Listar · Ver detalle · A5 (sin Crear, Editar ni Eliminar) | Ver el ANEXO «Tareas automáticas» al final de este archivo |
| 7 | Cursos | Listar (tarjetas) · Ver detalle | Catálogo de cursos publicados con favorito |
| 8 | Mis favoritos | Listar (tarjetas) · A4 | Cursos marcados con ⭐ |
| 9 | Recursos | T6 Catálogo (tarjetas) · T7 Ver, por subsección (pestañas en este orden) | Tarjetas: **Vocabulario** imagen, palabra, IPA, traducción · pie «Ver palabra» — **Gramática** regla, fórmula · «Ver regla» — **Pronunciación** fonema, n.º de palabras de ejemplo · «Escuchar» — **Frases** frase, traducción · «Ver frase» |
| 10 | Exámenes | T6 Catálogo (tarjetas) · T7 Ver | Tarjeta: título, n.º de preguntas, tipos de pregunta · pie «Ver examen» (el admin no ve las respuestas aquí; la clave solo en Gestión) |
| 11 | Certificados | T6 Catálogo (tarjetas) · T7 Ver | Tarjeta DIPLOMA (excepción: miniatura del diploma con borde del color MCER, sin degradado): curso, nivel, estudiante, fecha, código · pie «Ver certificado» · en la barra de filtros, campo «Verificar un certificado» (código + botón «Verificar») |
| 12 | Actividades | T6 Catálogo (tarjetas) · T7 Ver, por subsección (pestañas en este orden) | Tarjetas: **Prácticas** título, n.º de ítems · «Practicar» — **Juegos** título, tipo de juego · «Jugar» — **Diálogos** título, n.º de líneas · «Ver diálogo» — **Canciones** título, artista · «Escuchar» — **Políglotas** concepto, n.º de idiomas · «Ver concepto» — **Lectura** título, n.º de párrafos · «Leer» |
| 13 | Traductor | Página única | Origen ⇄ destino, IPA, 🔊, copiar |
| 14 | Tutor IA | Página única | Conversaciones y chat |
| 15 | Corrector de ortografía | Página única | Editor y errores con sugerencia |
| 16 | Soporte y Guía | 9 frames | Preguntas frecuentes (pregunta, categoría, respuesta) |
| 17 | Notificaciones (campana del navbar) | Listar · A4 | Bandeja de notificaciones |

ENTREGABLES (en este orden): 00 Fundamentos · 01 Shell · 02 Componentes · 03 Plantillas (T1–T7 + A1–A4) · 04 Administrador (ítems 1 → 17 en el orden del aside).
```

---

## PROMPT 2 — LANDING PAGE · desktop · claro (después del PROMPT 1)

```text
NO HAGAS PREGUNTAS. Ejecuta todo y entrega solo lo listado aquí.
Diseña la LANDING PAGE pública (página «05 · Landing») con los mismos fundamentos, colores, tipografía y botones del PROMPT 1. Desktop 1440, tema claro. Sin aside. Sin modales.
TODAS LAS SECCIONES DEBEN TENER EL MISMO DISEÑO ESTÁNDAR entre sí y con el panel: mismos colores, tipografía, botones, tarjetas y espaciados del PROMPT 1. No inventes estilos nuevos.
ORDEN OBLIGATORIO: diseña las secciones de arriba abajo en el orden de la tabla, empezando por la 18. No agregues otras.

| N.º | Sección | Contenido |
|---|---|---|
| 18 | Navbar pública | Logo, enlaces a las secciones, «Iniciar sesión» y «Registrarse» |
| 19 | Hero | Título, subtítulo, botón «Empieza gratis» |
| 20 | Idiomas | Tarjetas de los 7 idiomas con bandera y n.º de cursos |
| 21 | Niveles MCER | A1–C2 con su color y descripción |
| 22 | Características | Rejilla de características con icono |
| 23 | Cómo funciona | Pasos numerados |
| 24 | IA local y privacidad | Explicación de que la IA corre en local |
| 25 | Precios | Planes en tarjetas |
| 26 | Preguntas frecuentes | Acordeones |
| 27 | CTA + Footer | Llamado final y pie con enlaces |
```

---

## PROMPT 3 — ROL ESTUDIANTE (después de la landing)

```text
NO HAGAS PREGUNTAS. Ejecuta todo y entrega solo lo listado aquí.
Diseña el rol ESTUDIANTE (página «06 · Estudiante») con EXACTAMENTE el mismo shell, plantillas y alertas del PROMPT 1. Sin modales salvo alertas.
TODAS LAS INTERFACES DEBEN TENER EL MISMO DISEÑO ESTÁNDAR que las del administrador: mismo shell, aside, navbar, tablas, formularios, botones, tarjetas, colores, tipografía, espaciados y alertas. No inventes estilos nuevos.
ORDEN DEL ASIDE OBLIGATORIO: empieza por el N.º 28 «Mi perfil» y sigue fila por fila sin saltar ninguna. No empieces un ítem hasta terminar todas las interfaces del anterior.
El estudiante NO crea, edita, publica ni elimina contenido del catálogo. Los ejercicios se resuelven («Comprobar» → Correcto / Incorrecto), nunca se muestran resueltos.

| N.º | Ítem del aside | Interfaces | Contenido |
|---|---|---|---|
| 28 | Mi perfil | Ver detalle · Editar · A2 | Igual que la fila 1 con rol Estudiante |
| 29 | Dashboard | Página única | KPI, «Continuar donde lo dejaste» |
| 30 | Cursos | Listar (tarjetas) · Ver detalle | Temario e «Inscribirme» |
| 31 | Mis favoritos | Listar (tarjetas) · A4 | Cursos con ⭐ |
| 32 | Recursos | T6 Catálogo (tarjetas) · T7 Ver, por subsección | Igual que la fila 9 |
| 33 | Exámenes | T6 Catálogo (tarjetas, igual que la fila 10, pie «Presentar») · T7 Ver · Presentar · Resultado | Temporizador, «Pregunta N de M», «Entregar», puntaje |
| 34 | Feedback | Listar · Ver detalle | Feedback de la IA por pregunta |
| 35 | Plan de estudio | Listar · Ver detalle | Tema, precisión, recomendación |
| 36 | Progreso | Página única | KPI, tendencia, distribución por nivel |
| 37 | Certificados | T6 Catálogo (tarjetas diploma) · T7 Ver | Igual que la fila 11, solo SUS certificados; en T7 «Descargar PDF» y «Verificar» |
| 38 | Actividades | T6 Catálogo (tarjetas, igual que la fila 12) · T7 Ver (resolver/jugar) por subsección | Prácticas · Juegos · Diálogos · Canciones · Políglotas · Lectura |
| 39 | Traductor | Página única | Igual que la fila 13 |
| 40 | Tutor IA | Página única | Igual que la fila 14 |
| 41 | Corrector de ortografía | Página única | Igual que la fila 15 |
| 42 | Soporte y Guía | Listar · Ver detalle | Preguntas frecuentes (sin crear) |
| 43 | Notificaciones (campana del navbar) | Listar · A4 | Bandeja de notificaciones |
```

---

## PROMPT 4 — ROL DOCENTE (al final)

```text
NO HAGAS PREGUNTAS. Ejecuta todo y entrega solo lo listado aquí.
Diseña el rol DOCENTE (página «07 · Docente») con EXACTAMENTE el mismo shell, plantillas y alertas del PROMPT 1. Sin modales salvo alertas.
TODAS LAS INTERFACES DEBEN TENER EL MISMO DISEÑO ESTÁNDAR que las del administrador: mismo shell, aside, navbar, tablas, formularios, botones, tarjetas, colores, tipografía, espaciados y alertas. No inventes estilos nuevos.
ORDEN DEL ASIDE OBLIGATORIO: empieza por el N.º 44 «Mi perfil» y sigue fila por fila sin saltar ninguna. No empieces un ítem hasta terminar todas las interfaces del anterior.
Gestión del docente = la misma del PROMPT 1 SIN la pestaña Usuarios y solo con SUS registros, en este orden: Cursos · Exámenes · Certificados · Recursos (4 subsecciones) · Actividades (6 subsecciones), cada una con sus 9 frames.

| N.º | Ítem del aside | Interfaces | Contenido |
|---|---|---|---|
| 44 | Mi perfil | Ver detalle · Editar · A2 | Igual que la fila 1 con rol Docente |
| 45 | Dashboard | Página única | KPI de sus cursos y estudiantes |
| 46 | Gestión | 9 frames por sección y subsección | Cursos · Exámenes · Certificados · Recursos 3.5.1–3.5.4 · Actividades 3.6.1–3.6.6 (filas 3.2–3.6.6) |
| 47 | Estudiantes | Listar · Ver detalle | Sus estudiantes, progreso y nivel |
| 48 | Cursos | Listar (tarjetas) · Ver detalle | Igual que la fila 7 |
| 49 | Mis favoritos | Listar (tarjetas) · A4 | Igual que la fila 8 |
| 50 | Recursos | T6 Catálogo (tarjetas) · T7 Ver | Igual que la fila 9 |
| 51 | Exámenes | T6 Catálogo (tarjetas) · T7 Ver | Igual que la fila 10 |
| 52 | Certificados | T6 Catálogo (tarjetas diploma) · T7 Ver | Igual que la fila 11 |
| 53 | Actividades | T6 Catálogo (tarjetas) · T7 Ver | Igual que la fila 12 |
| 54 | Traductor | Página única | Igual que la fila 13 |
| 55 | Tutor IA | Página única | Igual que la fila 14 |
| 56 | Corrector de ortografía | Página única | Igual que la fila 15 |
| 57 | Soporte y Guía | Listar · Ver detalle | Igual que la fila 42 |
| 58 | Notificaciones (campana del navbar) | Listar · A4 | Bandeja de notificaciones |
```

---

## ANEXO — Tareas automáticas (ítem 6 del aside del ADMINISTRADOR)

### Qué es y para qué sirve

Es el **panel de control de lo que la plataforma hace sola**, en segundo plano, sin que nadie pulse un botón. Solo lo ve el **administrador**. Sirve para responder tres preguntas:

1. **¿Qué tareas se ejecutan solas y cuándo?** Hoy hay una tarea programada: la **limpieza nocturna** (todos los días a las 03:00). Borra sesiones caducadas o revocadas, enlaces de un solo uso vencidos (recuperar contraseña, verificar correo, enlace mágico) y correos ya enviados hace más de 30 días. Así la base de datos no crece con datos inútiles y no se guardan secretos caducados.
2. **¿Se está atascando o fallando algo?** Muestra los contadores de las 5 colas de trabajo en segundo plano: **Correos**, **Exportación de reportes**, **Pagos cripto**, **Anclaje de certificados** (en la red Sepolia) y **Mantenimiento**. Si «Fallidos» es mayor que 0, algo falló (por ejemplo, un correo que no salió).
3. **¿Qué pasó en la última limpieza?** Lista las 10 últimas ejecuciones. El detalle muestra cuántas filas se borraron por tabla o el motivo del fallo. Con **«Ejecutar ahora»** el administrador lanza la limpieza sin esperar a las 03:00.

No se crean, editan ni eliminan tareas desde la interfaz: las tareas se definen en el código del backend.

### Estado de la implementación (revisado 2026-11-19)

| Parte | Estado | Dónde |
|---|---|---|
| Backend: tarea programada (cron de Bull en Redis; corre una sola vez aunque haya varias instancias) | ✅ | `apps/backend/src/modules/scheduler/` (`maintenance.processor.ts`, `purge-expired-sessions.use-case.ts`) |
| API solo ADMIN: `GET /admin/jobs` (colas, programadas, recientes) · `GET /admin/jobs/:id` (detalle) · `POST /admin/jobs/:name/run` (ejecutar ahora) | ✅ | `scheduled-jobs.controller.ts` |
| Pantalla Next.js `/admin/jobs` con 3 tablas, detalle `?job=<id>` y «Ejecutar ahora» | ✅ | `apps/frontend-next/src/app/(portal)/admin/jobs/` · `src/lib/jobs-api.ts` |
| Ítem en el aside del administrador | ✅ | `packages/shared-nav/navigation.ts` |
| Pruebas unitarias (purga, ejecutar ahora, listado) | ❌ faltan | Exigidas por CLAUDE.md §5 |
| Diseño estándar: detalle como página propia (hoy es un bloque bajo la tabla con JSON sin formato), acciones con icono y tooltip, alerta al ejecutar | ◐ | Este anexo lo define |
| Detalle de trabajos fallidos de las otras colas (correos, reportes…) | ❌ | Hoy solo hay contadores; el detalle solo cubre Mantenimiento |
| Reintentar trabajos fallidos | ❌ | No existe |

**En resumen:** la tarea funciona y el panel muestra los datos reales, pero faltan las pruebas y el diseño todavía no sigue las plantillas estándar.

### Prompt de diseño (pegar junto con el PROMPT 1 al llegar al ítem 6)

```text
NO HAGAS PREGUNTAS. Diseña el ítem 6 «Tareas automáticas» del ADMINISTRADOR con el mismo shell, componentes, plantillas y alertas del PROMPT 1. Desktop 1440, tema claro. Sin modales salvo alertas.
Es una sección de SOLO CONSULTA: sin «+ Crear», sin Editar, sin Publicar, sin Eliminar. Textos sencillos: nunca muestres al usuario expresiones cron ni JSON.

6.1 · Listar tareas automáticas (plantilla T1 sin botón Crear ni filtros)
- H1 «Tareas automáticas» + subtítulo: «Lo que la plataforma hace sola. Aquí ves si algo falló.»
- Fila de 4 KPI: Tareas programadas · Trabajos en cola · Completados · Fallidos (si es mayor que 0: icono ⚠ + texto rojo).
- Tabla «Tareas programadas»: Tarea (nombre + descripción en una línea) · Frecuencia («Todos los días a las 03:00») · Próxima ejecución (fecha y hora) · Acciones: icono «Ejecutar ahora» con tooltip.
- Tabla «Colas de trabajo»: Cola (Correos · Exportación de reportes · Pagos cripto · Anclaje de certificados · Mantenimiento) · En cola · En curso · Completados · Fallidos (si es mayor que 0: chip rojo con icono) · Programados.
- Tabla «Últimas ejecuciones» (10 filas): N.º · Tarea · Estado (chip con icono: Completado · Fallido · En curso · En cola · Programado) · Terminó · Acciones: icono «Ver».
- Estados de la página: con datos · sin ejecuciones («Aún no hay ejecuciones») · error («No se pudo cargar el panel»; Redis caído).

6.2 · Ver detalle de ejecución (plantilla T5, página propia, sin Editar, Publicar ni Eliminar)
- «← Volver» · H1 «Ejecución #<n.º> · Limpieza nocturna» · chip de estado.
- Tarjeta «Datos de la ejecución»: tarea, estado, terminó.
- Si se completó: tarjeta «Resultado» con una tabla «Qué se borró → filas»: Sesiones · Enlaces para recuperar contraseña · Enlaces para verificar correo · Enlaces mágicos · Correos enviados antiguos · Total.
- Si falló: banda roja con icono y «Motivo del fallo».
- Botón «Ejecutar de nuevo».

A5 · Alerta de tarea ejecutada (mismo modal de alerta estándar)
- Primero «¿Ejecutar “<tarea>” ahora?» [Cancelar] [Ejecutar] → ✅ «Tarea en cola» — «“<tarea>” se ejecutará en unos segundos. Actualiza la página para ver el resultado.» [Aceptar]

Frames: «6.1 · Listar tareas automáticas» (con datos · vacío · error) · «6.2 · Ver detalle de ejecución» (completada · fallida) · «6 · Alerta de tarea ejecutada».
```
