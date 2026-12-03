# Prompt de diseño de interfaces — «eCommerce Web3 Enterprise»

> ## ⚠️ ORDEN OBLIGATORIO
>
> | Prioridad | Fase | Qué se diseña |
> |---|---|---|
> | **1** | **DESKTOP 1440 · TEMA CLARO · ROL ADMINISTRADOR (Panel Admin)** | Base de diseño + **todos los ítems del aside del administrador, EN EL ORDEN DEL ASIDE**, empezando por el ítem 1 «Mi perfil» |
> | **2** | **ROL VENDEDOR (Panel «Mi tienda»)** | Mismo shell y plantillas del admin, solo con sus ítems |
> | **3** | **ROL CLIENTE (Tienda + «Mi cuenta»)** | En el orden de su aside |
> | **4** | **VISITANTE (Tienda pública)** | Home, catálogo, producto, carrito, checkout, acceso |
> | **5** | **ROL INFLUENCER (si se habilita)** | Panel de referidos y comisiones |
>
> **TODAS LAS INTERFACES DEBEN TENER EL MISMO DISEÑO ESTÁNDAR**: mismo shell, aside, navbar, encabezados, títulos, tipografía, menús, botones, cards, tablas, formularios, chips y alertas en todas las secciones y en todos los roles. Se reutilizan componentes; ninguna pantalla tiene estilo propio.
> **Cada sección se presenta en UNA FILA completa** del lienzo: Listar → Crear → Ver → Editar → Eliminar → alertas. No se pasa a la fila siguiente hasta terminar la actual.
> **Sin modales** para Listar, Crear, Ver, Editar ni Eliminar: son **páginas** (plantillas separadas). **Modales SOLO para las alertas** (creado, actualizado, publicado, eliminado), y al aceptar la alerta se pasa a la siguiente pantalla del flujo.
> **Solo desktop 1440 × 1024 y solo tema claro** en las fases 1 y 2. Móvil/tablet solo en las fases 3–4 (tienda) después del desktop.
>
> **Fuentes:** `docs/ESPECIFICACION_TECNICA_UNIFICADA_eCommerce_Web3-Portafolio.docx` (actores, RF-01 → RF-30, «Qué hace cada usuario en cada módulo») y `docs/ecommerce_matriz_trazabilidad_v34.xlsx` (hojas Express TS, Nuxt.js 3 = Admin+Vendor, Next.js 15 = Storefront).
> **Cómo usarlo:** pega los prompts **en orden y uno por uno** (PROMPT 1 → 5). Cada uno es completo; los prompts 2–5 reutilizan la base del PROMPT 1.

---

## PROMPT 1 — Base de diseño + ROL ADMINISTRADOR · desktop · claro

```text
Actúa como diseñador UI/UX senior de paneles de administración eCommerce (Figma, Atomic Design, Design Tokens, WCAG 2.1 AA).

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
   «3.1 · Listar productos», «3.1 · Crear producto», «3.1 · Ver producto», «3.1 · Editar producto», «3.1 · Eliminar producto», «3.1 · Alerta producto creado», «3.1 · Alerta producto actualizado», «3.1 · Alerta producto publicado», «3.1 · Alerta producto eliminado».
   El componente/plantilla de código usa el mismo nombre en kebab-case: listar-productos, crear-producto, ver-producto, editar-producto, eliminar-producto.
10. UN FORMULARIO, TRES VISTAS: Crear, Editar y Ver de un registro muestran EXACTAMENTE los mismos campos (columna «Campos» de la tabla G), en el mismo orden, en las mismas cards y posiciones. Diseña primero «Crear» y DUPLÍCALO para Editar y Ver; cambia SOLO lo indicado en la tabla «Qué cambia entre vistas» (sección E).
11. Datos de ejemplo realistas de una tienda de moda en Colombia: precios en COP («$ 189.900»), fechas «21/11/2026», ciudades colombianas, transportadoras Servientrega/Coordinadora/Deprisa. Nunca «Lorem ipsum».

PROYECTO: «eCommerce Web3 Enterprise», tienda de moda (ropa, calzado y accesorios) que combina comercio Web2 y Web3: pagos con tarjeta, PSE, transferencia, contra entrega y cripto (USDT, USDC, ETH, BTC), fidelidad con insignias NFT, IA local (recomendaciones, chatbot, predicción de demanda) y Social Commerce (Instagram, TikTok, Facebook, WhatsApp). Interfaz en español.

A) FUNDAMENTOS (página «00 · Fundamentos»)
- Marca: primary #4F46E5 · primary-dark #4338CA · primary-soft #EEF2FF · texto sobre primario #FFFFFF · acento Web3 degradado 135° #4F46E5 → #7C3AED (solo en logo, insignias NFT y tarjetas KPI destacadas).
- Superficies: fondo #F8FAFC · superficie #FFFFFF · hover #F1F5F9 · borde #E2E8F0.
- Texto: principal #0F172A · secundario #475569 · deshabilitado #94A3B8.
- Estados: éxito #16A34A · aviso #D97706 · peligro #DC2626 · información #2563EB. Siempre icono + texto, nunca solo color.
- Tipografía Inter: H1 28/36 semibold · H2 22/30 · H3 18/26 · cuerpo 14/22 · pequeño 13/20 · etiqueta de campo 12/16 medium · cifras KPI 28/36 tabulares. Hashes, wallets, SKU y códigos en JetBrains Mono 13.
- Espaciado 4·8·12·16·24·32. Radios: 8 controles · 12 cards · 16 modales · pill en chips. Sombra card: 0 1 3 rgba(15,23,42,.08). Iconos Lucide 18–20 px. Contraste AA, foco visible 2 px primary.

B) SHELL ÚNICO (página «01 · Shell»)
- ASIDE 264 px fijo, fondo blanco, borde derecho: logo + «Web3 Store Admin» arriba; ítems icono + texto agrupados con título de grupo 11 px MAYÚSCULAS, EN EL ORDEN DE LA TABLA G; los ítems con hijos se despliegan (chevron); abajo avatar, nombre y rol.
  Estados del ítem (todos diseñados): reposo (texto secundario) · HOVER (fondo #F1F5F9, texto principal) · ACTIVO (fondo primary-soft, texto primary semibold, barra izquierda 3 px) · foco teclado (anillo 2 px).
- NAVBAR 64 px: plegar aside · buscador global · selector de idioma (ES/EN) · botón «Conectar wallet» (muestra 0x12…9aF3 cuando está conectada) · campana con número · menú de perfil (Mi perfil, Cerrar sesión). Nada más.
- ENCABEZADO DE PÁGINA (igual en todas): breadcrumb («Catálogo / Productos / Crear producto») · H1 con el nombre corto de la plantilla · subtítulo de una línea · acciones a la derecha (primaria al extremo).

C) COMPONENTES (página «02 · Componentes») — se reutilizan en TODO
- Botones (alto 40, radio 8): primario · secundario (contorno) · fantasma · peligro · solo icono con tooltip. Estados reposo/hover/presionado/deshabilitado/cargando.
- Formularios: etiqueta arriba, control 40 px, ayuda debajo, error = borde rojo + icono + mensaje. Tipos: texto, número, moneda COP, select, multiselect con chips, fecha/rango, switch, checkbox, radio, textarea, editor enriquecido, subida de imágenes (drag & drop con miniaturas reordenables), tabla editable de filas (variantes, líneas), selector de color.
- Card de formulario: título H3 + descripción corta + campos en 2 columnas. Columna lateral derecha (4/12) para Estado, Publicación y Resumen.
- Chips de estado (únicos en todo el sistema): Borrador (gris) · Publicado/Activo (verde) · Programado (azul) · Pausado (ámbar) · Archivado (gris oscuro) · Cancelado/Rechazado (rojo). Chips de pedido: Confirmado · En preparación · Empacado · Enviado · En tránsito · Entregado · Cancelado.
- Barra de filtros (blanca, ancho completo): Buscar · 2–4 selects de la sección · Estado · rango de fechas · «Filtrar» · «Limpiar» · a la derecha «Exportar».
- Tabla: checkbox de selección + acciones masivas · cabecera con orden ↑↓ · filas 56 px con HOVER · miniatura opcional en la primera columna · última columna «Acciones» con iconos y tooltip en este orden: Ver · Editar · Publicar · Eliminar · Paginación «Anterior · Página N de M · Siguiente» + selector «10/25/50 por página». Estados: con datos · vacío (ilustración + «Aún no hay <registros>» + botón Crear) · cargando (esqueleto).
- Card KPI: icono, etiqueta, cifra, variación % con flecha y color. Card de gráfico (línea, barras, dona) con título y selector de periodo.
- Pestañas en fila (para ítems con subsecciones) · Timeline vertical (pedidos, devoluciones, auditoría) · Toast pequeño no bloqueante solo para «Copiado».
- Modal de alerta (ÚNICO modal del sistema): overlay 50 %, panel blanco 480 px, radio 16, icono grande en círculo del color del estado, título, mensaje con el nombre del registro, botones.

D) PLANTILLAS ESTÁNDAR (página «03 · Plantillas»; todas son PÁGINAS separadas, no modales)
- T1 · Listar <registros>: encabezado + «+ Crear <registro>» → fila de 4 cards KPI de la sección (si aplica) → barra de filtros → tabla → paginación.
- T2 · Crear <registro>: cards del formulario (8/12) + columna lateral Estado/Publicación (4/12) · pie fijo con «Cancelar», «Guardar borrador» y «Guardar». Al guardar → A1 → abre T3 de ese registro.
- T3 · Ver <registro>: «← Volver al listado», título + chips de estado, MISMAS cards de T2 en solo lectura (pares «Etiqueta: valor»), card «Información del registro» (creado por, fecha de creación, última modificación) y acciones arriba: Editar · Publicar · Eliminar.
- T4 · Editar <registro>: T2 duplicado con los datos cargados, «Cancelar» y «Guardar cambios». Al guardar → A2 → vuelve a T3.
- T5 · Eliminar <registro> (página, NO modal): «← Volver», card de aviso rojo «Vas a eliminar “<registro>”», resumen del registro (3–5 datos clave), lista de impactos/dependencias (p. ej. «12 pedidos usan este producto; quedará archivado en su historial»), campo «Motivo» opcional, checkbox «Entiendo que esta acción no se puede deshacer», botones «Cancelar» y «Eliminar» (peligro, deshabilitado hasta marcar el checkbox). Al eliminar → A4 → vuelve a T1.

E) QUÉ CAMBIA ENTRE VISTAS (lo demás es IDÉNTICO)
| Elemento | Crear | Ver | Editar |
|---|---|---|---|
| H1 | «Crear producto» | Nombre del registro | «Editar producto» |
| Campos | vacíos con placeholder | solo lectura | con datos |
| Chip de estado | Borrador | estado real | estado real |
| Card «Información del registro» | no | sí | sí (abajo) |
| Botones | Cancelar · Guardar borrador · Guardar | Editar · Publicar · Eliminar | Cancelar · Guardar cambios |

F) ALERTAS ESTÁNDAR (modales; mismo texto en todas las secciones; <registro> = nombre del elemento)
- A1 · Alerta <registro> creado:      ✅ «Registro creado con éxito» — «“<registro>” se guardó correctamente.» [Ver registro] [Crear otro]
- A2 · Alerta <registro> actualizado: ✅ «Cambios guardados» — «Los cambios de “<registro>” se guardaron.» [Aceptar]
- A3 · Alerta <registro> publicado:   ✅ «Registro publicado» — «“<registro>” ya está visible en la tienda.» [Aceptar]   (también se usa para Activar / Aprobar con su verbo)
- A4 · Alerta <registro> eliminado:   ✅ «Registro eliminado» — «“<registro>” se eliminó.» [Volver al listado]
- Variante de error (misma forma, icono rojo): «No se pudo completar la acción» + motivo + [Reintentar] [Cerrar].

G) ROL ADMINISTRADOR — ÍTEMS DEL ASIDE EN ORDEN (página «04 · Administrador»)
Diseña fila por fila, de arriba abajo. «CRUD completo» = Listar · Crear · Ver · Editar · Eliminar · A1 · A2 · A3 · A4 (A3 solo si la sección tiene «Publicar/Activar»).
Los ítems con hijos muestran pestañas en fila con el mismo orden de la tabla.

| N.º | Ítem del aside | Interfaces | Tabla (columnas) · Campos del formulario |
|---|---|---|---|
| 1 | Mi perfil | Ver · Editar · A2 | Avatar, nombre, correo, teléfono, idioma, wallet vinculada, 2FA (activar/desactivar), cambiar contraseña |
| 2 | Dashboard | Página única | 4 KPI (ventas hoy, pedidos, clientes nuevos, conversión) · gráfico ventas 30 días · pedidos por estado (dona) · tabla «Últimos pedidos» · «Stock crítico» · «Productos más vendidos» · proyección de demanda IA · botón «Configurar widgets» |
| **CATÁLOGO** | | | |
| 3.1 | Productos | CRUD completo + «Duplicar producto» (T2 precargado) + «Importar productos» (página: subir CSV/Excel, vista previa con errores por fila, «Importar») + «Editar en lote» (página) | Tabla: imagen, nombre, SKU, categoría, marca, precio, stock total, estado · Campos: nombre, slug, descripción, categoría, marca, colección, precio, precio anterior (tachado), impuesto, imágenes (varias, reordenables), variantes (talla, color, material, SKU, precio, stock por bodega), etiquetas (Nuevo, Oferta, Más vendido), productos relacionados, SEO (meta título, meta descripción), canales sociales donde se publica, estado |
| 3.2 | Categorías | CRUD completo + vista árbol (arrastrar para ordenar) | Tabla: nombre, categoría padre, n.º productos, destacada, estado · Campos: nombre, slug, categoría padre, descripción, imagen, orden, destacada, SEO (meta título, meta descripción, Open Graph) |
| 3.3 | Marcas | CRUD completo | Tabla: logo, nombre, país, n.º productos, premium, exclusiva, estado · Campos: nombre, slug, logo, descripción, historia, país de origen, sitio web, premium, exclusiva (insignia), SEO de la landing |
| 3.4 | Colecciones | CRUD completo | Tabla: portada, nombre, tipo, n.º productos, descuento, vigencia, estado · Campos: nombre, tipo (temporada, colaboración, look), portada, descripción, productos, descuento por look completo (%), vigencia, destacada |
| **VENTAS** | | | |
| 4.1 | Pedidos | Listar · Ver · Editar (cambiar estado, dirección, instrucciones) · Eliminar = «Cancelar pedido» (T5 con regla de cancelación) · A2 · A4 | Tabla: n.º, fecha, cliente, origen (web, Instagram, TikTok…), total, pago, estado, transportadora · Ver: timeline de estados, productos, pago, envío con guía y mapa, factura, notas |
| 4.2 | Pagos | Listar · Ver · «Aprobar reembolso» (página) · A3 | Tabla: transacción, pedido, método (tarjeta, PSE, cripto…), monto, riesgo de fraude 0–100, estado · Ver: detalle, hash on-chain si es cripto, conversión a COP, historial de reembolsos |
| 4.3 | Devoluciones | Listar · Ver · Editar (aprobar/rechazar, resolución) · A2 | Tabla: n.º, pedido, cliente, razón, resolución (reembolso, cambio, crédito), estado · Ver: productos, fotos, etiqueta PDF, timeline |
| 4.4 | Facturas | Listar · Ver · «Anular factura» (T5) · A4 | Tabla: n.º DIAN, pedido, cliente, total, fecha, estado · Ver: vista PDF, CUFE, «Reenviar por correo» |
| 4.5 | Resoluciones DIAN | CRUD completo | Tabla: prefijo, rango, consecutivo actual, vigencia, estado · Campos: n.º de resolución, prefijo, desde, hasta, fecha inicio, fecha fin |
| 4.6 | Envíos | Listar · Ver | Tabla: guía, pedido, transportadora, ciudad destino, estimado, estado · Ver: mapa, timeline, incidencias |
| **CLIENTES** | | | |
| 5.1 | Clientes | CRUD completo + «Fusionar duplicados» (página) | Tabla: nombre, correo, segmento (VIP, habitual, nuevo, inactivo), n.º pedidos, total gastado, LTV, última compra · Ver: perfil 360° (pedidos, favoritos, tallas, puntos y nivel, notas, etiquetas) · Campos: nombre, correo, teléfono, documento, direcciones, etiquetas, notas |
| 5.2 | Segmentos | CRUD completo | Tabla: nombre, n.º clientes, reglas, actualizado · Campos: nombre, descripción, reglas (condición + operador + valor) |
| 5.3 | Conversaciones | Listar · Ver (hilo + contexto del cliente + responder) | Tabla: cliente, canal (web, WhatsApp, correo), asunto, asignado a, estado |
| 5.4 | Reseñas | Listar · Ver · Editar (aprobar/ocultar, responder) · Eliminar · A2 · A4 | Tabla: producto, cliente, estrellas, sentimiento IA, fotos, estado · Ver: texto, aspectos calificados, fotos |
| **INVENTARIO** | | | |
| 6.1 | Stock | Listar · Ver (por variante y bodega + historial) · «Registrar movimiento» (página: entrada, salida, merma, transferencia) · A1 | Tabla: producto, variante, SKU, bodega, stock, reservado, mínimo, predicción de agotamiento IA |
| 6.2 | Bodegas | CRUD completo | Tabla: nombre, tipo (principal, tienda física, consignación), ciudad, n.º SKU · Campos: nombre, tipo, dirección, ciudad, responsable |
| 6.3 | Proveedores | CRUD completo | Tabla: nombre, NIT, contacto, calificación, saldo por pagar · Campos: razón social, NIT, contacto, correo, teléfono, condiciones de pago, productos que surte |
| 6.4 | Órdenes de compra | CRUD completo + «Aprobar» (A3) + «Recibir mercancía» (página con control de calidad) | Tabla: n.º, proveedor, total, fecha, estado · Campos: proveedor, bodega destino, líneas (producto, variante, cantidad, costo), fecha esperada, notas |
| **MARKETING** | | | |
| 7.1 | Cupones | CRUD completo (Publicar = Activar) | Tabla: código, tipo, valor, usos/límite, vigencia, estado · Campos: código, tipo (%, monto fijo, 2x1, 3x2, 4x3, envío gratis), valor, compra mínima, límite total y por cliente, vigencia, productos/categorías aplicables, segmento |
| 7.2 | Campañas | CRUD completo (Publicar = Programar/Enviar) | Tabla: nombre, canal, segmento, programada, enviados, apertura %, estado · Campos: nombre, canal (correo, WhatsApp, push), segmento, plantilla, asunto, contenido (diseñador visual), prueba A/B, fecha de envío |
| 7.3 | Fidelidad | Pestañas: Niveles (CRUD) · Reglas de puntos (CRUD) · Insignias NFT (CRUD) | Niveles: nombre (Bronce→Platino), puntos mínimos, beneficios · Reglas: acción, puntos · NFT: nombre, imagen, red, contrato, criterio de emisión |
| 7.4 | Social Commerce | Pestañas: Canales (conectar/desconectar) · Publicaciones (CRUD) · Influencers (CRUD) · Analítica por red | Publicaciones: red, productos etiquetados, texto, media, fecha · Influencers: nombre, redes, código, comisión %, ventas |
| **CONTENIDO** | | | |
| 8.1 | Páginas | CRUD completo (Editar abre el editor visual en página) | Tabla: título, slug, plantilla, estado, actualizado · Campos: título, slug, contenido (editor visual), SEO |
| 8.2 | Landings | CRUD completo + «Leads» (Listar) | Tabla: título, evento, leads, vigencia, estado · Campos: título, slug, hero, oferta, cuenta regresiva, testimonios, formulario de lead, SEO |
| 8.3 | Lookbooks | CRUD completo | Tabla: portada, título, temporada, n.º productos, estado · Campos: título, temporada, imágenes con productos etiquetados |
| 8.4 | Blog | CRUD completo | Tabla: título, autor, categoría, publicado, estado · Campos: título, slug, portada, extracto, contenido, etiquetas, SEO |
| 8.5 | Eventos | CRUD completo | Tabla: nombre (Black Friday, Navidad…), fechas, landing, estado · Campos: nombre, fechas, landing asociada, cupones, SEO |
| 8.6 | Medios | Listar (rejilla de miniaturas + carpetas) · Ver · «Subir archivos» (página) · Eliminar (masivo) · A1 · A4 | Campos: archivo, carpeta, etiquetas, texto alternativo |
| **ANALÍTICA** | | | |
| 9.1 | Reportes | Página con filtros de periodo, KPI, gráficos y «Exportar» (CSV/PDF) | Ventas, conversión, carritos abandonados, búsquedas más frecuentes, ventas por marca y por red social |
| 9.2 | Inteligencia IA | Página con pestañas: Grafo de productos · Tendencias · Reabastecimiento sugerido · Precios sugeridos (aceptar/rechazar) | |
| **AUTOMATIZACIÓN** | | | |
| 10.1 | Flujos | CRUD completo (Publicar = Activar; «Pausar») + «Ejecuciones» (Listar · Ver) | Tabla: nombre, disparador, última ejecución, fallos, estado · Campos: nombre, disparador, pasos, canal |
| 10.2 | Webhooks | Listar · Ver (payload, firma, reintentos) | Tabla: origen (Stripe, transportadora, n8n…), evento, fecha, intentos, estado |
| 10.3 | Asistente IA | Ver · Editar (fuentes, límites, protección de datos) · Uso y feedback (página) · A2 | |
| **SEGURIDAD** | | | |
| 11.1 | Usuarios | CRUD completo | Tabla: nombre, correo, rol, 2FA, último acceso, estado · Campos: nombre, apellido, correo, teléfono, rol, contraseña temporal, estado |
| 11.2 | Roles | CRUD completo | Tabla: nombre, rol padre, n.º usuarios, n.º permisos · Campos: nombre, descripción, rol padre (jerarquía), permisos (matriz módulo × acción: ver, crear, editar, eliminar, publicar) |
| 11.3 | Permisos | CRUD completo | Tabla: clave, módulo, acción, n.º roles · Campos: clave, módulo, acción, descripción |
| 11.4 | Auditoría | Listar · Ver · Exportar | Tabla: fecha, usuario, acción, módulo, IP, resultado · Ver: antes/después del cambio |
| 11.5 | Solicitudes de datos | Listar · Ver · «Atender» (exportar / eliminar cuenta, T5) · A4 | Tabla: cliente, tipo, fecha, estado |
| **CONFIGURACIÓN** | | | |
| 12.1 | Pagos | Listar métodos (switch activar) · Editar método (credenciales enmascaradas, cuotas) · A2 | Tarjeta, PSE, transferencia, contra entrega, cripto |
| 12.2 | Envíos | Pestañas: Transportadoras (CRUD) · Zonas (CRUD: ciudades, costo, tiempo) · Envío gratis (monto) | |
| 12.3 | Impuestos y moneda | Ver · Editar · A2 | IVA, moneda base, redondeo |
| 12.4 | Web3 | Pestañas: Redes (CRUD) · Contratos (CRUD) · Transacciones (Listar · Ver) | Red, chain ID, RPC, contrato, tipo (ERC-20/ERC-721) |
| 12.5 | PWA y notificaciones | Ver · Editar (manifiesto, íconos, caché) · «Enviar aviso» (página) · historial push (Listar) | |

ENTREGA: primero páginas 00–03 (fundamentos, shell, componentes, plantillas T1–T5 y alertas A1–A4); después la página 04 con una fila por cada ítem de la tabla G, en orden.
```

---

## PROMPT 2 — ROL VENDEDOR · panel «Mi tienda» · desktop · claro

```text
Continúa el mismo archivo. Reutiliza SIN CAMBIOS los fundamentos, shell, componentes, plantillas T1–T5 y alertas A1–A4 del PROMPT 1. No crees componentes nuevos. Mismas reglas 1–11.

Página «05 · Vendedor». Aside con el mismo estilo; abajo el rol «Vendedor». El vendedor solo ve los ítems que su rol permite: diseña esta lista en orden, una fila por ítem, REUTILIZANDO los frames del administrador y quitando lo que no tiene permiso.

| N.º | Ítem | Diferencias con el administrador |
|---|---|---|
| 1 | Mi perfil | Igual |
| 2 | Mi tienda | Dashboard propio: mis ventas, pedidos por despachar, stock crítico, más vendidos. Sin «Configurar widgets» |
| 3.1–3.4 | Productos · Categorías · Marcas · Colecciones | Crear, editar, duplicar, importar. SIN «Eliminar» (no hay frame T5 ni A4) |
| 4.1 | Pedidos | Listar, Ver, cambiar estado, generar guía, cancelaciones |
| 4.2 | Pagos | Solo Listar y Ver; «Solicitar reembolso» (página) |
| 4.3 | Devoluciones | Aprobar/rechazar, recibir mercancía |
| 4.4 | Facturas | Listar, Ver, «Reenviar» (sin anular) |
| 4.6 | Envíos | Igual |
| 5.1 | Clientes | Ver perfil 360°, notas y etiquetas (sin fusionar, importar ni eliminar) |
| 5.2–5.4 | Segmentos · Conversaciones · Reseñas | Moderar reseñas; atender conversaciones escaladas |
| 6.1, 6.3, 6.4 | Stock · Proveedores · Órdenes de compra | Registrar movimientos, crear órdenes y recibir mercancía (sin aprobar) |
| 7.1–7.2 | Cupones · Campañas | Dentro de los límites de su permiso |
| 8.1–8.6 | Contenido | Editar y crear; SIN publicar ni eliminar |
| 9.1 | Reportes | Solo indicadores de su operación |
```

---

## PROMPT 3 — ROL CLIENTE · tienda + «Mi cuenta» · desktop (luego móvil 390)

```text
Continúa el mismo archivo. Mismos tokens, tipografía, botones, formularios, cards, tablas y alertas del PROMPT 1. Mismas reglas de nombres, una fila por sección, sin modales salvo alertas.

Shell de tienda: HEADER 72 px (logo, menú de categorías con megamenú, buscador con autocompletado e íconos de voz/imagen/QR, wallet, favoritos, carrito con contador, avatar) + FOOTER. Dentro de «Mi cuenta» se usa el MISMO aside de 264 px del panel.

Página «06 · Cliente» — aside de «Mi cuenta» en orden:
| N.º | Ítem | Interfaces |
|---|---|---|
| 1 | Resumen | Página única: pedidos recientes, puntos y nivel, favoritos |
| 2 | Mi perfil | Ver · Editar · A2 (datos, avatar, contraseña, 2FA, wallet vinculada) |
| 3 | Direcciones | CRUD completo (sin A3) · predeterminada |
| 4 | Métodos de pago | Listar · Crear (tokenizado) · Eliminar · A1 · A4 |
| 5 | Mis pedidos | Listar · Ver (timeline, mapa, factura, reordenar, reprogramar, cancelar = T5) |
| 6 | Devoluciones | Listar · Crear (pedido, productos, razón, resolución) · Ver (etiqueta PDF, estado) · A1 |
| 7 | Favoritos | Listar (cards de producto) · Eliminar · A4 |
| 8 | Fidelidad | Página: nivel, barra de progreso, historial de puntos, ranking, insignias NFT |
| 9 | Mis reseñas | CRUD completo (sin A3) |
| 10 | Notificaciones | Listar · Preferencias (Editar) · A2 |
| 11 | Asistente IA | Conversaciones: Listar · Ver (chat con fuentes y 👍/👎) · Eliminar · A4 |
| 12 | Privacidad | «Exportar mis datos» · «Eliminar mi cuenta» (T5) · A4 |

Después del desktop, repite cada fila en móvil 390 × 844 (aside → menú inferior).
```

---

## PROMPT 4 — VISITANTE · tienda pública · desktop (luego móvil 390)

```text
Continúa el mismo archivo con el shell de tienda del PROMPT 3. Mismos componentes. Una fila por flujo.

Página «07 · Tienda»:
| N.º | Pantalla | Contenido |
|---|---|---|
| 1 | Inicio | Hero de evento con cuenta regresiva, categorías destacadas, colecciones, recomendados IA, marcas premium, feed social, blog |
| 2 | Categoría | Breadcrumb, filtros laterales (talla, color, precio, marca), orden, rejilla de cards de producto, paginación |
| 3 | Búsqueda | Resultados, corrección «Quizás quisiste decir», búsqueda por imagen (subir foto) |
| 4 | Producto | Galería, variantes, precio y anterior tachado, stock, agregar al carrito, reseñas con fotos, relacionados, «comprados juntos» |
| 5 | Marca · Colección · Lookbook · Landing · Blog | Una pantalla cada una |
| 6 | Carrito | Página completa: líneas, cupón, totales, avisos de poco stock |
| 7 | Checkout | Wizard de 4 pasos en páginas: Datos (invitado o login) → Envío → Pago (tarjeta, PSE, transferencia, contra entrega, cripto con QR y wallet) → Confirmación con factura |
| 8 | Acceso | Iniciar sesión (correo, Google, Facebook, Apple, wallet) · Registro · Verificar correo · Recuperar contraseña · Código 2FA · Enlace mágico |
| 9 | Alertas de tienda | Producto agregado al carrito · Pedido confirmado · Pago rechazado (misma forma A1–A4) |
```

---

## PROMPT 5 — ROL INFLUENCER (si se habilita) · desktop · claro

```text
Continúa el mismo archivo. Mismo shell de panel del PROMPT 1 con rol «Influencer».

Página «08 · Influencer»:
| N.º | Ítem | Interfaces |
|---|---|---|
| 1 | Mi perfil | Ver · Editar · A2 |
| 2 | Resumen | KPI: clics, ventas referidas, comisión del mes; gráfico de desempeño |
| 3 | Referidos | Listar · Ver (pedido, fecha, comisión, estado) |
| 4 | Comisiones | Listar · Ver (periodo, monto, estado de pago) |
| 5 | Mis enlaces y códigos | Listar · Crear · Eliminar · A1 · A4 |
```

/////////////////////////
regaleme promptInterfaces.md en la carpeta docs con un prompt para la elaboración profesionalmente de las
  interfaces de usuario UI/UX del la tienda ecommerce de acuerdo a la información de los archivos
  ecommerce_matriz_trazabilidad_v34.xlsx y ESPECIFICACION_TECNICA_UNIFICADA_eCommerce_Web3-Portafolio.docx
  que sea con prioridad la parte desktop el panel admin  del rol administrador y despues los otros roles que
  muestre por filas las secciones completas con sus parte crear, listar por tablas, ver detalle, editar,
  eliminar que no sean modales y las  modales son para las alertas de se creo con exito un registro,
  actualizo, publico,elimino para que pase a la siguiente sección que el diseño sea uniforme y estandar que
  tengan todas las interfaces el mismo diseño de botones, encabezados, titulos, tipografia, menus, cards,
  tablas, el asiderbar, formularios que se reutilice componentes, cada operación de crud como crear, editar,
  eliminar, ver detalle, listar debe esta en plantillas separadas si se debe llamar la plantilla crear
  producto, editor producto y etc nombre claros,relacionados con la interfaz y cortos