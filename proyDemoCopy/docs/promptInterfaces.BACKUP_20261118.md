# Prompt para diseñar las interfaces de «Aula de Idiomas» en Figma

> **Cómo usarlo:** copia el **Prompt maestro** (sección 1) en Figma Make / Figma AI o entrégalo a quien diseñe. Si la herramienta tiene límite de texto, pega primero el Prompt maestro y luego, **una por una**, las secciones de la 2 a la 5 («Ahora diseña…»).
> Todo se basa en el código real del proyecto: colores, temas, tipografía y menú del rol administrador. Así lo que se diseñe en Figma coincide con Next.js 16 y Angular 22.

---

## 1. Prompt maestro (pégalo primero)

```text
Actúa como diseñador UI/UX senior especializado en plataformas educativas (LMS), dashboards administrativos y sistemas CRUD, con dominio de Atomic Design, accesibilidad WCAG 2.1 AA, diseño responsive y design systems en Figma (variables, componentes, variantes y auto layout).

PROYECTO
«Aula de Idiomas»: plataforma web para aprender 7 idiomas (inglés, francés, alemán, español, portugués, chino y ruso) por niveles MCER A1–C2, con cursos, recursos curriculares, exámenes, certificados, actividades (juegos, música, diálogos, lectura, dictado, poliglota, gramática), traductor con pronunciación IPA, tutor con IA, corrector de redacciones y centro de ayuda. Idioma de la interfaz: español (con opción de inglés).

ALCANCE DE ESTA ENTREGA
1) Web DESKTOP primero (frame 1440 × 1024, rejilla de 12 columnas, márgenes 32 px, gutter 24 px). Después se adapta a tablet (1024) y móvil (390), así que todo debe construirse con auto layout y restricciones responsive desde el inicio.
2) Rol ADMINISTRADOR.
3) Modo CLARO y modo OSCURO para todo el panel admin (variables de color de Figma con dos modos: Light / Dark).
4) Landing page pública (claro y oscuro).

DESIGN SYSTEM (créalo primero como página «00 · Fundamentos» y «01 · Componentes»)
Colores (variables):
- Marca: primary #6366F1 · primary-dark #4F46E5 · primary-light #818CF8 · texto sobre primario #FFFFFF · degradado de marca 135° #6366F1 → #8B5CF6.
- Claro: fondo #F4F2FF · superficie #FFFFFF · superficie 2 #EEF0FF · texto #1E1B4B · texto secundario #5A6180 · borde rgba(108,60,225,0.18).
- Oscuro: fondo #0A0A1A · superficie #1A1A2E · superficie 2 #16213E · texto #F1F0FF · texto secundario rgba(255,255,255,0.55) · borde rgba(108,60,225,0.20).
- Estados: éxito #22C55E · aviso #F59E0B · peligro #EF4444 · información #1B7EC8.
- Niveles MCER (chip con el texto del nivel, nunca solo color): A1 #22C55E · A2 #14B8A6 · B1 #1B7EC8 · B2 #8B5CF6 · C1 #EC4899 · C2 #D4A017.
- Avatar del rol administrador: degradado 135° #F59E0B → #EF4444.
- Contraste mínimo 4.5:1 en texto normal y 3:1 en texto grande e iconos, en los dos modos.
Tipografía: Inter (títulos y cuerpo). Escala: Display 40/48 bold · H1 32/40 bold · H2 24/32 semibold · H3 20/28 semibold · Cuerpo 16/24 · Pequeño 14/20 · Meta 12/16. IPA en fuente monoespaciada (JetBrains Mono o Roboto Mono) para que se lean bien los símbolos /ˈæp.əl/.
Espaciado base 4 px (4, 8, 12, 16, 24, 32, 48, 64). Radios: 8 (controles), 12 (tarjetas), 16 (paneles), pill (chips). Sombras suaves de 2 niveles. Iconos: Lucide, trazo 1.5–2 px, 20 px.
Movimiento: transiciones de 150–250 ms; nada se mueve solo más de 5 s (WCAG 2.2.2) y respetar «reducir movimiento».

COMPONENTES BASE (con variantes y estados default / hover / focus visible / activo / deshabilitado / cargando / error)
Botón (primario, secundario, contorno, fantasma, peligro; tamaños sm/md/lg; solo icono con tooltip) · Input, textarea, select, buscador, combo con búsqueda, multiselect de idiomas, switch, checkbox, radio · Chip de idioma con bandera + código (EN, FR, DE, ES, PT, ZH, RU) · Chip de nivel MCER · Badge de estado (Borrador, Generado por IA, Requiere revisión, Revisado, Aprobado, Publicado, Archivado) con icono + texto · Tarjeta de estadística (KPI con icono, valor, variación ↑↓) · Tabla de datos (cabecera ordenable, fila con acciones, selección múltiple, paginación «Anterior · Página N de M · Siguiente», estado vacío, estado cargando con skeleton) · Panel de filtros (Buscar · Idioma · Nivel · filtros propios · Filtrar · Limpiar, con pestañas de idioma debajo) · Pestañas · Breadcrumb · Diálogo modal (confirmación, formulario, resultado éxito/error) · Toast · Menú desplegable · Tooltip · Barra de progreso · Avatar · Stepper/asistente por pasos · Subida de archivos (arrastrar y soltar) · Editor de texto enriquecido · Reproductor de audio · Estado vacío con ilustración y llamada a la acción.

COMPONENTE CLAVE «PALABRA CON PRONUNCIACIÓN» (úsalo en TODO lo que muestre idioma)
Cada término, frase o ejemplo en idioma extranjero se muestra así:
- Línea 1: el texto original (con atributo de idioma).
- Línea 2: la IPA entre barras en monoespaciada y color secundario, con interruptor UK / US cuando es inglés (/ˈwɔː.tə/ · /ˈwɑː.t̬ɚ/).
- Línea 3: la traducción al español en cursiva.
- A la derecha: botón 🔊 «Escuchar» (normal) y 🐢 «Lento» (0.7×), con estado reproduciendo (ondas animadas suaves) y aria-label «Escuchar “apple”».
- Al pulsar cualquier palabra de un texto se abre una «ficha de diccionario» flotante: palabra, IPA UK/US, sonido, traducción según la frase, 2 ejemplos desplegables y botones «Aprender» (al vocabulario y al mazo) / «Aprendido».
- En chino, además del IPA, mostrar pinyin; en ruso, transliteración opcional.

LAYOUT DEL PANEL ADMIN (plantilla «Shell»)
- Barra lateral izquierda 264 px (plegable a 72 px solo iconos): logo «Aula de Idiomas», tarjeta del usuario (avatar con degradado del rol, nombre, «Administrador») y menú en este orden con icono Lucide: Mi perfil (user-round) · Dashboard (layout-grid) · Gestión (users) · Estudiantes (graduation-cap) · Reportes (chart-column) · Tareas automáticas (clipboard-list) · Cursos (library) · Mis favoritos (star) · Recursos (notebook-text) · Exámenes (file-text) · Certificados (award) · Actividades (gamepad-2) · Traductor (languages) · Tutor IA (sparkles) · Corrector de ortografía (pen-line) · Soporte y Guía (circle-help). Ítem activo con fondo primario suave + barra lateral de 3 px + texto en negrita (no solo color).
- Barra superior 64 px: buscador global de cursos, selector de tema (claro/oscuro), selector de idioma de la interfaz (ES/EN), campana de notificaciones con contador (panel desplegable con lista y «marcar todo como leído»), carrito y menú de perfil.
- Área de contenido: título de página (H1) + subtítulo + acciones principales a la derecha; debajo el contenido en tarjetas.
- Widget flotante abajo a la derecha: «Agente Guía» (burbuja de chat de ayuda).
- Enlace «Saltar al contenido», foco visible de 2 px en primario, orden de tabulación lógico, landmarks (nav, main, header).

PATRÓN CRUD COMÚN (aplícalo a cada módulo de Gestión; diseña cada pantalla como plantilla reutilizable)
1. LISTAR: panel de filtros + tabla (o rejilla de tarjetas) con columnas propias del módulo, badge de estado, chips de idioma y nivel, acciones por fila (Ver · Editar · Publicar/Despublicar · Eliminar) como iconos con tooltip, selección múltiple con acciones en lote, paginación, estados vacío / cargando / error.
2. CREAR: asistente por pasos (1. Idioma y nivel · 2. Contenido · 3. Revisión) con tres formas de crear en tarjetas grandes: «Escribir a mano», «Importar» (Excel, CSV, Word, PDF, imagen con OCR o enlace web) y «Generar con IA» (tema, cantidad, botón generar con estado «La IA está escribiendo…» y barra de progreso). Validación en línea, campos obligatorios marcados con texto, botón principal fijo abajo «Guardar como borrador».
3. VER DETALLE: cabecera con título, chips, badge de estado y acciones; pestañas Contenido · Vista previa (como la verá el estudiante, con IPA, traducción y sonido) · Historial de versiones · Traza de IA (modelo, tokens, tiempo, avisos).
4. EDITAR: mismo formulario que crear en dos columnas (editor a la izquierda, vista previa en vivo a la derecha), aviso de cambios sin guardar, «Guardar» y «Cancelar».
5. BORRADOR → APROBACIÓN → PUBLICACIÓN: línea de estados visible (Borrador → Generado por IA → Requiere revisión → Revisado → Aprobado → Publicado → Archivado). Pantalla «Bandeja de revisión» con lo pendiente, vista lado a lado (contenido + checklist de revisión: idioma correcto, IPA, traducción, licencia, nivel), botones «Aprobar y publicar», «Devolver con comentarios» (modal con motivo obligatorio) y «Rechazar». Si algo impide publicar, el botón queda deshabilitado con el motivo visible (p. ej. «El curso aún no tiene examen final»).
6. ELIMINAR: modal de confirmación con el nombre del registro, consecuencia explicada, campo de motivo cuando aplique (p. ej. revocar un certificado) y botón rojo «Eliminar»; después toast «Eliminado» con opción «Deshacer» cuando sea borrado lógico.

ENTREGABLES EN FIGMA
Páginas: 00 Fundamentos · 01 Componentes · 02 Shell admin · 03 Módulos admin (una sección por módulo) · 04 Landing · 05 Prototipo. Cada pantalla en modo claro y oscuro (mismo frame con el modo de variables cambiado). Nombra capas y frames en español con el patrón «Módulo / Pantalla / Estado» (p. ej. «Cursos / Listar / Vacío»). Conecta un prototipo navegable: Dashboard → Gestión → Cursos (listar → crear → detalle → editar → aprobar → eliminar) y Tutor IA (chat).
```

---

## 2. Módulos del administrador (pega cada bloque después del Prompt maestro)

```text
Ahora diseña, con el shell y el patrón CRUD ya definidos, estas pantallas del rol ADMINISTRADOR en desktop 1440, modo claro y oscuro:

MI PERFIL
- Ver perfil: foto/avatar, nombre, correo, rol, idioma de la interfaz, tema, fecha de alta; tarjetas de progreso y logros.
- Editar perfil: formulario (nombre, usuario público, biografía, foto), seguridad (cambiar contraseña con medidor de fuerza, activar verificación en dos pasos con código OTP de 6 dígitos al correo, sesiones activas), preferencias (idioma, tema entre 6: claro, oscuro, sepia, alto contraste, enfoque profundo, VR; acento UK/US) y zona de peligro «Eliminar mi cuenta» con modal de confirmación.

DASHBOARD
- 4 KPI arriba: estudiantes activos, cursos publicados, exámenes realizados hoy, ingresos del mes (con variación ↑↓ y texto).
- Gráfico de barras de actividad por día (filtro 7/30/90 días), anillo de distribución de estudiantes por nivel MCER (A1–C2 con leyenda en texto), tabla «Últimos usuarios», lista «Contenido pendiente de revisión» con botón «Revisar», ranking de los 5 mejores estudiantes y panel de tareas automáticas con su último resultado.

GESTIÓN (pestañas: Usuarios · Exámenes · Cursos · Contenido · Actividades · Certificados)
- USUARIOS: CRUD completo; columnas nombre, correo, rol (estudiante/docente/admin), estado (activo/inactivo), último acceso; acción «Activar/Desactivar» con confirmación; crear usuario con rol y contraseña temporal.
- Las demás pestañas enlazan a los CRUD de cada módulo (abajo).

ESTUDIANTES
- Listado con progreso por curso (barra), nivel, último examen y precisión.
- Detalle del estudiante: historial de exámenes (tabla con puntaje y fecha), temas débiles (gráfico de barras de precisión por tema con recomendación) y plan de estudio sugerido por la IA.

REPORTES
- Filtros de periodo y tipo; gráficos de usuarios, inscripciones, exámenes y pagos; botón «Exportar» (PDF o Excel) con estado «Generando…» y lista de exportaciones anteriores con descarga.

TAREAS AUTOMÁTICAS
- Tabla de tareas programadas (purga de sesiones, limpieza de tokens, envío de correos, reindexado de la ayuda): nombre, frecuencia (cron en texto legible), última ejecución, resultado (éxito/error con badge), botón «Ejecutar ahora» y detalle con el log.

CURSOS
- Catálogo admin: tarjetas con portada del color del idioma, código del idioma, nivel, precio (gratis / con descuento), estudiantes, valoración y estado.
- CRUD completo + «Temario» (lista ordenable por arrastre de módulos → unidades → lecciones con estados Completado / En curso / Bloqueado) + subida de material (video, PDF, imagen, audio, enlace) con progreso + lección con visor de PDF y lectura en voz alta con resaltado de la palabra que suena.
- Flujo de aprobación antes de publicar (no se publica sin examen final).

MIS FAVORITOS
- Rejilla de cursos marcados con ⭐, reacciones 👍 ❤️ con contador y estado vacío «Aún no tienes favoritos».

RECURSOS (contenido curricular)
- 8 tipos con icono propio: Regla gramatical, Vocabulario, Frases, Traducción, Pronunciación (fonema), Errores comunes, Ejercicio, Rúbrica.
- Listado con filtros por idioma, nivel, tipo, habilidad y estado editorial.
- Ficha de VOCABULARIO de ejemplo (úsala en vista previa): «apple» · /ˈæp.əl/ (UK) /ˈæp.əl/ (US) · «manzana» · 🔊 · emoji 🍎 · ejemplos «I eat an apple every day.» → «Como una manzana cada día.» con su IPA y sonido.
- Ficha de PRONUNCIACIÓN: fonema /ɒ/, cómo se articula (imagen o video de la boca), regla, palabras de ejemplo con IPA, traducción y sonido.
- Crear con IA en lotes y bandeja de revisión editorial con el checklist.

EXÁMENES
- CRUD de exámenes: título, idioma, nivel (se detecta del tema), categoría, dificultad, tiempo por pregunta.
- Editor de preguntas (opción múltiple, verdadero/falso, respuesta abierta) con explicación y feedback; generar preguntas con IA; vista previa en modo estudiante con temporizador y barra de progreso; resultados con feedback pedagógico por pregunta en español.

CERTIFICADOS
- Listado (estudiante, curso, nivel, código, fecha, estado válido/revocado).
- Detalle con vista del diploma (cabecera con el color del nivel MCER, nombre, curso, nivel, código y QR de verificación pública, sello de anclaje en blockchain Sepolia).
- Emitir certificado y «Revocar» con motivo obligatorio.

ACTIVIDADES (pestañas: Práctica · Juegos · Diálogos · Gramática · Poliglota · Lectura · Música)
- Asistente «Crear actividad» por tipo (a mano, importada o con IA) y CRUD de cada una.
- LECTURA / DICTADO: editor de frases en tabla (frase original · IPA · traducción · 🔊 · editar), tipo «Lectura» o «Dictado» (dictado = mínimo 3 párrafos de 5 frases, con aviso claro si falta texto), vista del lector en dos columnas (original a la izquierda, traducción a la derecha) con reproductor (anterior, reproducir/pausa, siguiente, repetir, velocidad 0.75×/1×/1.25×, interruptor IPA) y resaltado de la palabra que suena.
- POLIGLOTA: tabla comparativa por concepto (imagen/emoji · inglés · alemán · francés · portugués · ruso · chino · español), cada celda con término, IPA y 🔊; columnas reordenables.
- GRAMÁTICA: ficha con uso, fórmula, afirmativa, negativa, interrogativa y ejemplos con IPA UK/US y traducción.
- JUEGOS: catálogo (flashcards, memory, bingo, clasificación rápida, tabú, 20 preguntas, role-play) y editor de mazos.
- MÚSICA y DIÁLOGOS: letra/guion con IPA y traducción lado a lado, avatar que canta/habla y resaltado de la línea que suena; subir con licencia obligatoria.

TRADUCTOR
- Dos paneles (idioma origen ⇄ destino con botón intercambiar), resultado con IPA UK/US, 🔊 normal/lento, copiar, «Aprender» (al vocabulario) y lista de traducciones recientes.

TUTOR IA (CHAT)
- Pantalla de chat completa: lista de conversaciones a la izquierda, conversación al centro, panel derecho «Plan de estudio / temas débiles».
- Burbujas del usuario (derecha, primario) y del tutor (izquierda, superficie) con avatar; en las respuestas del tutor, cada frase en idioma extranjero usa el componente «Palabra con pronunciación» (texto, IPA, traducción, 🔊).
- Estado «El tutor está escribiendo…», respuesta en streaming, sugerencias rápidas en chips, entrada con micrófono (dictar), adjuntar y enviar; aviso de privacidad «La IA se ejecuta en local».

CORRECTOR DE ORTOGRAFÍA (redacción)
- Editor del texto a la izquierda; a la derecha la lista de errores por tipo (ortografía, gramática, vocabulario, estructura) con color + icono + texto, subrayados en el texto, sugerencia, explicación en español, nivel MCER estimado y puntaje; botón «Aplicar corrección».

SOPORTE Y GUÍA
- FAQ por categoría con buscador y acordeones; manual de usuario por rol; chat con el «Agente Guía» (mismo diseño de chat que el Tutor, más compacto); admin: CRUD de preguntas frecuentes y botón «Reindexar el manual».
```

---

## 3. Landing page

```text
Ahora diseña la LANDING PAGE pública de «Aula de Idiomas» (desktop 1440, luego tablet y móvil), modo claro y oscuro, SEO-friendly (un solo H1, jerarquía de encabezados correcta):
1. Navbar: logo, enlaces (Idiomas, Niveles, Cómo funciona, Planes, Preguntas), selector de tema, «Iniciar sesión» (contorno) y «Regístrate gratis» (primario).
2. Hero: H1 «Aprende 7 idiomas con IA, pronunciación IPA y sonido», subtítulo, dos CTA, ilustración con tarjetas flotantes (solo se mueven al pasar el ratón) que muestran una palabra con IPA, traducción y 🔊, y un chip de nivel MCER.
3. Idiomas: 7 tarjetas con bandera, nombre, código y número de cursos.
4. Niveles MCER A1–C2: línea de progreso con sus colores y descripción corta de cada nivel.
5. Cómo funciona: 4 pasos con icono (Elige idioma y nivel → Aprende con lecciones y actividades → Practica con IA → Certifícate).
6. Funcionalidades: rejilla con Tutor IA, Traductor con IPA, Juegos, Lectura y dictado, Música y diálogos con avatar, Certificados verificables.
7. IA local y privacidad: bloque destacado.
8. Planes: tarjetas Gratis / Pro con lista de beneficios y CTA.
9. Preguntas frecuentes: acordeón.
10. CTA final con degradado de marca y footer (enlaces, verificación pública de certificados, redes, términos).
Accesibilidad: contraste AA en los dos modos, foco visible, textos alternativos, nada que se anime solo más de 5 s.
```

---

## 4. Adaptación responsive (después del desktop)

```text
Ahora adapta todas las plantillas anteriores a TABLET (1024 × 1366, 8 columnas) y MÓVIL (390 × 844, 4 columnas, márgenes 16 px):
- La barra lateral pasa a menú hamburguesa (cajón desde la izquierda) en móvil y a modo plegado (solo iconos) en tablet.
- Las tablas se convierten en tarjetas apiladas con las acciones en un menú «⋯».
- Los formularios en dos columnas pasan a una; la vista previa queda debajo del editor o en una pestaña.
- Las dos columnas del lector (original / traducción) se apilan; el reproductor queda fijo arriba.
- Áreas táctiles de al menos 44 × 44 px; sin desplazamiento horizontal.
```

---

## 5. Checklist de entrega

```text
Antes de entregar, verifica en cada pantalla: modo claro y oscuro · estados vacío, cargando, error y éxito · foco visible y orden de tabulación · contraste AA · todo término en idioma extranjero con IPA, traducción al español y botón de sonido · estado editorial visible con texto (no solo color) · acciones peligrosas con confirmación · nombres de capas en español «Módulo / Pantalla / Estado» · componentes con variantes en vez de copias sueltas · auto layout en todo para que el paso a responsive sea directo.
```
