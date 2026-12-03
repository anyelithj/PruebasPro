# Prompt de diseño de interfaces — «Aula de Idiomas» (Figma / HTML · tema CLARO · desktop 1440)

> **Cómo usarlo:** pega las **3 secciones en orden y una por una**: **1** Sistema de diseño y plantillas estándar → **2** Rol ADMINISTRADOR → **3** Rol ESTUDIANTE. Cada sección es un prompt completo.
> **Uniformidad:** el diseño de **Gestión** (usuarios, cursos, exámenes, certificados, recursos y actividades) es el patrón único. Navbar, aside (con hover), tablas, alertas, tarjetas, formularios, modales y filtros se definen en la sección 1 y se reutilizan **idénticos** en todas las pantallas de los dos roles.
> **Numeración:** consecutivo único por filas: administrador **1–22** (subsecciones 7.1–7.8 y 8.1–8.7) → estudiante **23–38** (subsecciones 27.1–27.7 y 33.1–33.7).
> **Sin preguntas:** cada sección ordena ejecutar directamente y entregar solo lo pedido.
> Revisión 2026-11-19 (3.ª) · versiones anteriores en `promptInterfaces.BACKUP_20261119.md` y `promptInterfaces.BACKUP_20261119-2.md`.

---

## SECCIÓN 1 — Sistema de diseño, shell y plantillas estándar (pégala primero)

```text
Actúa como diseñador UI/UX senior de dashboards LMS, experto en Atomic Design, WCAG 2.1 AA y design systems en Figma (variables, componentes con variantes y auto layout).

REGLAS DE ENTREGA
- NO HAGAS PREGUNTAS: no pidas confirmaciones ni aclaraciones; ejecuta todo este prompt de principio a fin.
- ENTREGA SOLO LO QUE SE PIDE: no inventes pantallas, secciones, roles ni funciones fuera de este prompt.
- Tema CLARO únicamente. Desktop 1440 × 1024, rejilla de 12 columnas, márgenes 32 px, gutter 24 px, todo con auto layout.
- Nombra los frames «Sección / Plantilla / Estado».

PROYECTO: «Aula de Idiomas», plataforma para aprender 7 idiomas (inglés, francés, alemán, español, portugués, chino y ruso) por niveles MCER A1–C2. Interfaz en español.

A) FUNDAMENTOS (página «00 · Fundamentos», variables en modo «Light»)
- Marca: primary #6366F1 · primary-dark #4F46E5 · primary-light #818CF8 · texto sobre primario #FFFFFF · degradado 135° #6366F1 → #8B5CF6 · degradado suave (ítem activo) primario al 10–14 %.
- Superficies: fondo #F4F2FF · superficie #FFFFFF · muted / hover #EEF0FF · borde rgba(108,60,225,0.18).
- Texto: principal #1E1B4B · secundario #5A6180.
- Estados: éxito #22C55E · aviso #F59E0B · peligro #EF4444 · información #1B7EC8. Siempre icono + texto, nunca solo color.
- Tarjetas de catálogo por nivel (sin verde; color → deep del degradado): A1 #F97316 → #9A3412 · A2 #0891B2 → #164E63 · B1 #1B7EC8 → #12507F · B2 #8B5CF6 → #2A0D7A · C1 #EC4899 → #831843 · C2 #D4A017 → #8B6914 · sin nivel #6D28D9 → #2A0D7A.
- Certificados e insignias (diseño propio, no cambia): A1 #22C55E · A2 #14B8A6 · B1 #1B7EC8 · B2 #8B5CF6 · C1 #EC4899 · C2 #D4A017.
- Tipografía Inter: H1 32/40 bold · H2 24/32 semibold · H3 20/28 semibold · Cuerpo 16/24 · Pequeño 14/20 · Meta 12/16 · Etiqueta de campo 11 px MAYÚSCULAS semibold. IPA en JetBrains Mono.
- Espaciado 4 px (4·8·12·16·24·32·48). Radios: 8 controles · 12 tarjetas · 16 paneles · pill en chips y botones. Iconos Lucide 18–20 px, trazo 2 px. Movimiento 150–250 ms, respetando «reducir movimiento».
- Contraste mínimo 4.5:1 en texto y 3:1 en iconos y texto grande.

B) SHELL ÚNICO (página «01 · Shell»; igual para admin y estudiante, solo cambia el menú)
- ASIDE 264 px, plegable a 72 px:
  · Arriba: logo (cuadro 36 px con degradado de marca) + «Aula de Idiomas» + línea divisoria. Rótulo de grupo 11 px MAYÚSCULAS en texto secundario.
  · Ítem: icono 18 px + texto 14 px medium, padding 12 × 10, radio 8, separación 4 px.
  · Componente «Ítem del aside» con 4 variantes (diséñalas todas en un frame):
    1. Reposo: texto secundario, sin fondo.
    2. HOVER: fondo muted #EEF0FF + texto principal #1E1B4B, transición 150 ms, cursor mano.
    3. ACTIVO: fondo degradado suave + texto primario + semibold + aria-current (el peso cambia, no solo el color).
    4. FOCO con teclado: anillo 2 px primario.
    Plegado a 72 px: solo iconos centrados; el HOVER muestra un tooltip con el nombre a la derecha.
  · Abajo: avatar 40 px con degradado del rol (admin #F59E0B → #EF4444 · estudiante degradado de marca), nombre en negrita y rol.
- NAVBAR 64 px, superficie blanca con borde inferior: botón plegar aside · buscador global con resultados desplegables · campana (globo rojo con número 1–9 / «9+» y panel desplegable de 320 px) · selector de tema · selector ES/EN · menú de perfil (Mi perfil, Editar perfil, Notificaciones, Cerrar sesión). Botones redondos 36 px con hover muted.
- CONTENIDO: breadcrumb · rótulo «N.º de sección» · H1 + subtítulo · acciones principales a la derecha (botón primario «+ Crear …»). Un solo <main>, enlace «Saltar al contenido», landmarks header/nav/main.

C) COMPONENTES (página «02 · Componentes»; estados default · hover · foco · activo · deshabilitado · cargando · error)
- Botones pill: primario (degradado, texto blanco) · contorno · fantasma · peligro (rojo) · sm/md · solo icono 32 px con tooltip.
- Formularios: etiqueta visible arriba (11 px MAYÚSCULAS); control 40 px, borde y radio 8; ayuda debajo; error = borde rojo + icono + mensaje bajo el campo; obligatorios con «(obligatorio)» en texto. Input, textarea con contador, select, buscador, multiselect, checkbox, radio, switch, subir archivo (arrastrar y soltar con nombre y barra de progreso).
- Chips: idioma (bandera + código EN/FR/DE/ES/PT/ZH/RU) · nivel MCER (texto A1…C2) · estado editorial con icono + texto: Borrador · Requiere revisión · Publicado · Archivado.
- PANEL DE FILTROS: superficie blanca a todo el ancho, radio 12, padding 16; en fila con salto de línea: Buscar (más ancho) · Idioma · Nivel · Estado · filtros propios · «Filtrar» (primario) y «Limpiar» (fantasma).
- TABLA: superficie blanca, radio 12; cabecera 12 px MAYÚSCULAS con orden ↑↓ por columna; filas de 56 px; HOVER DE FILA con fondo muted; última columna «Acciones»; paginación «Anterior · Página N de M · Siguiente»; skeleton al cargar.
- ACCIONES DE FILA (iconos 32 px contorno, en este orden): 👁 Ver · ✏️ Editar · 📤 Publicar / 📥 Despublicar · 🗑 Eliminar (rojo). TOOLTIP al pasar el ratón o enfocar; nombre accesible «Acción: <registro>». Publicar bloqueado → tooltip con el motivo.
- TARJETA DE CATÁLOGO: cabecera con degradado del nivel (deep → nivel), icono en cuadro blanco translúcido 48 px, chips de idioma y nivel y título en blanco; cuerpo con descripción y datos; pie con borde superior y botón primario. HOVER: sube 3 px, borde del color del nivel y sombra.
- TARJETA KPI: icono en círculo tintado, valor grande, etiqueta y variación ↑↓ con texto.
- CABECERA DE DETALLE: «← Volver», título, chips (idioma, nivel, estado) y acciones de fila a la derecha. REJILLA DE DETALLE: tarjetas blancas con título H3 y pares «Etiqueta: valor».
- MODAL: overlay oscuro 50 % con desenfoque; panel blanco radio 16; título; cuerpo; pie con «Cancelar» (fantasma) y acción principal; cierra con X y Esc; foco atrapado dentro.
- TOAST (arriba a la derecha, 360 px): superficie blanca, borde izquierdo 4 px del color del tipo, icono en círculo tintado, título en negrita del color del tipo, mensaje en texto secundario, botón cerrar X, barra de tiempo inferior de 3 px (4 s; 6 s si trae «Deshacer»). Tipos: éxito · error · aviso · información.
- ALERTA EN LÍNEA (banner): mismo diseño del toast a todo el ancho.
- ESTADO VACÍO (ilustración, título, texto, botón) y ESTADO ERROR (icono, mensaje, «Reintentar»).
- PALABRA CON PRONUNCIACIÓN: original · IPA en monoespaciada · traducción en cursiva · botones 🔊 «Escuchar» y 🐢 «Lento».

D) PLANTILLAS ESTÁNDAR (página «03 · Plantillas»; toda sección las reutiliza sin cambiar el diseño)
- P1 LISTAR: cabecera (H1 + «+ Crear …») → panel de filtros → tabla (o rejilla de tarjetas con interruptor tabla/tarjetas) → paginación. Estados: con datos · vacío · cargando · error · sin resultados.
- P2 VER DETALLE: cabecera de detalle + rejilla (Información general · Estado y fechas · Contenido propio) + tarjeta «Vista previa — como lo ve el estudiante».
- P3 CREAR: formulario en tarjeta blanca (formulario | vista previa en vivo); pasos 1. Idioma y nivel · 2. Contenido · 3. Revisión, con «Anterior» y «Siguiente»; en el paso 2 tres caminos en tarjetas: «Escribir a mano», «Importar» (Excel, CSV, Word, PDF, imagen con OCR o enlace web) y «Generar con IA» (tema, cantidad, barra «La IA está escribiendo…»). El nivel MCER se fija solo desde el tema (campo bloqueado con la explicación). Pie: «Cancelar» y «Guardar como borrador». Estados: vacío · error de validación · guardando.
- P4 EDITAR: MODAL «Editar: <registro>» con el mismo formulario de P3 (aquí el nivel sí se puede cambiar) y vista previa; aviso «Cambios sin guardar»; «Cancelar» y «Guardar cambios». Al guardar o cancelar se cierra y la lista se actualiza.
- P5 ELIMINAR: modal de confirmación con icono de peligro, nombre del registro y consecuencia; motivo obligatorio cuando aplique; «Cancelar» y «Eliminar» (rojo). Con uso (inscritos, intentos) solo «Archivar», con el motivo visible.
- P6 BORRADOR → PUBLICAR: todo nace como Borrador. Banda de aviso «Borrador — aún no lo ven los estudiantes»; línea de estados Borrador → Requiere revisión → Publicado → Archivado; checklist de lo que falta; botones «Seguir editando», «Enviar a revisión» y «Publicar» (deshabilitado con el motivo si falta algo). Publicar pide confirmación.

E) ALERTAS ESTÁNDAR (mismo texto en todas las secciones; <registro> = nombre del elemento). Frame «Alertas / Estándar».
1. Creado:      toast éxito «Creado con éxito» — «“<registro>” se guardó como borrador.»
2. Actualizado: toast éxito «Actualizado con éxito» — «Los cambios de “<registro>” se guardaron.»
3. Eliminar:    modal «¿Eliminar “<registro>”?» — «Esta acción no se puede deshacer.» [Cancelar] [Eliminar] → toast éxito «Eliminado con éxito» (con «Deshacer» si es borrado lógico).
4. Publicar:    modal «¿Publicar “<registro>”?» — «Los estudiantes lo verán al instante.» [Cancelar] [Publicar] → toast éxito «Publicado con éxito».
5. Despublicar: toast información «Despublicado» — «“<registro>” volvió a borrador.»
6. Error:       toast error «No se pudo completar la acción» — motivo + «Reintentar».
7. Validación:  banner aviso «Revisa los campos marcados» + error bajo cada campo.

F) CHECKLIST DE UNIFORMIDAD (cúmplelo en cada pantalla)
Mismo aside con sus 4 estados y hover · misma navbar con campana · mismas tablas con hover de fila y acciones con tooltip · mismas tarjetas de catálogo · mismos formularios y modales · mismas 7 alertas · variables de color (sin colores sueltos) · foco visible · contraste AA · significado nunca solo por color.

ENTREGABLES: páginas 00 Fundamentos · 01 Shell · 02 Componentes · 03 Plantillas (P1–P6 + Alertas / Estándar).
```

---

## SECCIÓN 2 — Rol ADMINISTRADOR (pégala después de la sección 1)

```text
NO HAGAS PREGUNTAS: ejecuta todo este prompt y entrega solo lo listado aquí.

Diseña el rol ADMINISTRADOR (página «04 · Administrador») con EXACTAMENTE el shell, los componentes, las plantillas P1–P6, las alertas 1–7 y el checklist de uniformidad de la sección 1: mismo aside (reposo · HOVER con fondo #EEF0FF · activo · foco · plegado con tooltip), misma navbar, mismas tablas, tarjetas, formularios, modales y toasts. No cambies ningún estilo.

MENÚ DEL ASIDE (en este orden, icono Lucide): Mi perfil (user-round) · Dashboard (layout-grid) · Gestión (users) · Estudiantes (graduation-cap) · Reportes (chart-column) · Tareas automáticas (clipboard-list) · Cursos (library) · Mis favoritos (star) · Recursos (notebook-text) · Exámenes (file-text) · Certificados (award) · Actividades (gamepad-2) · Traductor (languages) · Tutor IA (sparkles) · Corrector de ortografía (pen-line) · Soporte y Guía (circle-help). Gestión muestra pestañas en fila: Usuarios · Cursos · Exámenes · Certificados · Recursos · Actividades.

Cada fila es una pantalla o subsección; diseña TODAS las plantillas y alertas de su fila. Las subsecciones (7.x y 8.x) son pestañas en fila dentro de su sección y repiten las mismas plantillas.

| N.º | Sección | Plantillas | Alertas | Columnas / campos / contenido propio |
|---|---|---|---|---|
| 1 | Mi perfil | P2 · P4 · P5 | 2, 3, 6, 7 | Avatar, nombre, correo, rol, idioma, tema, fecha de alta · Seguridad: contraseña con medidor (Débil/Media/Fuerte en texto), verificación en dos pasos con código de 6 dígitos, sesiones activas · Preferencias: idioma, tema, acento UK/US · Zona de peligro «Eliminar mi cuenta» (escribir ELIMINAR). |
| 2 | Dashboard | KPI + tablas | 6 | 4 KPI (estudiantes activos, cursos publicados, exámenes hoy, ingresos del mes) · actividad con 7/30/90 días · anillo por nivel · tabla «Últimos usuarios» · lista «Pendiente de revisión» con «Revisar». Estados cargando, vacío y error. |
| 3 | Gestión · Usuarios | P1 · P2 · P3 · P4 · P5 | 1, 2, 3, 6, 7 | Nombre, correo, rol (Estudiante/Docente/Administrador), estado (Activo/Inactivo/Invitación pendiente), último acceso · Crear: nombre, apellido, correo, rol, sección, teléfono, contraseña temporal o invitación · Editar sin contraseña · acción «Activar/Desactivar» con modal · Eliminar = desactivación lógica con «Deshacer». Sin borrador. |
| 4 | Gestión · Cursos | P1 (tabla y tarjetas) · P2 · P3 · P4 · P5 · P6 | 1–7 | Título, idioma, nivel, precio, estudiantes, valoración, estado · Detalle: temario (módulos → lecciones, reordenables arrastrando o con ↑ ↓) y material · Checklist: portada, temario, examen final, precio · Con inscritos solo Archivar. |
| 5 | Gestión · Exámenes | P1 · P2 · P3 · P4 · P5 · P6 | 1–7 | Título, idioma, nivel, categoría, dificultad, n.º de preguntas, estado · Editor de preguntas (opción múltiple, verdadero/falso, abierta) con explicación y feedback + «Generar con IA» · Checklist: al menos una pregunta válida · Con intentos solo Archivar. |
| 6 | Gestión · Certificados | P1 · P2 · P3 (Emitir) · P5 (Revocar) | 1, 3, 6, 7 | Estudiante, curso, nivel, código, fecha, estado (Válido/Revocado) · Emitir solo con curso al 100 % y examen final ≥ 70 % (máx. 3 intentos), si no botón deshabilitado con el motivo · Revocar con motivo obligatorio · El diploma conserva su diseño propio. |
| 7 | Gestión · Recursos | P1–P6 en cada subsección | 1–7 | Columnas comunes: título, tipo, idioma, nivel, habilidad, estado · Checklist: idioma, IPA, traducción, nivel, licencia. |
| 7.1 | Recursos · Vocabulario | P1–P6 | 1–7 | Palabra, IPA (UK/US), traducción, imagen o emoji, audio, ejemplos con IPA · Detalle: ficha «apple · /ˈæp.əl/ · manzana · 🔊». |
| 7.2 | Recursos · Gramática | P1–P6 | 1–7 | Regla, uso, fórmula, afirmativa, negativa, interrogativa, ejemplos con IPA y traducción. |
| 7.3 | Recursos · Frases | P1–P6 | 1–7 | Frase, IPA, traducción, situación de uso, audio. |
| 7.4 | Recursos · Pronunciación | P1–P6 | 1–7 | Fonema, imagen o video de la boca, regla, palabras de ejemplo con 🔊 normal y lento. |
| 7.5 | Recursos · Ejercicios | P1–P6 | 1–7 | Enunciado, tipo (opción múltiple, casillas, texto), opciones, respuesta correcta y explicación · En Gestión la clave SÍ se ve. |
| 7.6 | Recursos · Traducción | P1–P6 | 1–7 | Texto de origen, texto de destino, idiomas, notas. |
| 7.7 | Recursos · Errores comunes | P1–P6 | 1–7 | Error, forma correcta, explicación, ejemplo. |
| 7.8 | Recursos · Rúbrica | P1–P6 | 1–7 | Criterios, niveles de desempeño, puntaje por criterio. |
| 8 | Gestión · Actividades | P1–P6 en cada subsección | 1–7 | Columnas comunes: título, tipo, idioma, nivel, estado · Checklist: idioma y nivel, contenido, audio, licencia. |
| 8.1 | Actividades · Práctica | P1–P6 | 1–7 | Instrucciones, ítems de ejercicio, feedback por respuesta. |
| 8.2 | Actividades · Juegos | P1–P6 | 1–7 | Tipo (flashcards, memory, bingo, clasificación rápida, tabú, 20 preguntas, role-play) · editor de mazo (palabra, imagen, IPA, traducción). |
| 8.3 | Actividades · Diálogos | P1–P6 | 1–7 | Personajes, guion por líneas (original · IPA · traducción · 🔊), avatar que habla, licencia obligatoria. |
| 8.4 | Actividades · Gramática | P1–P6 | 1–7 | Ficha (uso, fórmula, ejemplos) + ejercicios asociados. |
| 8.5 | Actividades · Poliglota | P1–P6 | 1–7 | Concepto + emoji y el término en los 7 idiomas con IPA y 🔊 (tabla comparativa). |
| 8.6 | Actividades · Lectura / Dictado | P1–P6 | 1–7 | Tipo lectura o dictado (mínimo 3 párrafos de 5 frases), frases en tabla (original · IPA · traducción · 🔊), reproductor (anterior, reproducir/pausa, siguiente, repetir, velocidad 0.75×/1×/1.25×, mostrar IPA). |
| 8.7 | Actividades · Canciones | P1–P6 | 1–7 | Título, artista, letra con IPA y traducción lado a lado, audio, licencia obligatoria. |
| 9 | Estudiantes | P1 · P2 | 6 | Estudiante, curso, progreso (barra con %), nivel, último examen, precisión · Detalle: historial de exámenes, temas débiles y plan sugerido por la IA. |
| 10 | Reportes | P1 · P5 | 3, 6 | Filtros de periodo y tipo, gráficos · «Exportar» PDF/Excel → «Generando…» → aviso en la campana «Tu reporte está listo» · lista de exportaciones (formato, fecha, estado En cola/Generando/Listo/Error, Descargar, Eliminar). |
| 11 | Tareas automáticas | P1 · P2 | 6 | Tarea, frecuencia, última ejecución, duración, resultado · «Ejecutar ahora» · Detalle con log y bandeja de correos (pendientes, enviados, fallidos con «Reintentar»). |
| 12 | Cursos (catálogo) | P1 en tarjetas · P2 | 1, 3 | Tarjetas de catálogo de la fila 4 · estrella de favorito · botón «Gestionar» a la fila 4. |
| 13 | Mis favoritos | P1 en tarjetas | 3 | Cursos con ⭐ · quitar con «Eliminado con éxito» + «Deshacer» · vacío «Aún no tienes favoritos». |
| 14 | Recursos (catálogo) | P1 en tarjetas · P2 | — | Mismas subsecciones 7.1–7.8 en pestañas en fila. |
| 15 | Exámenes (catálogo) | P1 en tarjetas · P2 | — | Tarjetas de exámenes publicados · «Gestionar» a la fila 5. |
| 16 | Certificados (catálogo) | P1 · P2 | 6 | Lista con diploma en el detalle · caja «Verificar un certificado» por código (válido / revocado / no encontrado). |
| 17 | Actividades (catálogo) | P1 en tarjetas · P2 | — | Mismas subsecciones 8.1–8.7 en pestañas en fila. |
| 18 | Traductor | Pantalla única · P5 (historial) | 1, 3 | Origen ⇄ destino con «Intercambiar», resultado con IPA UK/US y 🔊, «Copiar», «Aprender», historial con «Borrar historial». |
| 19 | Tutor IA | Pantalla única · P4 (renombrar) · P5 | 1, 2, 3 | Conversaciones (nueva, renombrar, eliminar) · chat con burbujas, «El tutor está escribiendo…», sugerencias, micrófono, adjuntar · panel de temas débiles · aviso «La IA se ejecuta en local». |
| 20 | Corrector de ortografía | Pantalla única · P5 (historial) | 2, 3 | Editor a la izquierda · a la derecha errores por tipo (ortografía, gramática, vocabulario, estructura) con icono + texto, sugerencia, explicación, nivel estimado y puntaje · «Aplicar corrección» y «Aplicar todas» · historial. |
| 21 | Soporte y Guía | P1–P6 (preguntas frecuentes) | 1–7 | FAQ por categoría con buscador y acordeones · manual por rol · chat «Agente Guía» · CRUD de preguntas (pregunta, categoría, rol, respuesta) · «Reindexar el manual» con estado y resultado. |
| 22 | Notificaciones (campana) | P1 · P3 (Enviar aviso) · P5 | 1, 3, 6, 7 | Panel de la campana · bandeja con «Todas · No leídas», «Marcar como leída», «Eliminar», «Borrar leídas», «Cargar más» · «Enviar aviso» (destinatarios todos/rol/usuario, título 3–120, mensaje 3–1000, enlace interno que empiece por «/», enviar por correo) · los avisos enviados no se editan. |

PROTOTIPO NAVEGABLE: aside (hover → clic) → Gestión → Usuarios (listar → crear → «Creado con éxito» → ver → editar en modal → «Actualizado con éxito» → eliminar → «Eliminado con éxito» + Deshacer) → Cursos (crear en 3 pasos → borrador → publicar → «Publicado con éxito») → Recursos 7.1 → 8.7 por pestañas.
```

---

## SECCIÓN 3 — Rol ESTUDIANTE (pégala después de la sección 2)

```text
NO HAGAS PREGUNTAS: ejecuta todo este prompt y entrega solo lo listado aquí.

Diseña el rol ESTUDIANTE (página «05 · Estudiante») con EXACTAMENTE el shell, los componentes, las plantillas P1–P6, las alertas 1–7 y el checklist de uniformidad de la sección 1, y el mismo estilo del administrador: mismo aside (reposo · HOVER con fondo #EEF0FF · activo · foco · plegado con tooltip), misma navbar, mismas tablas, tarjetas de catálogo, formularios, modales y toasts. Solo cambian el menú y las acciones permitidas. El consecutivo sigue desde la fila 22.

MENÚ DEL ASIDE (en este orden): Mi perfil (user-round) · Dashboard (layout-grid) · Cursos (library) · Mis favoritos (star) · Recursos (notebook-text) · Exámenes (file-text) · Feedback (message-square) · Plan de estudio (clipboard-list) · Progreso (trending-up) · Certificados (award) · Actividades (gamepad-2) · Traductor (languages) · Tutor IA (sparkles) · Corrector de ortografía (pen-line) · Soporte y Guía (circle-help).

REGLAS DEL ESTUDIANTE: no crea ni publica contenido del catálogo (sin «+ Crear», sin Publicar, sin Editar del catálogo). Los ejercicios se RESUELVEN (radios, casillas o texto + «Comprobar» con resultado Correcto / Incorrecto en banner) y nunca se muestran resueltos.

| N.º | Sección | Plantillas | Alertas | Contenido propio |
|---|---|---|---|---|
| 23 | Mi perfil | P2 · P4 · P5 | 2, 3, 6, 7 | Igual que la fila 1 con rol «Estudiante». |
| 24 | Dashboard | KPI + tarjetas | 6 | KPI (cursos en curso, racha, exámenes aprobados, nivel actual) · «Continuar donde lo dejaste» con barras · recomendaciones con enlace. |
| 25 | Cursos | P1 en tarjetas · P2 | 1, 3, 6 | Tarjetas de catálogo con estrella de favorito · Detalle: temario (Completado / En curso / Bloqueado) y «Inscribirme» (gratis, o pago con Mercado Pago en modal) → toast «Inscripción realizada» → botón «Continuar». |
| 26 | Mis favoritos | P1 en tarjetas | 3 | Igual que la fila 13. |
| 27 | Recursos | P1 en tarjetas · P2 en cada subsección | 6 | Pestañas en fila; el detalle muestra el contenido para aprender y practicar. |
| 27.1 | Recursos · Vocabulario | P1 · P2 | — | Ficha palabra · IPA · traducción · 🔊 normal y lento · ejemplos. |
| 27.2 | Recursos · Gramática | P1 · P2 | — | Uso, fórmula, afirmativa, negativa, interrogativa y ejemplos con 🔊. |
| 27.3 | Recursos · Frases | P1 · P2 | — | Frase, IPA, traducción y audio. |
| 27.4 | Recursos · Pronunciación | P1 · P2 | — | Fonema, imagen o video de la boca y palabras con 🔊. |
| 27.5 | Recursos · Ejercicios | P1 · P2 (resolver) | 6 | Ejercicio para resolver + «Comprobar» con feedback. |
| 27.6 | Recursos · Traducción | P1 · P2 | — | Texto original y traducción lado a lado con 🔊. |
| 27.7 | Recursos · Errores comunes | P1 · P2 | — | Error, forma correcta y explicación. |
| 28 | Exámenes | P1 en tarjetas · P2 · Presentar · Resultado | 6 | Detalle con qué evalúa e intentos · Presentar: temporizador, barra «Pregunta N de M», navegación por número, Anterior / Siguiente, «Entregar» con confirmación · Resultado: puntaje, Aprobado/Reprobado, intentos usados de 3, «Reintentar» (bloqueado con motivo tras 3) y feedback por pregunta. |
| 29 | Feedback | P1 · P2 | — | Examen, idioma, nivel, puntaje, fecha, resultado · Detalle con feedback de la IA por pregunta. |
| 30 | Plan de estudio | P1 · P2 | — | Tema, idioma, nivel, precisión (barra), recomendación · Detalle con «Ir a practicar». |
| 31 | Progreso | KPI + gráficos | — | Precisión media, horas, racha, posición · tendencia semanal · distribución por nivel · tabla de posiciones. |
| 32 | Certificados | P1 · P2 | 6 | Mis certificados (diploma con diseño propio), «Descargar PDF» y caja «Verificar un certificado». |
| 33 | Actividades | P1 en tarjetas · P2 en cada subsección | 6 | Pestañas en fila; el detalle es la actividad para jugar o resolver. |
| 33.1 | Actividades · Práctica | P1 · P2 (resolver) | 6 | Ejercicios con «Comprobar» y feedback. |
| 33.2 | Actividades · Juegos | P1 · P2 (jugar) | — | Flashcards (voltear, «Lo sé», «Repasar», contador) y demás juegos. |
| 33.3 | Actividades · Diálogos | P1 · P2 | — | Guion con IPA, traducción y 🔊 por línea. |
| 33.4 | Actividades · Gramática | P1 · P2 | — | Ficha de gramática + ejercicio. |
| 33.5 | Actividades · Poliglota | P1 · P2 | — | Tabla comparativa en 7 idiomas con 🔊. |
| 33.6 | Actividades · Lectura / Dictado | P1 · P2 | — | Lector con reproductor (anterior, reproducir/pausa, siguiente, repetir, velocidad, mostrar IPA) y frase actual resaltada. |
| 33.7 | Actividades · Canciones | P1 · P2 | — | Letra con IPA y traducción lado a lado y audio. |
| 34 | Traductor | Pantalla única · P5 | 1, 3 | Igual que la fila 18; «Aprender» guarda la palabra en su vocabulario («Creado con éxito»). |
| 35 | Tutor IA | Pantalla única · P4 · P5 | 1, 2, 3 | Igual que la fila 19. |
| 36 | Corrector de ortografía | Pantalla única · P5 | 2, 3 | Igual que la fila 20. |
| 37 | Soporte y Guía | P1 · P2 | — | FAQ con buscador y categorías, manual del estudiante y chat «Agente Guía» (sin CRUD). |
| 38 | Notificaciones (campana) | P1 · P5 | 3, 6 | Panel de la campana y bandeja (sin «Enviar aviso»). |

PROTOTIPO NAVEGABLE: aside (hover → clic) → Cursos → detalle → Inscribirme → «Inscripción realizada» → Recursos 27.5 → resolver → «Comprobar» → Exámenes → presentar → entregar → resultado → Actividades 33.2 → flashcards.
```
