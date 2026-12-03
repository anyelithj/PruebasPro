# Prompt para diseñar el panel ADMINISTRADOR de «Aula de Idiomas» en Figma (tema CLARO primero)

> **Cómo usarlo:** copia el **Prompt maestro** (sección 1) en Figma Make / Figma AI o entrégalo a quien diseñe. Después pega, **una por una**, las secciones de la 2 a la 4 («Ahora diseña…»). Si la herramienta tiene límite de texto, pega cada módulo de la sección 3 por separado.
> **Alcance de esta versión (revisión 2026-11-18):** solo el **rol ADMINISTRADOR** y su **panel admin**, en **tema CLARO** primero. El tema oscuro, el responsive y los demás roles se piden después (sección 5), cuando el claro esté aprobado.
> Todo sale del código real del proyecto (colores, tipografía, menú del administrador, rutas y reglas de negocio), así que lo diseñado coincide con Next.js 16 y Angular 22. Lo marcado **(propuesta)** es una mejora de diseño que el código todavía no tiene: dibújala, pero como variante aparte.

---

## 1. Prompt maestro (pégalo primero)

```text
Actúa como diseñador UI/UX senior especializado en dashboards administrativos y sistemas CRUD de plataformas educativas (LMS), con dominio de Atomic Design, accesibilidad WCAG 2.1 AA y design systems en Figma (variables, componentes, variantes y auto layout).

PROYECTO
«Aula de Idiomas»: plataforma web para aprender 7 idiomas (inglés, francés, alemán, español, portugués, chino y ruso) por niveles MCER A1–C2. Interfaz en español (con opción de inglés).

ALCANCE DE ESTA ENTREGA (respétalo al pie de la letra)
1) SOLO el rol ADMINISTRADOR y su panel admin (no diseñes pantallas de estudiante, docente ni la landing).
2) SOLO el TEMA CLARO. Crea las variables de color con un modo «Light» bien nombrado para que el modo «Dark» se agregue después sin rehacer nada.
3) Desktop primero: frame 1440 × 1024, rejilla de 12 columnas, márgenes 32 px, gutter 24 px; todo con auto layout y restricciones (el responsive se pide después).
4) Cada sección del menú se diseña COMPLETA: todas sus pantallas CRUD (Listar · Crear · Borrador · Ver detalle · Editar · Eliminar) y todos sus estados (vacío · cargando · error · éxito).

DESIGN SYSTEM — TEMA CLARO (página «00 · Fundamentos» y «01 · Componentes»)
Colores (variables, modo Light):
- Marca: primary #6366F1 · primary-dark #4F46E5 · primary-light #818CF8 · texto sobre primario #FFFFFF · degradado de marca 135° #6366F1 → #8B5CF6.
- Superficies: fondo #F4F2FF · superficie #FFFFFF · superficie 2 #EEF0FF · borde rgba(108,60,225,0.18).
- Texto: principal #1E1B4B · secundario #5A6180.
- Estados: éxito #22C55E · aviso #F59E0B · peligro #EF4444 · información #1B7EC8 (siempre con icono + texto, nunca solo color).
- Niveles MCER (chip con el texto del nivel): A1 #22C55E · A2 #14B8A6 · B1 #1B7EC8 · B2 #8B5CF6 · C1 #EC4899 · C2 #D4A017.
- Avatar del rol administrador: degradado 135° #F59E0B → #EF4444.
- Contraste mínimo 4.5:1 en texto normal y 3:1 en texto grande e iconos (sobre #F4F2FF y #FFFFFF).
Tipografía: Inter. Display 40/48 bold · H1 32/40 bold · H2 24/32 semibold · H3 20/28 semibold · Cuerpo 16/24 · Pequeño 14/20 · Meta 12/16. IPA en monoespaciada (JetBrains Mono) para /ˈæp.əl/.
Espaciado base 4 px (4, 8, 12, 16, 24, 32, 48, 64). Radios: 8 controles · 12 tarjetas · 16 paneles · pill chips. Sombras suaves de 2 niveles. Iconos Lucide 20 px, trazo 1.5–2 px.
Movimiento: 150–250 ms; nada se mueve solo más de 5 s; respetar «reducir movimiento».

COMPONENTES BASE (variantes y estados default / hover / foco visible / activo / deshabilitado / cargando / error)
Botón (primario, secundario, contorno, fantasma, peligro; sm/md/lg; solo icono con tooltip) · Input, textarea, select, buscador, combo con búsqueda, multiselect de idiomas, switch, checkbox, radio · Chip de idioma (bandera + código EN, FR, DE, ES, PT, ZH, RU) · Chip de nivel MCER · Badge de estado editorial (Borrador, Generado por IA, Requiere revisión, Revisado, Aprobado, Publicado, Archivado) con icono + texto · Tarjeta KPI · Tabla de datos (cabecera ordenable, acciones por fila, selección múltiple, paginación «Anterior · Página N de M · Siguiente», skeleton) · Panel de filtros (Buscar · Idioma · Nivel · filtros propios · Filtrar · Limpiar) · Pestañas · Breadcrumb · Modal (confirmación, formulario, resultado) · Toast (éxito, error, «Deshacer») · Menú desplegable · Panel desplegable de notificaciones · Tooltip · Barra de progreso · Avatar · Stepper · Subida de archivos (arrastrar y soltar) · Editor enriquecido · Reproductor de audio · Estado vacío con ilustración y llamada a la acción · Línea de estados editoriales.

COMPONENTE «PALABRA CON PRONUNCIACIÓN» (en todo lo que muestre un idioma extranjero)
Línea 1 texto original · Línea 2 IPA entre barras en monoespaciada (interruptor UK / US en inglés) · Línea 3 traducción al español en cursiva · a la derecha 🔊 «Escuchar» y 🐢 «Lento» (0.7×), con aria-label «Escuchar “apple”». En chino además pinyin; en ruso transliteración opcional.

SHELL DEL PANEL ADMIN (plantilla «02 · Shell admin»)
- Barra lateral 264 px (plegable a 72 px): logo «Aula de Idiomas», tarjeta del usuario (avatar con degradado del rol, nombre, «Administrador») y el menú EN ESTE ORDEN con icono Lucide:
  Mi perfil (user-round) · Dashboard (layout-grid) · Gestión (users) · Estudiantes (graduation-cap) · Reportes (chart-column) · Tareas automáticas (clipboard-list) · Cursos (library) · Mis favoritos (star) · Recursos (notebook-text) · Exámenes (file-text) · Certificados (award) · Actividades (gamepad-2) · Traductor (languages) · Tutor IA (sparkles) · Corrector de ortografía (pen-line) · Soporte y Guía (circle-help).
  Ítem activo: fondo primario suave + barra lateral de 3 px + texto en negrita (no solo color).
- Barra superior 64 px: buscador global · CAMPANA DE NOTIFICACIONES (ver sección 2, es obligatoria en todas las pantallas) · carrito · selector de tema · selector de idioma ES/EN · menú de perfil.
- Contenido: breadcrumb + H1 + subtítulo + acciones principales a la derecha; debajo tarjetas.
- Widget flotante abajo a la derecha: «Agente Guía».
- Accesibilidad: «Saltar al contenido», foco visible 2 px primario, landmarks (header, nav, main), orden de tabulación lógico.

PATRÓN CRUD OBLIGATORIO (cada módulo lo aplica completo; nombra los frames «Módulo / Pantalla / Estado»)
1. LISTAR: panel de filtros + tabla o rejilla; columnas propias; badge de estado; chips de idioma y nivel; acciones por fila (Ver · Editar · Publicar/Despublicar · Eliminar) como iconos con tooltip (el texto aparece al pasar el ratón o al enfocar con Tab; si «Publicar» está bloqueado, el tooltip dice por qué); selección múltiple con acciones en lote; paginación. Frames: «Listar / Con datos», «Listar / Vacío», «Listar / Cargando», «Listar / Error», «Listar / Filtrado sin resultados».
2. CREAR: asistente por pasos (1. Idioma y nivel · 2. Contenido · 3. Revisión) con tres caminos en tarjetas grandes: «Escribir a mano», «Importar» (Excel, CSV, Word, PDF, imagen con OCR o enlace web) y «Generar con IA» (tema, cantidad, «La IA está escribiendo…» con barra de progreso). Validación en línea; obligatorios marcados con texto; botón fijo abajo «Guardar como borrador». Frames: «Crear / Paso 1», «Crear / Paso 2», «Crear / Paso 3», «Crear / Error de validación».
3. BORRADOR (antes de publicar): todo lo creado nace como Borrador. Pantalla «Borrador» con banda superior «Borrador — aún no lo ven los estudiantes», línea de estados (Borrador → Generado por IA → Requiere revisión → Revisado → Aprobado → Publicado → Archivado), checklist de lo que falta y botones «Seguir editando», «Enviar a revisión» y «Publicar» (deshabilitado con el motivo visible si falta algo, p. ej. «El curso aún no tiene examen final»). Incluye «Bandeja de revisión» (pendientes, vista lado a lado contenido + checklist: idioma, IPA, traducción, licencia, nivel) con «Aprobar y publicar», «Devolver con comentarios» (modal con motivo obligatorio) y «Rechazar».
4. VER DETALLE: cabecera con título, chips, badge y acciones; pestañas Contenido · Vista previa (como la verá el estudiante, con IPA, traducción y sonido) · Historial de versiones · Traza de IA (modelo, tokens, tiempo, avisos).
5. EDITAR: se abre en una VENTANA MODAL sobre la lista o el detalle (título «Editar: <registro>», cerrar con X o Esc; al guardar o cancelar se cierra y la lista se actualiza) con el mismo formulario que crear en dos columnas (editor | vista previa en vivo), aviso «Cambios sin guardar», «Guardar» y «Cancelar». Frames: «Editar / Normal», «Editar / Cambios sin guardar», «Editar / Guardado (toast)».
6. ELIMINAR: modal con el nombre del registro, la consecuencia explicada, motivo cuando aplique y botón rojo «Eliminar»; después toast «Eliminado» con «Deshacer» si es borrado lógico. Frames: «Eliminar / Confirmar», «Eliminar / Hecho».

ENTREGABLES EN FIGMA
Páginas: 00 Fundamentos · 01 Componentes · 02 Shell admin · 03 Notificaciones · 04 Módulos admin (una sección por ítem del menú, en el mismo orden) · 05 Prototipo. Solo tema claro. Capas y frames en español «Módulo / Pantalla / Estado». Prototipo navegable: Dashboard → campana → Notificaciones → Enviar aviso; Gestión → Usuarios (listar → crear → detalle → editar → eliminar); Cursos (listar → crear → borrador → revisión → publicar → editar → eliminar).
```

---

## 2. ⭐ Notificaciones — campana del topbar, bandeja y «Enviar aviso» (pega después del Prompt maestro)

> Énfasis de esta revisión: es lo que ya funciona de punta a punta en el código (NestJS `modules/notifications`, Next.js `PortalTopbar`, Angular `/notificaciones` y `/notificaciones/enviar`, RF-61, RF-62, RF-63 y RF-152). Diséñalo exactamente así.

```text
Ahora diseña, en tema CLARO y desktop 1440, el sistema de NOTIFICACIONES del administrador. Página «03 · Notificaciones».

A) CAMPANA EN LA BARRA SUPERIOR (componente con variantes, aparece en TODAS las pantallas)
- Botón redondo 36 px con icono bell; nombre accesible «Notificaciones (3)» cuando hay no leídas.
- Globo rojo #EF4444 arriba a la derecha con el número (de 1 a 9, y «9+» desde 10); sin no leídas no hay globo.
- Variantes: «Sin avisos», «Con no leídas», «Abierta», «Cargando», «Error».
- Panel desplegable (320 px, máx. 320 px de alto con scroll):
  · Cabecera: «Notificaciones» en negrita + enlace «Marcar todas como leídas» (solo si hay no leídas).
  · Lista de los 20 más recientes: cada ítem con punto azul primario «no leída» (con texto oculto «no leída»), título en negrita 12 px, mensaje 11 px en texto secundario y fecha/hora en formato local 10 px.
  · Al pulsar un ítem: queda leído AL INSTANTE (desaparece el punto y baja el contador) y, si tiene enlace interno, navega a él.
  · Estados: vacío «No tienes notificaciones.», error en rojo «No se pudieron cargar las notificaciones.».
  · Pie: «Ver todas» → bandeja completa.
  · Tiempo real: un aviso nuevo entra arriba sin recargar (muestra el frame «Llega un aviso en vivo»; el resaltado de 2 s del ítem nuevo es propuesta).

B) BANDEJA COMPLETA /notificaciones — «LISTAR»
- Cabecera: H1 «Notificaciones» + subtítulo «3 sin leer»; acciones a la derecha: badge informativo «En vivo», botón primario «Enviar aviso» (solo administrador), «Marcar todas como leídas» (contorno, si hay no leídas) y «Borrar leídas» (fantasma, si hay leídas).
- Debajo, grupo de dos botones tipo pestaña «Todas · No leídas» (el activo con fondo primario y texto blanco; aria-pressed).
- Lista: punto de estado (primario = no leída, gris = leída) + título (con «(no leída)» para lector de pantalla) + mensaje + fecha; a la derecha acciones «Abrir» (fantasma, solo si tiene enlace), «Marcar como leída» (contorno, solo no leídas) y «Eliminar» (texto rojo, nombre accesible «Eliminar «título»»).
- Paginación: botón «Cargar más» centrado bajo la lista (estado cargando con spinner); desaparece cuando no hay más.
- Frames: «Notificaciones / Listar / Todas», «… / No leídas», «… / Vacío», «… / Cargando», «… / Error con Reintentar», «… / Cargar más (cargando)».

C) ELIMINAR Y BORRAR LEÍDAS — «ELIMINAR»
- «Eliminar» de una fila: desaparece al instante (optimista); si el servidor falla, vuelve y aparece un aviso rojo arriba de la lista.
- «Borrar leídas»: confirmación «¿Eliminar todas las notificaciones leídas? Las pendientes se conservan.» (hoy es el diálogo nativo del navegador; el modal propio con «Cancelar» y botón rojo «Eliminar» y el toast «Notificaciones leídas eliminadas» son propuesta).
- Frames: «Notificaciones / Eliminar / Confirmar borrar leídas», «… / Error al eliminar».

D) ENVIAR AVISO /notificaciones/enviar — «CREAR» (solo ADMINISTRADOR)
- Enlace «← Volver a la bandeja», H1 «Enviar aviso», subtítulo «Llega al instante a la campana de los destinatarios (y por correo si lo marcas).»
- Formulario en una columna (máx. 672 px):
  · «Destinatarios» (radio): Todos los usuarios activos · Un rol · Un usuario (ID).
  · Si «Un rol»: select «Rol» (Estudiantes · Docentes · Administradores).
  · Si «Un usuario»: buscador «Buscar usuario por nombre o correo» (desde 2 letras): lista de coincidencias «Nombre Apellido · correo · rol» (solo activos); al elegir queda un chip «Destinatario: …» con «Cambiar»; sin coincidencias «Ningún usuario activo coincide.».
  · «Título» (3–120 caracteres, con contador) · «Mensaje» (textarea, 3–1000 caracteres, con contador).
  · «Enlace interno (opcional)» con placeholder «/cursos» y ayuda «Ruta del sitio que abre el aviso»; error si es un enlace externo.
  · Checkbox «Enviar también por correo».
  · Botón primario «Enviar» (estado «Enviando…» con spinner).
- (propuesta) Vista previa a la derecha: cómo se verá el ítem en la campana con el título y el mensaje escritos.
- Frames: «Enviar aviso / Vacío», «… / A todos», «… / A un rol», «… / A un usuario», «… / Error de validación» (mensaje «Revisa los campos marcados.» y campos con borde rojo + icono), «… / Enviando», «… / Enviado» (mensaje verde «Aviso enviado a 128 usuario(s).»), «… / Error del servidor».

E) DETALLE Y EDICIÓN
- Un aviso no se edita después de enviado (es un mensaje, no un contenido): el «detalle» es el ítem abierto en la bandeja con su enlace. No diseñes pantalla de edición; añade en el frame «Enviar aviso / Vacío» una nota visible: «Los avisos enviados no se pueden editar; envía uno nuevo con la corrección.»
```

---

## 3. Módulos del administrador — una sección por ítem del menú (tema CLARO)

```text
Ahora diseña, con el shell, la campana y el patrón CRUD ya definidos, CADA sección del menú del ADMINISTRADOR en desktop 1440 y tema CLARO. Para cada una entrega TODAS las pantallas listadas (las que dicen «CRUD completo» llevan Listar · Crear · Borrador · Ver detalle · Editar · Eliminar con sus estados).

1. MI PERFIL
- Ver perfil: avatar, nombre, correo, rol «Administrador», idioma de la interfaz, tema, fecha de alta.
- Editar perfil: nombre, usuario público, biografía, foto (subir/recortar); «Guardar» y «Cancelar»; aviso de cambios sin guardar.
- Seguridad: cambiar contraseña (medidor de fuerza), verificación en dos pasos con código OTP de 6 dígitos al correo (activar / código / activado), sesiones activas con «Cerrar sesión» por dispositivo.
- Preferencias: idioma ES/EN, tema (claro, oscuro, sepia, alto contraste, enfoque profundo, VR), acento UK/US y (propuesta) recibir avisos por correo.
- Zona de peligro: «Eliminar mi cuenta» con modal (escribir la palabra ELIMINAR para confirmar).

2. DASHBOARD
- 4 KPI: estudiantes activos, cursos publicados, exámenes realizados hoy, ingresos del mes (variación ↑↓ con texto).
- Barras de actividad por día (filtro 7/30/90 días), anillo por nivel MCER (leyenda en texto), tabla «Últimos usuarios», lista «Contenido pendiente de revisión» con «Revisar», top 5 estudiantes, panel de tareas automáticas con su último resultado y (propuesta) tarjeta «Últimos avisos enviados» con enlace a Notificaciones.
- Estados: cargando (skeleton), sin datos, error.

3. GESTIÓN (pestañas: Usuarios · Exámenes · Cursos · Contenido · Actividades · Certificados)
- USUARIOS — CRUD completo:
  · Listar: columnas nombre, correo, rol (Estudiante/Docente/Administrador), sección, estado (Activo/Inactivo), último acceso; filtros por rol, sección y búsqueda; acciones Ver · Editar · Activar/Desactivar · (propuesta) Enviar aviso con ese usuario ya elegido · Eliminar.
  · Crear: nombre, apellido, correo, rol, sección, teléfono y contraseña temporal (o «enviar invitación por correo»).
  · Borrador: no aplica (un usuario se crea activo) — muestra en su lugar «Invitación pendiente» hasta que el usuario entra por primera vez.
  · Ver detalle: datos, rol, estado, progreso, pagos, certificados, sesiones y (propuesta) avisos recibidos.
  · Editar: mismos campos que crear (sin contraseña) + cambiar rol con confirmación.
  · Desactivar/Reactivar: modal con la consecuencia («No podrá iniciar sesión»); Eliminar = desactivación lógica con «Deshacer».
- Las demás pestañas muestran el «Listar» de su módulo (secciones 7, 9, 10, 11 y 12) con un acceso directo a «Crear».

4. ESTUDIANTES
- Listar: progreso por curso (barra con %), nivel, último examen, precisión; filtros idioma, nivel, sección.
- Ver detalle: historial de exámenes (puntaje y fecha), temas débiles (barras de precisión por tema con recomendación), plan de estudio sugerido por la IA y (propuesta) botón «Enviar aviso».
- Estados: vacío, cargando, error.

5. REPORTES
- Filtros de periodo y tipo; gráficos de usuarios, inscripciones, exámenes y pagos.
- «Exportar» (PDF o Excel) → estado «Generando…» en vivo → aviso en la campana «Tu reporte está listo» con enlace de descarga.
- Lista de exportaciones: formato, fecha, estado (En cola · Generando · Listo · Error), «Descargar» y «Eliminar» (modal).

6. TAREAS AUTOMÁTICAS
- Listar: nombre (purga de sesiones, limpieza de tokens, envío de correos, reindexado de la ayuda), frecuencia en texto legible, última ejecución, resultado (éxito/error con badge) y «Ejecutar ahora».
- Ver detalle: log de la última ejecución, historial y duración.
- Bandeja de salida de correos: pendientes · enviados · fallidos, con «Reintentar» en los fallidos.

7. CURSOS — CRUD completo
- Listar: tarjetas con portada del color del idioma, código del idioma, nivel, precio (gratis / con descuento), estudiantes, valoración y estado editorial; alternar vista tabla/tarjetas.
- Crear: asistente (idioma y nivel → datos: título, descripción, portada, precio → temario).
- Borrador: banda «Borrador», checklist (portada, temario con al menos un módulo, examen final, precio) y «Publicar» deshabilitado con el motivo hasta que esté completo; «Enviar a revisión».
- Ver detalle: pestañas Información · Temario (módulos → unidades → lecciones, ordenables por arrastre, estados Completado / En curso / Bloqueado) · Material (video, PDF, imagen, audio, enlace con progreso de subida) · Estudiantes · Valoraciones · Historial.
- Editar: dos columnas con vista previa; lección con visor de PDF y lectura en voz alta con resaltado.
- Eliminar/Archivar: modal (si tiene estudiantes inscritos solo se puede archivar, con el motivo visible).

8. MIS FAVORITOS
- Rejilla de cursos marcados con ⭐, reacciones 👍 ❤️ con contador, quitar de favoritos (toast con «Deshacer») y vacío «Aún no tienes favoritos».

9. RECURSOS (contenido curricular) — CRUD completo
- Listar: 8 tipos con icono (Regla gramatical, Vocabulario, Frases, Traducción, Pronunciación, Errores comunes, Ejercicio, Rúbrica); filtros idioma, nivel, tipo, habilidad y estado editorial.
- Crear: a mano, importado o con IA en lotes (el nivel MCER se fija solo desde el tema del catálogo y se muestra bloqueado con la explicación).
- Borrador + Bandeja de revisión editorial con el checklist (idioma, IPA, traducción, licencia, nivel).
- Ver detalle: ficha de VOCABULARIO de ejemplo «apple» · /ˈæp.əl/ · «manzana» · 🔊 · 🍎 · ejemplos con IPA y sonido; ficha de PRONUNCIACIÓN (fonema /ɒ/, imagen o video de la boca, regla, palabras de ejemplo).
- Editar (el nivel ya se puede cambiar) y Eliminar/Archivar.

10. EXÁMENES — CRUD completo
- Listar: título, idioma, nivel, categoría, dificultad, preguntas, estado.
- Crear: datos (el nivel se detecta del tema) + editor de preguntas (opción múltiple, verdadero/falso, respuesta abierta) con explicación y feedback; «Generar preguntas con IA».
- Borrador: no se publica sin al menos una pregunta válida.
- Ver detalle: vista previa en modo estudiante con temporizador y barra de progreso; resultados con feedback pedagógico por pregunta.
- Editar y Eliminar (si ya tiene intentos, solo archivar).

11. CERTIFICADOS
- Listar: estudiante, curso, nivel, código, fecha, estado (Válido/Revocado).
- Emitir (Crear): elegir estudiante y curso; solo si el curso está al 100 % y el examen final aprobado (≥ 70 %, máximo 3 intentos) — si no, el botón queda deshabilitado con el motivo.
- Ver detalle: diploma con cabecera del color del nivel MCER, nombre, curso, nivel, código y QR de verificación pública, sello de anclaje en blockchain Sepolia.
- Revocar (Eliminar lógico): modal con motivo obligatorio; el estudiante recibe un aviso en la campana.

12. ACTIVIDADES (pestañas: Práctica · Juegos · Diálogos · Gramática · Poliglota · Lectura · Música) — CRUD completo por tipo
- Listar por pestaña con filtros idioma, nivel y estado.
- Crear: asistente «Crear actividad» por tipo (a mano, importada o con IA).
- Borrador y revisión antes de publicar.
- LECTURA / DICTADO: editor de frases en tabla (original · IPA · traducción · 🔊 · editar); tipo «Lectura» o «Dictado» (dictado = mínimo 3 párrafos de 5 frases, aviso claro si falta texto); vista del lector en dos columnas con reproductor (anterior, reproducir/pausa, siguiente, repetir, velocidad 0.75×/1×/1.25×, interruptor IPA).
- POLIGLOTA: tabla comparativa por concepto (emoji · inglés · alemán · francés · portugués · ruso · chino · español), cada celda con término, IPA y 🔊.
- GRAMÁTICA: ficha con uso, fórmula, afirmativa, negativa, interrogativa y ejemplos con IPA y traducción.
- JUEGOS: catálogo (flashcards, memory, bingo, clasificación rápida, tabú, 20 preguntas, role-play) y editor de mazos.
- MÚSICA y DIÁLOGOS: letra/guion con IPA y traducción lado a lado, avatar que canta/habla; subir con licencia obligatoria.
- Ver detalle, Editar y Eliminar/Archivar en todos los tipos.

13. TRADUCTOR
- Dos paneles (origen ⇄ destino con «Intercambiar»), resultado con IPA UK/US, 🔊 normal/lento, copiar, «Aprender» (al vocabulario) y traducciones recientes con «Borrar historial».

14. TUTOR IA (chat)
- Lista de conversaciones (nueva, renombrar, eliminar con modal), conversación al centro y panel «Plan de estudio / temas débiles».
- Burbujas del usuario (derecha, primario) y del tutor (izquierda, superficie); frases extranjeras con «Palabra con pronunciación»; «El tutor está escribiendo…», streaming, sugerencias en chips, micrófono, adjuntar y enviar; aviso «La IA se ejecuta en local».

15. CORRECTOR DE ORTOGRAFÍA (redacción)
- Editor del texto a la izquierda; a la derecha errores por tipo (ortografía, gramática, vocabulario, estructura) con color + icono + texto, subrayados, sugerencia, explicación en español, nivel MCER estimado y puntaje; «Aplicar corrección»; historial de correcciones con «Eliminar».

16. SOPORTE Y GUÍA
- FAQ por categoría con buscador y acordeones; manual de usuario por rol; chat con el «Agente Guía».
- Admin: CRUD completo de preguntas frecuentes (Listar · Crear · Borrador · Ver · Editar · Eliminar) y botón «Reindexar el manual» con estado «Reindexando…» y resultado.
```

---

## 4. Checklist del tema claro (antes de pedir el oscuro)

```text
Verifica en cada pantalla del administrador: tema claro con variables (sin colores sueltos) · campana visible con su contador · estados vacío, cargando, error y éxito · CRUD completo donde se pidió (Listar, Crear, Borrador, Ver detalle, Editar, Eliminar) · foco visible y orden de tabulación · contraste AA sobre #F4F2FF y #FFFFFF · todo término extranjero con IPA, traducción y 🔊 · estado editorial con texto (no solo color) · acciones peligrosas con confirmación · capas «Módulo / Pantalla / Estado» · componentes con variantes · auto layout en todo.
```

---

## 5. Después del tema claro (pídelo solo cuando esté aprobado)

```text
1) TEMA OSCURO: agrega el modo «Dark» a las mismas variables y cambia el modo en cada frame (no dupliques pantallas a mano): fondo #0A0A1A · superficie #1A1A2E · superficie 2 #16213E · texto #F1F0FF · texto secundario rgba(255,255,255,0.55) · borde rgba(108,60,225,0.20). Revisa el contraste AA otra vez, sobre todo el globo rojo de la campana y los chips MCER.
2) RESPONSIVE: tablet 1024 (barra lateral plegada a iconos, 8 columnas) y móvil 390 (menú hamburguesa, 4 columnas, márgenes 16 px; tablas → tarjetas con acciones en «⋯»; la campana abre un panel a pantalla completa; formularios en una columna; áreas táctiles ≥ 44 × 44 px; sin scroll horizontal).
3) OTROS ROLES: estudiante y docente se piden en una entrega aparte. La landing pública, el login y el registro están en la sección 6.
```

---

## 6. Páginas públicas — Landing, Iniciar sesión y Registro (tema CLARO · pega después del Prompt maestro)

```text
Diseña las 3 pantallas públicas con las MISMAS variables del Prompt maestro (tema claro primero), en escritorio 1440 y móvil 390. Sin barra lateral: barra pública superior con logo «Aula de Idiomas», enlaces ancla (Cómo funciona · Idiomas · Niveles · Precios · Preguntas), selector de idioma de la interfaz y de tema, y botones «Iniciar sesión» (outline) y «Crear cuenta» (primario). En móvil la barra se pliega a menú hamburguesa.

A) LANDING «/» — secciones en este orden, cada una con su <h2> y ancla:
1. HERO: titular de valor + subtítulo + CTA «Empieza gratis» (primario) y «Ver cómo funciona» (outline) + ilustración o mockup del portal; chips de los 7 idiomas (EN · FR · DE · IT · PT · RU · ES) con su bandera textual y el código.
2. CÓMO FUNCIONA: 3–4 pasos numerados (elige idioma y nivel → aprende con cursos y actividades → practica con IA → certifícate) con icono SVG por paso.
3. IDIOMAS: rejilla de tarjetas (una por idioma) con nombre, código y nº de cursos; cada tarjeta enlaza a /idiomas/:lang.
4. NIVELES MCER: A1 → C2 en fila (en móvil en columna) con el color de cada nivel (mismo mapa que los chips MCER y la tarjeta teñida) y una frase «qué sabrás hacer»; el nivel siempre en texto, no solo color.
5. IA LOCAL Y PRIVACIDAD: bloque destacado — la IA corre en el servidor del aula (Ollama), los textos no salen a terceros.
6. PRECIOS: 2–3 planes en tarjetas (gratis · pago), el recomendado resaltado con borde y etiqueta «Recomendado»; botón por plan; pagos con Mercado Pago (Colombia) indicados con texto.
7. PREGUNTAS FRECUENTES: acordeón accesible (botón con aria-expanded, se abre con teclado).
8. CTA FINAL + PIE: titular corto + «Crear cuenta»; pie con enlaces (Términos, Privacidad, contacto) y © del año.
Estados: carga con esqueletos en la rejilla de idiomas y precios. SEO: un solo <h1> (el del hero), títulos jerárquicos, textos alternativos.

B) INICIAR SESIÓN «/login» — tarjeta centrada (máx. 440 px) sobre fondo con degradado suave de marca:
- Título «Iniciar sesión» + subtítulo; campos Email y Contraseña (con botón mostrar/ocultar de nombre accesible), casilla «Recordarme», enlace «¿Olvidaste tu contraseña?» y botón primario «Entrar» a todo el ancho (estado «Entrando…» con spinner y deshabilitado).
- Separador «o» + botón «Continuar con Google» (logo oficial, outline) + opción «Recibir enlace mágico por email».
- Paso 2FA: si la cuenta lo tiene, la misma tarjeta cambia a «Código de verificación» con 6 casillas OTP (pegar el código completo funciona), contador de reenvío y «Volver».
- Errores: mensaje bajo cada campo (aria-describedby) y alerta general (role="alert") para credenciales inválidas, cuenta sin verificar (con «Reenviar verificación») o demasiados intentos. Pie: «¿No tienes cuenta? Crear cuenta».

C) REGISTRO «/register» — misma tarjeta (máx. 520 px), formulario en una columna (dos columnas Nombre | Apellido desde 640 px):
- Nombre, Apellido, Email, Teléfono (opcional, con prefijo de país), Contraseña con medidor de fortaleza en texto («Débil / Media / Fuerte», no solo color) y lista de requisitos que se marcan al cumplirse, Confirmar contraseña.
- Casilla obligatoria «Acepto los Términos y la Política de privacidad» (enlaces a /terms en pestaña nueva).
- Botón primario «Crear cuenta» a todo el ancho + «Continuar con Google»; pie «¿Ya tienes cuenta? Inicia sesión».
- Éxito: pantalla «Revisa tu correo» con el email enmascarado, botón «Reenviar» con contador y enlace a /verify-email.
A11y (las 3): etiquetas visibles en todos los campos, autocomplete correcto (email, current-password, new-password, given-name, family-name, tel), foco visible, orden de tabulación lógico, contraste AA, áreas táctiles ≥ 44 px, sin scroll horizontal en 390 px. Capas «Pública / Pantalla / Estado» (vacío · cargando · error · éxito).
```
