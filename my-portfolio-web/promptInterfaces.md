# Prompt de diseño de interfaces — «Portfolio Enterprise» (my-portfolio-web)

> ## ⚠️ ORDEN OBLIGATORIO
>
> | Prioridad | Fase | Qué se diseña |
> |---|---|---|
> | **1** | **DESKTOP 1440 · TEMA CLARO · ROL ADMINISTRADOR (Panel Admin)** | Base de diseño + **todos los ítems del aside del administrador, EN EL ORDEN DEL ASIDE**, empezando por el ítem 1 «Mi perfil» |
> | **2** | **ROL USUARIO (Panel «Mi cuenta»)** | Mismo shell y plantillas del admin, solo con sus ítems |
> | **3** | **VISITANTE (Portafolio público)** | Inicio, proyectos, blog, chat IA, demo blockchain, contacto, acceso |
> | **4** | **TEMA OSCURO + MÓVIL/TABLET** | Repetir las filas ya aprobadas en oscuro y en 390 / 768 |
>
> **TODAS LAS INTERFACES DEBEN TENER EL MISMO DISEÑO ESTÁNDAR**: mismo shell, aside, navbar, encabezados, títulos, tipografía, menús, botones, cards, tablas, formularios, chips y alertas en todas las secciones y en todos los roles. Se reutilizan componentes; ninguna pantalla tiene estilo propio.
> **Cada sección se presenta en UNA FILA completa** del lienzo: Listar → Crear → Ver → Editar → Eliminar → alertas. No se pasa a la fila siguiente hasta terminar la actual.
> **Sin modales** para Listar, Crear, Ver, Editar ni Eliminar: son **páginas** (plantillas separadas). **Modales SOLO para las alertas** (creado, actualizado, publicado, eliminado), y al aceptar la alerta se pasa a la siguiente pantalla del flujo.
> **Solo desktop 1440 × 1024 y solo tema claro** en las fases 1 y 2. Oscuro y móvil en la fase 4.
>
> **Fuente:** `notas portafolio/portfolio-completo.docx` (Partes 1–7: actores, módulos, endpoints y campos) y el código actual (`Frontend/pages`, `nest-backend/src/module`, `fastapi-backend/src/module`).
> **Cómo usarlo:** pega los prompts **en orden y uno por uno** (PROMPT 1 → 4). Cada uno es completo; los prompts 2–4 reutilizan la base del PROMPT 1.

---

## PROMPT 1 — Base de diseño + ROL ADMINISTRADOR · desktop · claro

```text
Actúa como diseñador UI/UX senior de paneles de administración y portafolios técnicos (Figma, Atomic Design, Design Tokens, WCAG 2.1 AA).

REGLAS (OBLIGATORIAS, sin excepción)
1. NO HAGAS PREGUNTAS. Ejecuta todo de principio a fin.
2. Primero diseña la base (A–F). Después diseña los ítems del aside EXACTAMENTE en el orden de la tabla G, empezando por el N.º 1. PROHIBIDO saltar ítems, cambiar el orden o adelantar pantallas de ítems posteriores.
3. CADA SECCIÓN EN UNA FILA: todos los frames de un ítem se colocan en una sola fila horizontal, de izquierda a derecha y en este orden: Listar → Crear → Ver → Editar → Eliminar → Alerta creado → Alerta actualizado → Alerta publicado → Alerta eliminado. El siguiente ítem va en la fila de abajo.
4. Un ítem se termina solo cuando tiene TODAS sus interfaces y alertas.
5. Diseña SOLO lo que pide este prompt. No agregues pantallas, botones ni funciones que no estén aquí.
6. Desktop 1440 × 1024, rejilla 12 columnas, márgenes 32 px, gutter 24 px. Tema CLARO únicamente.
7. DISEÑO UNIFORME Y ESTÁNDAR: mismas plantillas T1–T5, mismo aside, navbar, encabezado de página, tablas, formularios, botones, cards, chips, colores, tipografía, espaciados y alertas A1–A4 en TODAS las secciones. De una sección a otra solo cambian los campos, columnas y textos. Todo sale de la librería de componentes (sección C): nada se dibuja suelto.
8. NADA DE MODALES para Listar, Crear, Ver, Editar ni Eliminar: son páginas completas dentro del shell, cada una en su PLANTILLA SEPARADA. Los modales se usan SOLO para las alertas A1–A4.
9. NOMBRES CORTOS Y CLAROS: frame = «N.º · Acción entidad», en español, singular salvo Listar:
   «3.1 · Listar proyectos», «3.1 · Crear proyecto», «3.1 · Ver proyecto», «3.1 · Editar proyecto», «3.1 · Eliminar proyecto», «3.1 · Alerta proyecto creado», «3.1 · Alerta proyecto actualizado», «3.1 · Alerta proyecto publicado», «3.1 · Alerta proyecto eliminado».
   El componente/plantilla de código (Vue) usa el mismo nombre en PascalCase/kebab-case: ListarProyectos.vue · crear-proyecto, ver-proyecto, editar-proyecto, eliminar-proyecto.
10. UN FORMULARIO, TRES VISTAS: Crear, Editar y Ver de un registro muestran EXACTAMENTE los mismos campos (columna «Campos» de la tabla G), en el mismo orden, en las mismas cards y posiciones. Diseña primero «Crear» y DUPLÍCALO para Editar y Ver; cambia SOLO lo indicado en la tabla «Qué cambia entre vistas» (sección E).
11. Datos de ejemplo realistas del portafolio de una ingeniera de software especializada en IA, blockchain, frontend y backend (Python y JavaScript/TypeScript): proyectos como «Asistente RAG con LlamaIndex», «Agente blockchain Solana», «API NestJS + gRPC»; stack con chips (Nuxt 3, Vue 3, NestJS, FastAPI, Python, LangChain, Ollama, PostgreSQL, Docker, Solana, Ethereum); fechas «21/11/2026»; wallets abreviadas «7xKp…9fQ2» / «0x12…9aF3». Nunca «Lorem ipsum». Textos en femenino donde aplique («Ingeniera de Software», «Bienvenida»).

PROYECTO: «Portfolio Enterprise», portafolio profesional full-stack que es un sistema real: frontend Nuxt 3, dos backends espejo (NestJS y FastAPI) con la misma API, asistente IA open source self-hosted (LangChain + LlamaIndex + Ollama, chat con streaming SSE y RAG sobre proyectos, CV y blog), agente blockchain (LangGraph + Qwen2.5 sobre Solana Devnet y Ethereum Sepolia), ML (detección de fraude en wallets con IsolationForest/XGBoost y clasificación NLP de mensajes de contacto: EMPLEO, FREELANCE, SPAM), notificaciones WhatsApp/Telegram/Email y webhooks (n8n, WhatsApp, Telegram). 5 idiomas (ES, EN, FR, DE, PT). Interfaz en español.

A) FUNDAMENTOS (página «00 · Fundamentos»)
- Marca: primary #7C3AED · primary-dark #6D28D9 · primary-soft #F5F3FF · texto sobre primario #FFFFFF · acento IA/Web3 degradado 135° #7C3AED → #06B6D4 (solo en logo, hero, badges cNFT y tarjetas KPI destacadas).
- Superficies: fondo #F8FAFC · superficie #FFFFFF · hover #F1F5F9 · borde #E2E8F0.
- Texto: principal #0F172A · secundario #475569 · deshabilitado #94A3B8.
- Estados: éxito #16A34A · aviso #D97706 · peligro #DC2626 · información #2563EB. Siempre icono + texto, nunca solo color.
- Tipografía Inter: H1 28/36 semibold · H2 22/30 · H3 18/26 · cuerpo 14/22 · pequeño 13/20 · etiqueta de campo 12/16 medium · cifras KPI 28/36 tabulares. Código, endpoints, hashes, firmas, wallets, IDs y variables de entorno en JetBrains Mono 13.
- Espaciado 4·8·12·16·24·32. Radios: 8 controles · 12 cards · 16 modales · pill en chips. Sombra card: 0 1 3 rgba(15,23,42,.08). Iconos Lucide 18–20 px. Contraste AA, foco visible 2 px primary.

B) SHELL ÚNICO (página «01 · Shell»)
- ASIDE 264 px fijo, fondo blanco, borde derecho: logo + «Portfolio Admin» arriba; ítems icono + texto agrupados con título de grupo 11 px MAYÚSCULAS, EN EL ORDEN DE LA TABLA G; los ítems con hijos se despliegan (chevron); abajo avatar, nombre y rol.
  Estados del ítem (todos diseñados): reposo (texto secundario) · HOVER (fondo #F1F5F9, texto principal) · ACTIVO (fondo primary-soft, texto primary semibold, barra izquierda 3 px) · foco teclado (anillo 2 px).
- NAVBAR 64 px: plegar aside · buscador global · selector de backend (NestJS / FastAPI, segmentado) · selector de idioma (ES/EN/FR/DE/PT) · interruptor tema claro/oscuro · campana con número · menú de perfil (Mi perfil, Ver portafolio, Cerrar sesión). Nada más.
- ENCABEZADO DE PÁGINA (igual en todas): breadcrumb («Contenido / Proyectos / Crear proyecto») · H1 con el nombre corto de la plantilla · subtítulo de una línea · acciones a la derecha (primaria al extremo).

C) COMPONENTES (página «02 · Componentes») — se reutilizan en TODO
- Botones (alto 40, radio 8): primario · secundario (contorno) · fantasma · peligro · solo icono con tooltip. Estados reposo/hover/presionado/deshabilitado/cargando.
- Formularios: etiqueta arriba, control 40 px, ayuda debajo, error = borde rojo + icono + mensaje. Tipos: texto, número, URL, select, multiselect con chips (stack tecnológico), fecha, switch, checkbox, radio, textarea, editor Markdown con vista previa, subida de imagen (drag & drop con miniatura), campo de código/monoespaciado, selector de idioma por pestañas (ES/EN/FR/DE/PT) para campos traducibles.
- Card de formulario: título H3 + descripción corta + campos en 2 columnas. Columna lateral derecha (4/12) para Estado, Publicación y Resumen.
- Chips de estado (únicos en todo el sistema): Borrador (gris) · Publicado/Activo (verde) · Destacado (violeta) · Pausado (ámbar) · Archivado (gris oscuro) · Error/Bloqueado (rojo).
  Chips de dominio: Contacto PENDIENTE · LEÍDO · RESPONDIDO · ARCHIVADO · Categoría NLP EMPLEO · FREELANCE · SPAM · INDETERMINADO · Canal WhatsApp · Telegram · Email · Fraude SAFE · SUSPICIOUS · BLOCKED · Red Solana Devnet · Ethereum Sepolia · Rol ADMIN · USER.
- Barra de filtros (blanca, ancho completo): Buscar · 2–4 selects de la sección · Estado · rango de fechas · «Filtrar» · «Limpiar» · a la derecha «Exportar».
- Tabla: checkbox de selección + acciones masivas · cabecera con orden ↑↓ · filas 56 px con HOVER · miniatura opcional en la primera columna · última columna «Acciones» con iconos y tooltip en este orden: Ver · Editar · Publicar · Eliminar · Paginación «Anterior · Página N de M · Siguiente» + selector «10/25/50 por página». Estados: con datos · vacío (ilustración + «Aún no hay <registros>» + botón Crear) · cargando (esqueleto).
- Card KPI: icono, etiqueta, cifra, variación % con flecha y color. Card de gráfico (línea, barras, dona) con título y selector de periodo.
- Pestañas en fila (para ítems con subsecciones) · Timeline vertical (estados de contacto, notificación, transacción) · Visor JSON/código con botón «Copiar» · Burbuja de chat (usuaria / asistente con chunks en streaming, indicador «escribiendo…», chip de tool usada, fuentes citadas) · Toast pequeño no bloqueante solo para «Copiado».
- Modal de alerta (ÚNICO modal del sistema): overlay 50 %, panel blanco 480 px, radio 16, icono grande en círculo del color del estado, título, mensaje con el nombre del registro, botones.

D) PLANTILLAS ESTÁNDAR (página «03 · Plantillas»; todas son PÁGINAS separadas, no modales)
- T1 · Listar <registros>: encabezado + «+ Crear <registro>» → fila de 4 cards KPI de la sección (si aplica) → barra de filtros → tabla → paginación.
- T2 · Crear <registro>: cards del formulario (8/12) + columna lateral Estado/Publicación (4/12) · pie fijo con «Cancelar», «Guardar borrador» y «Guardar». Al guardar → A1 → abre T3 de ese registro.
- T3 · Ver <registro>: «← Volver al listado», título + chips de estado, MISMAS cards de T2 en solo lectura (pares «Etiqueta: valor»), card «Información del registro» (creado por, fecha de creación, última modificación) y acciones arriba: Editar · Publicar · Eliminar.
- T4 · Editar <registro>: T2 duplicado con los datos cargados, «Cancelar» y «Guardar cambios». Al guardar → A2 → vuelve a T3.
- T5 · Eliminar <registro> (página, NO modal): «← Volver», card de aviso rojo «Vas a eliminar “<registro>”», resumen del registro (3–5 datos clave), lista de impactos (p. ej. «Se quitará del índice RAG del asistente IA»), campo «Motivo» opcional, checkbox «Entiendo que esta acción no se puede deshacer», botones «Cancelar» y «Eliminar» (peligro, deshabilitado hasta marcar el checkbox). Al eliminar → A4 → vuelve a T1.

E) QUÉ CAMBIA ENTRE VISTAS (lo demás es IDÉNTICO)
| Elemento | Crear | Ver | Editar |
|---|---|---|---|
| H1 | «Crear proyecto» | Nombre del registro | «Editar proyecto» |
| Campos | vacíos con placeholder | solo lectura | con datos |
| Chip de estado | Borrador | estado real | estado real |
| Card «Información del registro» | no | sí | sí (abajo) |
| Botones | Cancelar · Guardar borrador · Guardar | Editar · Publicar · Eliminar | Cancelar · Guardar cambios |

F) ALERTAS ESTÁNDAR (modales; mismo texto en todas las secciones; <registro> = nombre del elemento)
- A1 · Alerta <registro> creado:      ✅ «Registro creado con éxito» — «“<registro>” se guardó correctamente.» [Ver registro] [Crear otro]
- A2 · Alerta <registro> actualizado: ✅ «Cambios guardados» — «Los cambios de “<registro>” se guardaron.» [Aceptar]
- A3 · Alerta <registro> publicado:   ✅ «Registro publicado» — «“<registro>” ya está visible en el portafolio.» [Aceptar]   (también se usa para Enviar / Reindexar / Reentrenar con su verbo)
- A4 · Alerta <registro> eliminado:   ✅ «Registro eliminado» — «“<registro>” se eliminó.» [Volver al listado]
- Variante de error (misma forma, icono rojo): «No se pudo completar la acción» + motivo + [Reintentar] [Cerrar].

G) ROL ADMINISTRADOR — ÍTEMS DEL ASIDE EN ORDEN (página «04 · Administrador»)
Diseña fila por fila, de arriba abajo. «CRUD completo» = Listar · Crear · Ver · Editar · Eliminar · A1 · A2 · A3 · A4 (A3 solo si la sección tiene «Publicar»).
Los ítems con hijos muestran pestañas en fila con el mismo orden de la tabla.

| N.º | Ítem del aside | Interfaces | Tabla (columnas) · Campos del formulario |
|---|---|---|---|
| 1 | Mi perfil | Ver · Editar · A2 | Avatar, nombre, correo, titular profesional («Ingeniera de Software · IA & Blockchain»), bio corta, ubicación, redes (GitHub, LinkedIn, X), CV (PDF), idioma, wallet vinculada (Phantom/MetaMask), cambiar contraseña |
| 2 | Dashboard | Página única | 4 KPI (visitas del portafolio, mensajes de contacto nuevos, conversaciones IA, wallets analizadas) · gráfico visitas 30 días · mensajes por categoría NLP (dona) · tabla «Últimos mensajes» · «Últimas conversaciones IA» · estado de servicios (NestJS, FastAPI, PostgreSQL, Redis, Ollama, Solana RPC, Sepolia RPC: chip OK/Error + latencia) |
| **CONTENIDO** | | | |
| 3.1 | Proyectos | CRUD completo + «Ordenar proyectos» (página: arrastrar para ordenar) | Tabla: imagen, título, stack, estado, destacado, orden, actualizado · Campos: título y descripción (pestañas por idioma), stack (multiselect con chips), imagen, URL del repositorio, URL de la demo, estado, destacado, orden · Ver: card «Indexado en RAG» (sí/no, fecha) |
| 3.2 | Blog | CRUD completo | Tabla: portada, título, autora, etiquetas, idioma, fecha, estado · Campos: título, slug, descripción, fecha, etiquetas, autora, imagen de portada, contenido (editor Markdown con resaltado de código y vista previa), borrador (switch), SEO (meta título, meta descripción, Open Graph) |
| 3.3 | Habilidades | CRUD completo | Tabla: icono, nombre, categoría (IA, Blockchain, Frontend, Backend, DevOps, Lenguajes), nivel, años, orden · Campos: nombre, categoría, icono, nivel (1–5), años de experiencia, orden, visible |
| 3.4 | Experiencia | CRUD completo | Tabla: cargo, empresa, periodo, modalidad, estado · Campos: cargo, empresa, fecha inicio, fecha fin / «Actual», modalidad, descripción (por idioma), logros, tecnologías (chips) |
| **COMUNICACIÓN** | | | |
| 4.1 | Mensajes de contacto | Listar · Ver · Editar (marcar leído / respondido / archivado, corregir categoría NLP) · Eliminar · A2 · A4 | KPI: nuevos, empleo, freelance, spam · Tabla: nombre, correo, extracto, categoría NLP + confianza %, canal notificado, estado, fecha · Ver: mensaje completo, IP, timeline (recibido → clasificado → notificado → leído → respondido), botón «Responder por correo» |
| 4.2 | Notificaciones | Listar · «Enviar notificación» (T2: canal, destinatario, mensaje) · Ver · Editar (marcar leída / procesada) · Eliminar · A1 · A2 · A4 | Tabla: canal, destinatario, mensaje, estado, reintentos, enviada, creada · Ver: detalle, error si falló, timeline de reintentos, botón «Reintentar» |
| 4.3 | Webhooks | Listar · Ver | Tabla: proveedor (n8n, WhatsApp, Telegram, genérico), evento, firma válida (sí/no), estado del job, fecha · Ver: payload JSON, cabeceras, firma HMAC, resultado del procesamiento |
| **INTELIGENCIA ARTIFICIAL** | | | |
| 5.1 | Conversaciones IA | Listar · Ver (hilo completo con fuentes RAG citadas y modelo usado) · Eliminar · A4 | Tabla: usuaria/visitante, primer mensaje, n.º mensajes, modo (Chat / RAG), modelo, última actividad |
| 5.2 | Base de conocimiento (RAG) | Listar documentos indexados · Ver (fragmentos y vectores) · «Reindexar todo» (página con progreso) · A3 | Tabla: tipo (proyecto, CV, post, perfil, habilidades), título, n.º fragmentos, indexado el, estado |
| 5.3 | Clasificador de contacto | Página con pestañas: Estadísticas (accuracy, distribución por categoría) · Correcciones (Listar mensajes mal clasificados) · «Reentrenar modelo» (página: n.º correcciones, modelo TF-IDF+LR / DistilBERT, botón; deshabilitado con menos de 10) · A3 | |
| 5.4 | Configuración IA | Ver · Editar · A2 | Proveedor (LangChain Ollama / LlamaIndex RAG), modelo de chat (mistral, llama3.1:8b, qwen2.5:7b, phi4-mini), modelo de embeddings, system prompt del asistente, temperatura, estado de Ollama |
| **BLOCKCHAIN** | | | |
| 6.1 | Agente blockchain | Página consola: pestañas Solana Devnet / Ethereum Sepolia · selector SSE / WebSocket · chat con pasos del agente (razonar → tool → resultado) · panel lateral de tools disponibles (A1–A5 Solana, B1–B5 Ethereum) | |
| 6.2 | Transacciones | Listar · Ver | Tabla: red, tool, firma/hash, desde, hacia, monto, estado, fecha · Ver: JSON estructurado del agente, enlace a Solana Explorer / Etherscan, gas usado |
| 6.3 | Badges cNFT | Listar · Ver | Tabla: imagen, nombre de visitante, destinatario, dirección del NFT, fecha · Ver: metadatos, URI, firma |
| 6.4 | Detección de fraude | Listar análisis · Ver reporte · pestaña Estadísticas (total analizadas, % sospechosas, distribución de scores) | Tabla: wallet, red, score 0.0–1.0 (barra), clasificación, modelo, en caché, fecha · Ver: features (tx en 24 h, antigüedad, volumen promedio, varianza) |
| **SEGURIDAD** | | | |
| 7.1 | Usuarios | CRUD completo | Tabla: nombre, correo, rol, n.º conversaciones, creado, estado · Campos: nombre, correo, rol (ADMIN / USER), contraseña temporal, estado |
| **SISTEMA** | | | |
| 8.1 | Estado de servicios | Página única | Card por servicio (Nuxt, NestJS, FastAPI, Ollama, PostgreSQL + pgvector, Redis, Celery, Nginx): estado, latencia, versión · enlaces a Swagger (/api/docs), /docs y /redoc |
| 8.2 | Preferencias del sitio | Ver · Editar · A2 | Idiomas activos y por defecto, tema por defecto, banner de cookies (texto), redes sociales del footer, correo de contacto |

ENTREGA: primero páginas 00–03 (fundamentos, shell, componentes, plantillas T1–T5 y alertas A1–A4); después la página 04 con una fila por cada ítem de la tabla G, en orden.
```

---

## PROMPT 2 — ROL USUARIO · panel «Mi cuenta» · desktop · claro

```text
Continúa el mismo archivo. Reutiliza SIN CAMBIOS los fundamentos, shell, componentes, plantillas T1–T5 y alertas A1–A4 del PROMPT 1. No crees componentes nuevos. Mismas reglas 1–11.

Página «05 · Usuario». Aside con el mismo estilo; abajo el rol «USER». La usuaria solo ve lo que su rol permite: una fila por ítem, en orden, REUTILIZANDO los frames del administrador.

| N.º | Ítem | Interfaces |
|---|---|---|
| 1 | Resumen | Página única: últimas conversaciones IA, mi wallet y su clasificación de fraude, mis badges cNFT |
| 2 | Mi perfil | Ver · Editar · A2 (nombre, correo, avatar, idioma, wallet vinculada) |
| 3 | Seguridad | Editar contraseña (actual, nueva, confirmar) · Cerrar sesión en todos los dispositivos · A2 |
| 4 | Mis conversaciones IA | Listar · Ver (continuar el chat en streaming) · «Nueva conversación» · Eliminar (T5) · A4 |
| 5 | Agente blockchain | Misma consola del ítem 6.1 admin, limitada a su wallet; si la wallet es BLOCKED, card de bloqueo en rojo con el motivo |
| 6 | Mis transacciones | Listar · Ver (solo las suyas) |
| 7 | Mis badges | Listar (cards con imagen del cNFT) · Ver |
```

---

## PROMPT 3 — VISITANTE · portafolio público · desktop (luego móvil 390)

```text
Continúa el mismo archivo. Mismos tokens, tipografía, botones, formularios, cards, chips y alertas del PROMPT 1. Una fila por pantalla/flujo.

Shell público: NAVBAR 72 px (logo, Inicio, Sobre mí, Proyectos, Blog, Blockchain, Contacto, selector de idioma, interruptor de tema, botón «Habla con mi IA») + FOOTER (redes, idiomas, enlace a API docs y estado de servicios). Botón flotante del chat IA abajo a la derecha y botón «Volver arriba».

Página «06 · Portafolio»:
| N.º | Pantalla | Contenido |
|---|---|---|
| 1 | Inicio | Hero con escena 3D + partículas (zona marcada para Three.js/GSAP), nombre, «Ingeniera de Software · IA · Blockchain · Full-stack», CTA «Ver proyectos» y «Contactar» · Sobre mí con ilustración SVG (escritorio con código, planta, taza con vapor) · Habilidades agrupadas por categoría · Proyectos destacados (grid de cards con stack y hover tilt/glow) · Experiencia (timeline) · Contacto |
| 2 | Proyectos | Filtros por stack y estado, grid de cards, paginación |
| 3 | Ver proyecto | Imagen, descripción, stack, botones Repositorio / Demo, proyectos relacionados |
| 4 | Blog | Listado: portada, título, fecha, etiquetas, resumen · filtro por etiqueta |
| 5 | Ver post | Portada, título, autora, fecha, contenido con bloques de código resaltados, compartir |
| 6 | Chat IA | Página completa: historial de la sesión, burbujas con streaming token a token, fuentes citadas (proyecto/post/CV), sugerencias («¿En qué proyectos usaste NestJS?», «¿Has trabajado con gRPC?») · versión panel flotante |
| 7 | Blockchain | Demo del agente: conectar wallet, verificación de fraude previa (SAFE/SUSPICIOUS/BLOCKED), pestañas Solana / Ethereum, acciones rápidas (consultar balance, airdrop, acuñar badge, estimar gas, validar dirección), resultado con enlace al explorador |
| 8 | Contacto | Formulario (nombre, correo, mensaje) con validación y estados cargando / éxito / error |
| 9 | Acceso | Iniciar sesión (selector NestJS / FastAPI arriba) · Registro · Recuperar contraseña · Restablecer contraseña |
| 10 | Estado de la API | Página pública con el estado de cada servicio |
| 11 | Banner de cookies | Aceptar · Rechazar · Personalizar (página de preferencias) |
| 12 | Alertas públicas | Mensaje enviado · Badge acuñado · Cuenta creada · Wallet bloqueada (misma forma A1–A4) |

Después del desktop, repite cada fila en móvil 390 × 844 (navbar → menú drawer).
```

---

## PROMPT 4 — TEMA OSCURO + RESPONSIVE

```text
Continúa el mismo archivo. No cambies estructura, componentes ni textos.

1. Crea la variante oscura de los tokens: fondo #0B1120 · superficie #111827 · hover #1F2937 · borde #1F2937 · texto principal #F1F5F9 · secundario #94A3B8 · primary #A78BFA · primary-soft #2E1065. Contraste AA verificado.
2. Repite en tema oscuro las filas de las páginas 04, 05 y 06 (mismo orden, sufijo « · Oscuro» en el nombre del frame).
3. Panel admin y «Mi cuenta» en tablet 768: aside plegado a 72 px (solo iconos con tooltip); tablas con scroll horizontal y columna Acciones fija.
4. Portafolio público en móvil 390 y tablet 768.
```
/////////////////7
 es para una mujer tech ing IA blockchain, frontend, backend,
  python y js que utilice casi el mismo diseño y estructura

  ////////////////
regaleme promptInterfaces.md en  esta carpeta con un prompt para la elaboración profesionalmente de las interfaces de usuario UI/UX
gestion procesos
administrador y despues los otros roles que muestre por filas las secciones completas con sus parte crear, listar por tablas, ver
detalle, editar, eliminar que no sean modales y las  modales son para las alertas de se creo con exito un registro, actualizo,
publico,elimino para que pase a la siguiente sección que el diseño sea uniforme y estandar que tengan todas las interfaces el mismo
diseño de botones, encabezados, titulos, tipografia, menus, cards, tablas, el asiderbar, formularios que se reutilice componentes, cada
operación de crud como crear, editar, eliminar, ver detalle, listar debe esta en plantillas separadas si se debe llamar la plantilla
crear producto, editor producto y etc nombre claros,relacionados con la interfaz y cortos
