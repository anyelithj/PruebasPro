# Diseño · Evaluación de competencias por destreza (MCER A1–C2)

> Estado: **Fases 1–3 implementadas (2026-11-22)** · escala EAD + Writing y Speaking con rúbrica del LLM propio + revisión docente (RF-153, RF-156, RF-157, RF-158). Pendientes: fases 4–6 (RF-154, RF-155 y RF-159 a 161).

## 1. Problema y principios

Hoy el certificado de curso exige **curso al 100 % + examen final ≥ 70 % (3 intentos)**. Eso mide que el curso se completó, no que se domina el idioma. Los exámenes solo tienen preguntas escritas (opción múltiple, V/F, respuesta abierta), así que Listening y Speaking no se evalúan.

Principios:

1. **Completar ≠ dominar.** El certificado de curso sigue igual. Se añade un **certificado de nivel** que exige demostrar las cuatro destrezas.
2. **Destrezas receptivas por regla, productivas con rúbrica.**
   - Reading y Listening se corrigen de forma determinista (clave de respuestas), sin LLM.
   - Writing y Speaking: el LLM propio **propone** la puntuación con la rúbrica MCER y el docente **valida** antes de certificar.
3. **Nada quemado.** Bandas, rúbricas, tareas y pesos viven en la BD (sembrados una vez y editables por el ADMIN).
4. **Reutilizar lo que existe.**
   - Exámenes (`quiz`): Quiz, Question y QuizSession.
   - Corrector `own_llm`.
   - `speech` (faster-whisper y métricas de fluidez).
   - `level_classifier` (RF-148).
   - Audio TTS cacheado (RF-55).
   - Cola Bull.
   - Diseño `docs/interfaces/33.3_resultado_del_examen_puntaje_y_desglose_por_destrezas`.

## 2. Escala de dominio (0–210)

Nombre propio de la plataforma: **Escala Aula de Dominio (EAD)**. No se usa «Cambridge English Scale», que es una marca registrada.

| Banda | EAD | Lectura |
|---|---|---|
| Pre-A1 | 0–99 | Aún no alcanza A1 |
| A1 | 100–119 | |
| A2 | 120–139 | |
| B1 | 140–159 | |
| B2 | 160–179 | |
| C1 | 180–199 | «C1 Target» |
| C2 | 200–210 | «C2 Exceptional» |

### 2.1 Del porcentaje a la escala

Cada examen de nivel L informa resultados en L−1, L y L+1 (como los exámenes oficiales). La conversión es lineal por tramos, con anclas guardadas en BD (`scale_anchors`):

| % de aciertos o rúbrica | EAD |
|---|---|
| 0 % | inicio(L) − 20 |
| 70 % (aprobado actual) | inicio(L) |
| 90 % | inicio(L) + 20 = inicio(L+1) |
| 100 % | inicio(L) + 30 (tope 210) |

Por ejemplo, en un examen C1 un 92,5 % en Reading da 180 + 20 + 2,5 × 1 ≈ **203**.

### 2.2 Calificación por destreza

- **A**: alcanza la banda L+1 («C2 Ready» en un examen C1).
- **B**: mitad alta de la banda L.
- **C**: mitad baja de la banda L (aprobado).
- **Sin calificación**: por debajo de inicio(L). Se informa la banda alcanzada.

### 2.3 Resultado global

- **EAD global** = media redondeada de las cuatro destrezas (informativa).
- **Nivel certificado** = el más alto L en el que **las cuatro destrezas ≥ inicio(L)**, es decir, el mínimo entre ellas. Así una destreza fuerte no tapa una débil.

## 3. Destrezas y tipos de ítem

| Destreza | Ítems | Corrección | Reutiliza |
|---|---|---|---|
| **Reading & Use of English** | Texto + opción múltiple, V/F, huecos, formación de palabras, ordenar | Regla (clave) | `grading/grade` y `batch` |
| **Listening** | Audio (TTS del servidor o grabación con licencia) + opción múltiple, V/F, huecos · máx. 2 reproducciones | Regla (clave) | `/api/audio` (RF-55) |
| **Writing** | Tarea por nivel (correo A2, ensayo B2, informe C1…) con rango de palabras | LLM propone rúbrica → docente valida | `own_llm/correct` + rúbrica nueva |
| **Speaking** | Grabación por tarea: leer en voz alta, describir imagen, opinar 1–2 min | Transcripción + métricas (regla) + LLM sobre la transcripción → docente valida | `speech/transcribe`, `speech/fluency` |

### 3.1 Rúbrica (0–5 por criterio, descriptores MCER por nivel en BD)

- **Writing**:
  - Cumplimiento de la tarea.
  - Organización y coherencia.
  - Alcance lingüístico (léxico y gramática).
  - Corrección.
- **Speaking**:
  - Fluidez: sale de las métricas `words_per_minute`, `pauses` y `longest_run_s`, comparadas con bandas por nivel. Es determinista.
  - Coherencia: la propone el LLM.
  - Alcance lingüístico: lo propone el LLM.
  - Pronunciación: % de palabras reconocidas en la tarea de leer en voz alta. Es una aproximación y siempre la revisa el docente.

El % de la rúbrica es (suma ÷ máximo) y se convierte con la tabla 2.1.

### 3.2 Límites honestos del LLM

- El modelo local (qwen2.5:3b u `own_llm`) **no certifica solo**.
- Toda puntuación productiva nace `provisional` y solo pasa a `validated` cuando la revisa un docente.
- El LLM devuelve criterio a criterio con **cita de evidencia** del texto del alumno. Sin evidencia, no puntúa ese criterio.
- **Calibración antes de activar la propuesta automática:**
  1. Juego de ≥ 30 muestras por nivel y destreza puntuadas por docentes.
  2. Se mide el acuerdo (QWK ≥ 0,6 por criterio).
  3. Si no se alcanza, la UI muestra la propuesta del LLM solo como ayuda al docente.

## 4. Contenido adecuado al nivel

1. **Al crear o editar** cualquier recurso, actividad o ítem de examen:
   - Ya existe: `level_classifier/classify` estima el nivel (RF-148).
   - Nuevo: si difiere más de una banda del nivel declarado, el elemento queda con la marca **«Nivel dudoso»** y no se publica sin confirmación del docente.
2. **Auditoría por lotes** (ADMIN, cola Bull): reclasifica todo el contenido publicado de un idioma y devuelve la lista de desajustes en Gestión.
3. **Vocabulario por nivel**: una tabla `level_wordlists` (lema → nivel) con licencia abierta, que se verificará antes de importar. El clasificador la usa como indicador más.
4. **Exámenes de nivel**: la mezcla de ítems sigue una **especificación** por nivel en BD (cuántos ítems por destreza y tipo, rango de palabras del texto, duración del audio). El generador con IA debe cumplirla, y un examen que no la cumple no se publica.

## 5. Aprendizaje adaptativo

- Tras cada evaluación se calcula la **destreza más débil** (menor EAD).
- Se recomiendan actividades y recursos publicados del mismo idioma y nivel con `skill` igual a esa destreza. El campo `skill` ya existe en recursos.
- Se recomienda una **reevaluación** solo de esa destreza cuando el alumno completa N actividades recomendadas (N en BD, por defecto 5).
- Las recomendaciones salen en el Dashboard del estudiante y en «Mi plan de estudio».

## 6. Modelo de datos (NestJS · TypeORM · migraciones)

| Tabla | Columnas clave | Notas |
|---|---|---|
| `questions` (existente) | + `skill` (`reading`·`use_of_english`·`listening`·`writing`·`speaking`) · + `audio_key` · + `task` jsonb (palabras mín/máx, duración, imagen) | Los tipos actuales sirven para Reading y Listening; Writing y Speaking usan `open_answer` y `speaking` (nuevo) |
| `assessment_sittings` | id · user_id · language · level · status (`in_progress`·`submitted`·`provisional`·`validated`) · started_at · submitted_at | Una «convocatoria» de nivel con las cuatro destrezas |
| `skill_scores` | id · sitting_id · skill · raw · max · percent · ead · band · grade · status (`provisional`·`validated`) · rubric jsonb (criterio → puntos, evidencia) · source (`rule`·`ai`·`teacher`) · model · reviewed_by · reviewed_at | Una fila por destreza |
| `speaking_responses` | id · sitting_id · question_id · audio_key · transcript · metrics jsonb | El audio va en el almacenamiento de medios ya existente |
| `scale_anchors` | level · start · pass_percent · upper_percent | Sección 2.1, editable por el ADMIN |
| `rubric_descriptors` | skill · criterion · level · score · descriptor_es | Rúbrica MCER |
| `exam_specs` | level · skill · item_type · count · constraints jsonb | Sección 4.4 |
| `level_wordlists` | language · lemma · level · source | Sección 4.3 |
| `level_audit` | content_type · content_id · declared · estimated · confidence · status | Sección 4.1 y 4.2 |

## 7. API

### NestJS (`/api/v1`, módulo nuevo `assessment`)

| Método | Ruta | Rol | Qué hace |
|---|---|---|---|
| GET | `/assessment/scale` | público | Bandas y anclas (la UI pinta la escala) |
| POST | `/assessment/sittings` | USER | Abre convocatoria `{ language, level }` (respeta los 3 intentos) |
| GET | `/assessment/sittings/:id` | dueño · TEACHER · ADMIN | Preguntas por destreza (sin claves) y estado |
| POST | `/assessment/sittings/:id/answers` | dueño | Respuestas de Reading, Listening y Writing |
| POST | `/assessment/sittings/:id/speaking/:questionId` | dueño | Grabación multipart (≤ 20 MB) → cola de transcripción |
| POST | `/assessment/sittings/:id/submit` | dueño | Cierra · corrige por regla · encola la rúbrica IA |
| GET | `/assessment/me` | USER | Mis convocatorias y resultados (diseño 33.3) |
| GET | `/assessment/review` | TEACHER · ADMIN | Cola de Writing y Speaking por validar |
| PATCH | `/assessment/scores/:id` | TEACHER · ADMIN | Validar o ajustar la rúbrica (motivo obligatorio si cambia) |
| POST | `/assessment/level-audit` | ADMIN | Lanza la auditoría de contenido (Bull) |
| GET | `/assessment/level-audit` | TEACHER · ADMIN | Desajustes de nivel |

El BFF de Next.js necesita el prefijo `assessment` en `forward.ts`, con métodos GET, POST y PATCH, y su test.

### FastAPI (nuevo en `grading`; el resto se reutiliza)

| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/grading/writing-rubric` | Texto + tarea + nivel → puntos por criterio con evidencia (JSON validado con Pydantic) |
| POST | `/grading/speaking-rubric` | Transcripción + métricas + tarea + nivel → coherencia y alcance (la fluidez la calcula una función pura) |
| — | `/speech/transcribe` · `/speech/fluency` · `/level-classifier/classify` | Ya existen |

## 8. Reglas de negocio

1. Certificado de **curso**: sin cambios (100 % + final ≥ 70 %, 3 intentos).
2. Certificado de **nivel MCER**:
   - Convocatoria `validated`, con las cuatro destrezas ≥ inicio(L) (sección 2.3).
   - Lo emite el mismo flujo de certificados (PDF, SHA-256, verificación), con el desglose EAD por destreza.
3. Máximo 3 convocatorias por idioma y nivel cada 30 días (ventana en BD).
4. Una puntuación `provisional` se muestra al alumno como «pendiente de revisión docente» y nunca certifica.
5. El docente que ajusta una nota deja motivo (auditoría). La nota IA original se conserva.
6. Listening: máximo 2 reproducciones por audio (control en cliente y en servidor por contador de la respuesta).
7. Speaking: grabación de 15–180 s según la tarea. Un audio vacío o inaudible pide repetir sin gastar intento.
8. Contenido marcado «Nivel dudoso» no se publica sin confirmación (sección 4.1).

## 9. Interfaz

- **Estudiante**:
  - «Examen de nivel» con secciones por destreza (cronómetro por sección).
  - Grabadora: reutiliza `voice-recorder` de Angular.
  - Resultado con el diseño 33.3: tarjeta EAD por destreza con barra, banda, calificación (A/B/C) y % («92,5 % de acierto baremado»), además de recomendaciones.
- **Docente**: «Gestión → Exámenes → Por revisar» con texto o audio, transcripción, propuesta IA por criterio con evidencia, y validar o ajustar.
- **ADMIN**: «Gestión → Recursos → Auditoría de nivel» y edición de bandas, rúbricas y especificaciones.

## 10. Riesgos

| Riesgo | Mitigación |
|---|---|
| LLM pequeño poco fiable puntuando | Revisión docente obligatoria · calibración (sección 3.2) · evidencia citada |
| CPU lenta (Ollama + Whisper en 8 GB) | Todo por cola Bull con progreso por SSE (ya existe); el alumno no espera en pantalla |
| Pronunciación mal medida en música o ruido | Solo tarea de leer en voz alta, ponderación baja, revisión docente |
| Licencias (listas de vocabulario, audios) | Verificar licencia antes de importar; TTS propio para Listening |

## 11. Requisitos propuestos (pasan al Informe al aprobar)

| RF | Requisito | Trazabilidad |
|---|---|---|
| RF-153 | Escala de dominio EAD 0–210 por destreza con bandas y anclas editables | NestJS Assessment |
| RF-154 | Convocatoria de nivel con las cuatro destrezas (Reading, Listening, Writing, Speaking) | NestJS Assessment · Angular Assessment |
| RF-155 | Listening con audio y límite de reproducciones | NestJS Assessment · NestJS Audio |
| RF-156 | Speaking por grabación: transcripción, métricas de fluidez y rúbrica | NestJS Assessment · FastAPI Speech · FastAPI Grading |
| RF-157 | Writing con rúbrica MCER propuesta por el LLM propio | FastAPI Grading · FastAPI OwnLlm |
| RF-158 | Revisión docente de Writing y Speaking (validar o ajustar con motivo) | NestJS Assessment · Next.js Quiz |
| RF-159 | Certificado de nivel MCER por las cuatro destrezas | NestJS Assessment · NestJS Certificates |
| RF-160 | Auditoría de nivel del contenido y marca «Nivel dudoso» | NestJS Assessment · FastAPI LevelClassifier |
| RF-161 | Recomendaciones adaptativas por la destreza más débil y reevaluación | NestJS Assessment · Next.js Dashboard |

## 12. Plan por fases

1. **Escala y Reading/Listening** (RF-153 a 155): tablas, anclas, `skill` en preguntas, convocatoria, corrección por regla, resultado 33.3. *Valor inmediato y sin IA.*
2. **Writing** (RF-157 y 158): rúbrica, endpoint FastAPI, cola de revisión docente.
3. **Speaking** (RF-156): grabación, transcripción en cola, métricas y rúbrica.
4. **Certificado de nivel** (RF-159).
5. **Contenido y adaptativo** (RF-160 y 161): auditoría de nivel, listas de vocabulario, recomendaciones.
6. **Calibración** con muestras reales antes de activar la propuesta IA sin aviso.
