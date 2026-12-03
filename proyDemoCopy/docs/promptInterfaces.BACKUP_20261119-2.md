# Prompt de diseño de interfaces — «Aula de Idiomas» (Figma · tema CLARO · desktop 1440)

> **Cómo usarlo:** pega las **2 secciones en orden** y **una por una**: **1** (rol ADMINISTRADOR con el sistema de diseño y las plantillas) → **2** (rol ESTUDIANTE). Cada sección es un prompt completo.
> **Regla de uniformidad:** el diseño de **Gestión** (usuarios, cursos, exámenes, certificados, recursos y actividades) es el **patrón único**. Navbar, aside, tablas, alertas, tarjetas, formularios, modales y filtros se diseñan **una vez** en la sección 1 y se **reutilizan** igual en todas las pantallas de los dos roles.
> **Numeración:** las secciones del menú siguen un **consecutivo único** (1, 2, 3…) que empieza en el administrador y continúa en el estudiante.
> **Sin preguntas:** el prompt ordena ejecutar directamente; la herramienta no debe pedir confirmaciones ni aclaraciones.
> Revisión 2026-11-19 · versión anterior en `promptInterfaces.BACKUP_20261119.md`.

---

## SECCIÓN 1 — Rol ADMINISTRADOR + sistema de diseño y plantillas uniformes (pégala primero)

```text
Actúa como diseñador UI/UX senior de dashboards LMS, con dominio de Atomic Design, WCAG 2.1 AA y design systems en Figma (variables, componentes con variantes y auto layout).

PROYECTO: «Aula de Idiomas», plataforma para aprender 7 idiomas (inglés, francés, alemán, español, portugués, chino y ruso) por niveles MCER A1–C2. Interfaz en español.

NO HAGAS PREGUNTAS: no pidas confirmaciones ni aclaraciones; ejecuta todo lo que dice este prompt de principio a fin y entrega el resultado.
ENTREGA SOLO LO QUE SE PIDE: no inventes pantallas, secciones, roles ni funciones que no estén en este prompt. Tema CLARO únicamente. Desktop 1440 × 1024, rejilla de 12 columnas, márgenes 32 px, gutter 24 px, todo en auto layout.

A) FUNDAMENTOS (página «00 · Fundamentos», variables en modo «Light»)
- Marca: primary #6366F1 · primary-dark #4F46E5 · primary-light #818CF8 · texto sobre primario #FFFFFF · degradado de marca 135° #6366F1 → #8B5CF6 · degradado suave (fondo del ítem activo) primario al 10–14 %.
- Superficies: fondo #F4F2FF · superficie #FFFFFF · superficie 2 / muted #EEF0FF · borde rgba(108,60,225,0.18).
- Texto: principal #1E1B4B · secundario #5A6180.
- Estados: éxito #22C55E · aviso #F59E0B · peligro #EF4444 · información #1B7EC8. Siempre icono + texto, nunca solo color.
- Tarjetas de catálogo por nivel (sin verde; color → deep para el degradado): A1 #F97316 → #9A3412 · A2 #0891B2 → #164E63 · B1 #1B7EC8 → #12507F · B2 #8B5CF6 → #2A0D7A · C1 #EC4899 → #831843 · C2 #D4A017 → #8B6914 · sin nivel #6D28D9 → #2A0D7A.
- Certificados e insignias (diseño propio, no cambia): A1 #22C55E · A2 #14B8A6 · B1 #1B7EC8 · B2 #8B5CF6 · C1 #EC4899 · C2 #D4A017.
- Tipografía Inter: H1 32/40 bold · H2 24/32 semibold · H3 20/28 semibold · Cuerpo 16/24 · Pequeño 14/20 · Meta 12/16 · Etiqueta de campo 11 px MAYÚSCULAS semibold. IPA en JetBrains Mono.
- Espaciado 4 px (4·8·12·16·24·32·48). Radios: 8 controles · 12 tarjetas · 16 paneles · pill para chips y botones. Iconos Lucide 18–20 px, trazo 2 px. Movimiento 150–250 ms, respetando «reducir movimiento».
- Contraste mínimo 4.5:1 (texto) y 3:1 (iconos y texto grande).

B) SHELL ÚNICO (página «01 · Shell»; el mismo para admin y estudiante, solo cambia el menú)
- ASIDE (barra lateral) 264 px, plegable a 72 px:
  · Arriba: logo (cuadro 36 px con degradado de marca) + «Aula de Idiomas»; línea divisoria.
  · Rótulo de grupo 11 px MAYÚSCULAS en texto secundario.
  · Ítem: icono 18 px + texto 14 px medium, padding 12 × 10, radio 8, separación 4 px.
  · Variantes del ítem (componente con 4 estados, diséñalos todos):
    1. Reposo: texto secundario, sin fondo.
    2. HOVER: fondo muted #EEF0FF + texto principal #1E1B4B, transición 150 ms; cursor mano.
    3. ACTIVO: fondo degradado suave + texto primario + semibold + aria-current (no solo color: el peso cambia).
    4. FOCO con teclado: anillo 2 px primario.
    Plegado a 72 px: solo iconos centrados; el hover muestra un tooltip con el nombre.
  · Abajo: avatar (círculo 40 px con degradado del rol: admin #F59E0B → #EF4444 · estudiante degradado de marca), nombre en negrita y rol.
- NAVBAR (barra superior) 64 px, superficie blanca con borde inferior: botón plegar aside · buscador global · campana de notificaciones (globo rojo con número 1–9 / «9+») · selector de tema · selector ES/EN · menú de perfil. Botones redondos 36 px con hover muted.
- CONTENIDO: breadcrumb · H1 + subtítulo · acciones principales a la derecha (botón primario «+ Crear …»). Un solo <main>, «Saltar al contenido», landmarks header/nav/main.

C) COMPONENTES (página «02 · Componentes», todos con estados default · hover · foco · activo · deshabilitado · cargando · error)
- Botones (forma pill): primario (degradado/primary, texto blanco) · contorno · fantasma · peligro (rojo) · tamaños sm/md · solo icono 32 px cuadrado.
- Formularios: etiqueta visible arriba (11 px MAYÚSCULAS), control 40 px con borde y radio 8, ayuda debajo en texto secundario, error con borde rojo + icono + mensaje; obligatorios con «(obligatorio)» en texto. Input, textarea con contador, select, buscador, combo, multiselect, checkbox, radio, switch, subir archivo (arrastrar y soltar).
- Chips: idioma (bandera + código EN/FR/DE/ES/PT/ZH/RU) · nivel MCER (texto A1…C2) · estado editorial con icono + texto: Borrador (gris) · Requiere revisión (aviso) · Publicado (éxito) · Archivado (gris oscuro).
- PANEL DE FILTROS: contenedor superficie blanca a todo el ancho, radio 12, padding 16; en fila con salto: Buscar (más ancho) · Idioma · Nivel · Estado · filtros propios; a la derecha botones «Filtrar» (primario) y «Limpiar» (fantasma).
- TABLA: superficie blanca, radio 12; cabecera 12 px MAYÚSCULAS en texto secundario con orden ↑↓; filas de 56 px con separador; HOVER DE FILA: fondo muted; última columna «Acciones» con iconos en fila. Paginación «Anterior · Página N de M · Siguiente». Skeleton para cargando.
- ACCIONES DE FILA (iconos 32 px, botón contorno, en este orden): 👁 Ver · ✏️ Editar · 📤 Publicar / 📥 Despublicar · 🗑 Eliminar (rojo). Cada icono con TOOLTIP al pasar el ratón o enfocar («Ver», «Editar», «Publicar», «Eliminar») y nombre accesible «Acción: <registro>». Si Publicar está bloqueado, el tooltip dice el motivo.
- TARJETA DE CATÁLOGO (tint-card): cabecera con degradado del nivel (deep → nivel), icono en cuadro blanco translúcido 48 px, chips de idioma y nivel y título en blanco; cuerpo con descripción y datos; pie con borde superior y botón primario. Hover: sube 3 px, borde del color del nivel y sombra.
- TARJETA KPI: icono en círculo tintado, valor grande, etiqueta y variación ↑↓ con texto.
- CABECERA DE DETALLE: botón «← Volver», título H1, chips (idioma, nivel, estado) y acciones de fila a la derecha. Debajo REJILLA DE DETALLE: tarjetas blancas (DetailCard) con título H3 y lista de pares «Etiqueta: valor» (<dl>).
- MODAL: overlay oscuro 50 % con desenfoque; panel blanco radio 16, título, cuerpo, pie con «Cancelar» (fantasma) y acción principal; cierra con X y Esc.
- ALERTAS / TOAST (arriba a la derecha, 360 px): superficie blanca, borde izquierdo de 4 px del color del tipo, icono en círculo tintado, título en negrita del color del tipo, mensaje en texto secundario, botón cerrar X, barra de tiempo inferior de 3 px (4 s). Tipos: éxito · error · aviso · información. aria-live="polite" (error: role="alert").
- ALERTA EN LÍNEA (banner dentro de la página): mismo diseño que el toast pero a todo el ancho.
- ESTADO VACÍO: ilustración, título, texto y botón de acción. ESTADO ERROR: icono, mensaje y «Reintentar».

D) PLANTILLAS CRUD ÚNICAS (página «03 · Plantillas»; todas las secciones las reutilizan sin cambiar el diseño)
Nombra los frames «Sección / Plantilla / Estado».
- P1 LISTAR: cabecera (H1 + «+ Crear …») → panel de filtros → tabla (o rejilla de tarjetas de catálogo con interruptor tabla/tarjetas) → paginación. Estados: con datos · vacío · cargando · error · filtrado sin resultados.
- P2 VER DETALLE: cabecera de detalle + rejilla de detalle (tarjetas: Información general · Contenido · Estado y fechas) + vista previa «como lo ve el estudiante».
- P3 CREAR: formulario en tarjeta blanca (máx. 720 px o dos columnas formulario | vista previa); pasos 1. Idioma y nivel · 2. Contenido · 3. Revisión; caminos «Escribir a mano», «Importar» y «Generar con IA». El nivel MCER se fija solo desde el tema (campo bloqueado con la explicación). Pie: «Cancelar» y «Guardar como borrador» (primario). Estados: vacío · error de validación · guardando.
- P4 EDITAR: se abre en MODAL «Editar: <registro>» con el mismo formulario de P3 (aquí el nivel sí se puede cambiar); aviso «Cambios sin guardar»; «Cancelar» y «Guardar cambios». Al guardar o cancelar se cierra y la tabla se actualiza.
- P5 ELIMINAR: modal de confirmación con icono de peligro, nombre del registro y la consecuencia; motivo obligatorio cuando aplique; «Cancelar» y «Eliminar» (rojo). Si tiene uso (inscritos, intentos), solo «Archivar» con el motivo visible.
- P6 BORRADOR → PUBLICAR: todo nace como Borrador. Banda superior de aviso «Borrador — aún no lo ven los estudiantes»; línea de estados Borrador → Requiere revisión → Publicado → Archivado; checklist de lo que falta; botones «Seguir editando» y «Publicar» (deshabilitado con el motivo si falta algo). Publicar pide confirmación en modal.

E) MENSAJES DE ALERTA ESTÁNDAR (mismos textos en todas las secciones; <registro> = nombre del elemento)
1. Creado:      toast éxito «Creado con éxito» — «“<registro>” se guardó como borrador.»
2. Actualizado: toast éxito «Actualizado con éxito» — «Los cambios de “<registro>” se guardaron.»
3. Eliminar:    modal «¿Eliminar “<registro>”?» — «Esta acción no se puede deshacer.» [Cancelar] [Eliminar] → toast éxito «Eliminado con éxito» (con «Deshacer» si es borrado lógico).
4. Publicar:    modal «¿Publicar “<registro>”?» — «Los estudiantes lo verán al instante.» [Cancelar] [Publicar] → toast éxito «Publicado con éxito».
5. Despublicar: toast información «Despublicado» — «“<registro>” volvió a borrador.»
6. Error:       toast error «No se pudo completar la acción» — motivo + «Reintentar».
7. Validación:  banner en línea aviso «Revisa los campos marcados» + errores bajo cada campo.
Diseña los 7 en un frame «Alertas / Estándar».

F) ROL ADMINISTRADOR (página «04 · Administrador»)
Aplica el shell (B), los componentes (C), las plantillas P1–P6 (D) y las alertas 1–7 (E) SIN cambiar su diseño (mismo aside con hover, misma navbar, mismas tablas, tarjetas, formularios, modales y toasts).

MENÚ DEL ASIDE (en este orden, con icono Lucide): Mi perfil (user-round) · Dashboard (layout-grid) · Gestión (users) · Estudiantes (graduation-cap) · Reportes (chart-column) · Tareas automáticas (clipboard-list) · Cursos (library) · Mis favoritos (star) · Recursos (notebook-text) · Exámenes (file-text) · Certificados (award) · Actividades (gamepad-2) · Traductor (languages) · Tutor IA (sparkles) · Corrector de ortografía (pen-line) · Soporte y Guía (circle-help). Muestra un frame con el aside en cada estado (reposo, hover, activo, foco, plegado).

Cada fila es una sección; diseña TODAS las plantillas indicadas en su fila con sus alertas.

| N.º | Sección | Plantillas | Columnas / campos propios |
|---|---|---|---|
| 1 | Mi perfil | P2 · P4 · alertas 2, 6, 7 | Avatar, nombre, correo, rol, idioma, tema; seguridad (contraseña, verificación en dos pasos con código de 6 dígitos); zona de peligro «Eliminar mi cuenta» (P5 escribiendo ELIMINAR). |
| 2 | Dashboard | KPI + tablas | 4 KPI (estudiantes activos, cursos publicados, exámenes hoy, ingresos del mes) · actividad por día · distribución por nivel · tabla «Últimos usuarios» · lista «Pendiente de revisión». Estados cargando, vacío y error. |
| 3 | Gestión · Usuarios | P1 · P2 · P3 · P4 · P5 · alertas 1–3, 6, 7 | Nombre, correo, rol (Estudiante/Docente/Administrador), estado (Activo/Inactivo con chip), último acceso. Acción extra «Activar/Desactivar» con modal. Sin borrador: se crea activo. |
| 4 | Gestión · Cursos | P1–P6 · alertas 1–7 | Tarjeta de catálogo: idioma, nivel, precio, estudiantes, valoración, estado. Detalle con temario (módulos → lecciones) y material. Publicar exige portada, temario y examen final. Con inscritos solo Archivar. |
| 5 | Gestión · Exámenes | P1–P6 · alertas 1–7 | Título, idioma, nivel, categoría, dificultad, n.º de preguntas, estado. Editor de preguntas (opción múltiple, verdadero/falso, abierta) + «Generar con IA». Publicar exige al menos una pregunta. Con intentos solo Archivar. |
| 6 | Gestión · Certificados | P1 · P2 · P3 (Emitir) · P5 (Revocar) · alertas 1, 3, 6 | Estudiante, curso, nivel, código, fecha, estado (Válido/Revocado). Emitir solo con curso al 100 % y examen final ≥ 70 % (máx. 3 intentos); si no, botón deshabilitado con el motivo. Revocar con motivo obligatorio. Las tarjetas/diploma de certificado conservan su diseño propio. |
| 7 | Gestión · Recursos | P1–P6 · alertas 1–7 | Pestañas en fila = subsecciones, misma tabla y plantillas en cada una: 7.1 Vocabulario · 7.2 Gramática · 7.3 Frases · 7.4 Pronunciación · 7.5 Ejercicios · 7.6 Traducción · 7.7 Errores comunes · 7.8 Rúbrica. Columnas: título, tipo, idioma, nivel, habilidad, estado. Detalle con palabra + IPA + traducción + 🔊; en Ejercicios, Gestión SÍ ve la clave. |
| 8 | Gestión · Actividades | P1–P6 · alertas 1–7 | Pestañas en fila = subsecciones, mismas plantillas: 8.1 Práctica · 8.2 Juegos · 8.3 Diálogos · 8.4 Gramática · 8.5 Poliglota · 8.6 Lectura / Dictado · 8.7 Canciones. Columnas: título, tipo, idioma, nivel, estado. Canciones y Diálogos con licencia obligatoria. |
| 9 | Estudiantes | P1 · P2 | Progreso por curso (barra con %), nivel, último examen, precisión. Detalle: historial de exámenes y temas débiles. |
| 10 | Reportes | P1 · P5 · alertas 3, 6 | Filtros de periodo y tipo, gráficos; «Exportar» PDF/Excel; lista de exportaciones (formato, fecha, estado En cola/Generando/Listo/Error, Descargar, Eliminar). |
| 11 | Tareas automáticas | P1 · P2 · alertas 6 | Nombre, frecuencia, última ejecución, resultado (chip éxito/error), «Ejecutar ahora». Detalle con log e historial. |
| 12 | Cursos (catálogo) | P1 en tarjetas · P2 | Mismas tarjetas de catálogo de la fila 4; acceso «Gestionar» que abre la fila 4. |
| 13 | Mis favoritos | P1 en tarjetas · alerta 3 | Cursos con ⭐; quitar con toast «Eliminado con éxito» + «Deshacer»; vacío «Aún no tienes favoritos». |
| 14 | Recursos (catálogo) | P1 en tarjetas · P2 | Mismas subsecciones 7.1–7.8 en pestañas en fila, tarjetas de catálogo. |
| 15 | Exámenes (catálogo) | P1 en tarjetas · P2 | Tarjetas de catálogo de exámenes; acceso «Gestionar» a la fila 5. |
| 16 | Certificados (catálogo) | P1 · P2 | Lista y verificación pública por código/QR. |
| 17 | Actividades (catálogo) | P1 en tarjetas · P2 | Mismas subsecciones 8.1–8.7 en pestañas en fila, tarjetas de catálogo. |
| 18 | Traductor | Pantalla única | Origen ⇄ destino, IPA, 🔊, copiar; historial con «Borrar historial» (P5). |
| 19 | Tutor IA | Pantalla única · P5 | Lista de conversaciones (nueva, renombrar, eliminar con modal), chat central con burbujas y «El tutor está escribiendo…». |
| 20 | Corrector de ortografía | Pantalla única · P5 | Editor a la izquierda; errores por tipo con icono + texto, sugerencia y nivel estimado a la derecha; historial con Eliminar. |
| 21 | Soporte y Guía | P1–P6 (preguntas frecuentes) · alertas 1–7 | FAQ por categoría con buscador y acordeones; CRUD de preguntas frecuentes; «Reindexar el manual» con estado y resultado. |
| 22 | Notificaciones (campana de la navbar) | P1 · P3 (Enviar aviso) · P5 · alertas 1, 3, 6, 7 | Panel desplegable de la campana; bandeja con «Todas · No leídas», «Marcar como leída», «Eliminar»; «Enviar aviso» (destinatarios, título, mensaje, enlace interno, enviar por correo). Los avisos enviados no se editan. |

Prototipo navegable: aside (hover → clic) → Gestión → Usuarios (listar → crear → toast creado → ver → editar en modal → toast actualizado → eliminar → toast eliminado); Gestión → Cursos (crear → borrador → publicar → toast publicado).
```

---

## SECCIÓN 2 — Rol ESTUDIANTE (pégala después de la sección 1)

```text
NO HAGAS PREGUNTAS: no pidas confirmaciones ni aclaraciones; ejecuta todo lo que dice este prompt y entrega el resultado. Entrega solo lo listado aquí.

Ahora diseña el rol ESTUDIANTE (página «05 · Estudiante») con EXACTAMENTE el mismo shell, componentes, plantillas P1–P6 y alertas 1–7 de la sección 1 y el mismo estilo del administrador (aside con hover, navbar, tablas, tarjetas de catálogo, formularios, modales y toasts idénticos). Solo cambian el menú y las acciones permitidas. El consecutivo sigue desde la fila 22 del administrador.

MENÚ DEL ASIDE (en este orden): Mi perfil (user-round) · Dashboard (layout-grid) · Cursos (library) · Mis favoritos (star) · Recursos (notebook-text) · Exámenes (file-text) · Feedback (message-square) · Plan de estudio (clipboard-list) · Progreso (trending-up) · Certificados (award) · Actividades (gamepad-2) · Traductor (languages) · Tutor IA (sparkles) · Corrector de ortografía (pen-line) · Soporte y Guía (circle-help). Mismos 4 estados del ítem (reposo, hover, activo, foco) y plegado.

REGLAS DEL ESTUDIANTE: no crea ni publica contenido del catálogo (sin «+ Crear», sin Publicar); los ejercicios se RESUELVEN (radios, casillas o texto + «Comprobar» con resultado correcto/incorrecto) y nunca se muestran resueltos.

| N.º | Sección | Plantillas | Contenido propio |
|---|---|---|---|
| 23 | Mi perfil | P2 · P4 · alertas 2, 6, 7 | Igual que la fila 1 con rol «Estudiante». |
| 24 | Dashboard | KPI + tarjetas | KPI (cursos en curso, racha, exámenes aprobados, nivel actual), «Continuar donde lo dejaste», recomendaciones. |
| 25 | Cursos | P1 en tarjetas · P2 | Tarjetas de catálogo; detalle con temario (Completado / En curso / Bloqueado), botón «Inscribirme» o «Continuar»; pago con toast éxito «Inscripción realizada». |
| 26 | Mis favoritos | P1 en tarjetas · alerta 3 | Igual que la fila 13. |
| 27 | Recursos | P1 en tarjetas · P2 | Pestañas en fila: 27.1 Vocabulario · 27.2 Gramática · 27.3 Frases · 27.4 Pronunciación · 27.5 Ejercicios (para resolver) · 27.6 Traducción · 27.7 Errores comunes. |
| 28 | Exámenes | P1 en tarjetas · P2 | Presentar examen con temporizador y barra de progreso; resultado con puntaje; final del curso ≥ 70 % en máx. 3 intentos (intentos restantes visibles). |
| 29 | Feedback | P1 · P2 | Resumen de exámenes y detalle por pregunta con feedback de la IA. |
| 30 | Plan de estudio | P1 · P2 | Plan sugerido y recomendaciones por tema débil. |
| 31 | Progreso | KPI + gráficos | Tendencia, distribución por nivel y tabla de posiciones. |
| 32 | Certificados | P1 · P2 | Mis certificados (diseño propio de diploma) con descarga y QR de verificación. |
| 33 | Actividades | P1 en tarjetas · P2 | Pestañas en fila: 33.1 Práctica · 33.2 Juegos · 33.3 Diálogos · 33.4 Gramática · 33.5 Poliglota · 33.6 Lectura / Dictado · 33.7 Canciones; cada una se juega/resuelve dentro del detalle. |
| 34 | Traductor | Pantalla única | Igual que la fila 18 + «Aprender» (añadir a mi vocabulario, toast «Creado con éxito»). |
| 35 | Tutor IA | Pantalla única · P5 | Igual que la fila 19. |
| 36 | Corrector de ortografía | Pantalla única · P5 | Igual que la fila 20. |
| 37 | Soporte y Guía | P1 · P2 | FAQ con buscador y acordeones, manual del estudiante y chat con el «Agente Guía» (sin CRUD). |
| 38 | Notificaciones (campana) | P1 · P5 · alertas 3, 6 | Panel de la campana y bandeja (sin «Enviar aviso»). |

Prototipo navegable: aside (hover → clic) → Cursos → detalle → Inscribirme → toast; Recursos → Ejercicios → resolver → «Comprobar»; Exámenes → presentar → resultado.
```
