# AI Service (FastAPI)

Servicio de IA de AulaDeIdiomas: calificación, feedback, tutor (RAG), herramientas de idioma y **voz a texto** (faster-whisper).

## Arranque local

```bash
cd apps/ai-service
python -m venv .venv
# Linux/macOS: source .venv/bin/activate   ·   Windows (PowerShell): .venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu
python scripts/check_ai_deps.py          # comprueba faster-whisper / ctranslate2 / PyAV en ESTE venv
uvicorn src.main:app --reload --port 8000
```

- `GET /health` → `{"status": "ok", "speech": {"available": true|false, "reason", "hint", ...}}`
- `GET /api/v1/speech/status` → mismo estado del motor de voz (sin autenticación, no carga el modelo)

## Voz a texto (faster-whisper)

Lo usan *Temas de conversación*, *Biblioteca de diálogos* y los juegos orales (`POST /api/v1/speech/transcribe`).

| Situación | Respuesta | Qué hacer |
|---|---|---|
| `faster-whisper` no instalado o su DLL no carga | `503` `code: SPEECH_ENGINE_MISSING` + WARNING **una vez** en el arranque | `pip install -r requirements.txt` en el venv con el que se lanza `uvicorn` y reiniciar |
| El modelo no se descarga/carga, o la inferencia falla | `503` `code: MODEL_INFERENCE_ERROR` | Revisar conexión (primera descarga), RAM y el log |
| Audio corrupto o formato no soportado | `422` `code: VALIDATION_ERROR` | Volver a grabar |

Mientras el servidor no tenga voz a texto, el frontend usa el **dictado del navegador** (Web Speech API en Chrome/Edge) o
pide escribir la respuesta; la grabación del turno se sigue guardando en *Mis grabaciones*.

Variables (`.env`): `WHISPER_MODEL` (`tiny` ~75 MB · `base` ~145 MB, por defecto · `small` ~480 MB) y
`WHISPER_COMPUTE_TYPE` (`int8` por defecto).

### Windows

1. **Mismo venv**: el error `No module named 'faster_whisper'` casi siempre significa que `uvicorn` corre con otro
   Python. Usa `.venv\Scripts\python -m pip install -r requirements.txt` y `.venv\Scripts\python -m uvicorn src.main:app`.
   `python scripts/check_ai_deps.py` imprime qué intérprete se está usando.
2. **Versión de Python**: `faster-whisper` depende de `ctranslate2`, `av` (PyAV) y `onnxruntime`, que solo traen
   ruedas precompiladas para Windows **x64** y versiones de Python soportadas. Usa **Python 3.13 x64** (la misma
   versión que CI y Docker). Si pip responde `No matching distribution found for ctranslate2` (Python muy nuevo,
   Python de 32 bits o Windows ARM64), crea el venv con `py -3.13 -m venv .venv`.
3. **`ImportError: DLL load failed` al importar ctranslate2**: instala el *Microsoft Visual C++ Redistributable
   2015–2022 (x64)* y reinicia la terminal.
4. **`int8` en CPU**: CTranslate2 lo soporta en CPUs x64 con AVX2. Si la CPU no lo admite, el servicio registra un
   WARNING y reintenta automáticamente con `compute_type="default"` (float32). También puedes fijar
   `WHISPER_COMPUTE_TYPE=float32` en `.env`.
5. **Descarga del modelo**: la primera transcripción descarga el modelo de Hugging Face (necesita conexión) a
   `%USERPROFILE%\.cache\huggingface\hub`. Para moverlo (p. ej. otra unidad) define `HF_HOME`. El aviso de symlinks
   de Hugging Face en Windows es inofensivo; se silencia con `HF_HUB_DISABLE_SYMLINKS_WARNING=1` o activando el
   *Modo de desarrollador* de Windows.
6. Verifica: `curl http://localhost:8000/health` debe mostrar `"speech": {"available": true, ...}`.

## Tests

```bash
python -m pytest tests/unit -q          # los tests con faster-whisper/espeak reales se omiten si no están instalados
```

## Lint y tipos

Mismos comandos que CI (`.github/workflows/ci.yml`) y que el pre-commit (`.lintstagedrc.mjs`), desde `apps/ai-service`:

```bash
# Instalación: requirements-dev.txt ya fija ruff==0.15.13 y mypy==2.1.0 (también instala torch: usa el índice CPU)
pip install -r requirements-dev.txt --extra-index-url https://download.pytorch.org/whl/cpu
# Solo las herramientas, sin el resto de dependencias:
pip install ruff==0.15.13 mypy==2.1.0

python -m ruff check .            # Lo que corre CI
python -m ruff format <archivos>  # Lo que corre el pre-commit sobre los archivos en stage
python -m mypy --ignore-missing-imports src   # No está en CI ni configurado en pyproject.toml (sin bloque [tool.mypy])
```

## Enrutador de modelos (tarea, idioma)

Dos archivos versionados en `config/` deciden qué modelo responde; cambiarlos no requiere tocar código (reiniciar el servicio):

| Archivo | Variable | Qué decide |
|---|---|---|
| `config/languages.json` | `LANGUAGES_CONFIG_PATH` | Estado del LLM propio por (tarea, idioma): `sin_entrenar` · `en_evaluacion` · `aprobado`; conjunto de evaluación por idioma |
| `config/model_routing.json` | `ROUTING_CONFIG_PATH` | Principal y respaldos por (tarea, idioma). Prioridad: par > tarea > `por_defecto`. `base` = `OLLAMA_MODEL` |

- Por defecto el principal de los 49 pares es el modelo base y no hay respaldos de tabla (añádelos por idioma solo con resultados de `run_eval.py`).
- Consultan el enrutador: `/own-llm/correct` y `/own-llm/corrector` (correcciones), el tutor (`tutor`), `/language-tools/translate`,
  `/lines` y la traducción que usa el corrector (`traduccion`, idioma = el lado que no es español) y el feedback (`feedback`).
  Sin idioma de la plataforma (tutor sin idioma, feedback con otro código) se usa el valor de la tarea o `por_defecto`, sin LLM propio.
- Escalera por falta de RAM (`OLLAMA_FALLBACK_MODELS`): tras un fallo `sin_ram` se prueban esos modelos más pequeños. La usan tutor,
  traducción y feedback (como antes, pero ahora visible: modelo y `motivo_respaldo`); los correctores no (del base pasan a las reglas).
- El LLM propio (`OLLAMA_CORRECTOR_MODEL`) no se escribe en la tabla: es principal solo en los pares `aprobado` y entonces el principal de la tabla queda como primer respaldo.
- Ambos archivos se validan al primer uso (tarea, idioma o estado desconocidos, `aprobado` sin conjunto de evaluación, LLM propio en la tabla → error).

## Evaluación del LLM propio (`run_eval.py`)

Requisitos: Ollama en `OLLAMA_URL` con `OLLAMA_MODEL` (modelo base) y `aula-corrector` registrado (`python -m training.writing_corrector.export_gguf --llama-cpp <ruta de llama.cpp>`).
El modelo base de la evaluación es `OLLAMA_MODEL`: debe ser el mismo que usa el servicio.

```bash
cd apps/ai-service
python -m tests.evaluation.run_eval                                   # aula-corrector vs OLLAMA_MODEL + aya-expanse:8b, qwen2.5:3b, mistral
python -m tests.evaluation.run_eval --compare qwen2.5:3b mistral      # Otros modelos a comparar (los que no estén en Ollama se omiten)
python -m tests.evaluation.run_eval --teacher-scores notas.json       # {"modelo": [notas 1-5]} de naturalidad de la traducción
python -m tests.evaluation.run_eval --limit 3                         # Prueba rápida con 3 casos
```

Salida (carpeta `data/`, fuera de git):

- `data/eval/report-<fecha>.json` — siempre: métricas por modelo, compuertas (`gates`) y traducciones para que las valoren los docentes.
- `data/eval/latest.json` — solo si TODAS las compuertas pasan; es la referencia de «no empeorar» de la siguiente ejecución.
- `data/own_llm/model_card.json` (variable `OWN_LLM_MODEL_CARD_PATH`) — ficha que sirve `GET /own-llm/model`.
- Código de salida `0` si todas las compuertas pasan, `1` si no.

Hoy `tests/evaluation/corrector_eval.jsonl` tiene 16 casos, todos en inglés, y las compuertas son globales (aún no por idioma y tarea:
lo añade el paso 6). Para aprobar el inglés: si en el reporte `gates.not_worse_than_base`, `json_valid_ge_98`, `p95_le_rnf03` y
`no_regression` son `true`, poner `"aprobado"` en `idiomas.en.llm_propio` de `config/languages.json` (las dos tareas de corrección
se evalúan con ese mismo conjunto) y reiniciar.

## Pendientes del enrutador

- **Tarea en `/own-llm/corrector`**: el campo opcional `tarea` (`correccion_dialogo` | `correccion_redaccion`) ya existe. Mientras NestJS
  no lo envíe se deduce: con `pregunta_previa` → `correccion_dialogo`; sin ella → `correccion_redaccion` (`correct_sentence.corrector_task`).
- **NestJS** (`generacion_contenido`, `preguntas_examen`) sigue con sus variables `OLLAMA_*`; se conectará con `GET /model-router/resolve`.
- **Otros flujos con LLM fuera de las 7 tareas** (diccionario `lookup-word`, gramática del sustantivo, clasificador de nivel, agentes
  guía/diálogo/juego, calificación) siguen con `OLLAMA_MODEL`: no tienen tarea en el enrutador. Decidir si se añaden tareas.
- **«Columbia» fuera del inglés**: `comun.paises_gentilicios` (activa antes del enrutador) también corrige «Columbia» en es/fr/de/pt con
  el nombre local (Colombia, Colombie, Kolumbien, Colômbia), nunca dentro de un nombre propio. Pendiente de que un docente de cada idioma
  la confirme. El gentilicio mal escrito («Columbian») no se corrige: «Columbian» también es correcto (pre-Columbian, District of Columbia).
- **NestJS** aún no lee `motivo_respaldo` (sus interfaces espejo de `own-llm-client.service.ts` y del asistente no tienen el campo).
- **`run_eval.py`** mide `json_valid` sin la señal `idioma_distinto` (llama al modelo directamente); se alinea con el servicio en el paso 6.
- **Propuestas de reglas sin validar** (inactivas): `fr.elision`, `de.sustantivos_mayuscula`, `pt.acentos`, `zh.puntuacion_ancho_completo`,
  `ru.alfabeto_cirilico`.

## Señales de respaldo (`motivo_respaldo`)

Un modelo se abandona solo por señales objetivas; el motivo va al log y a la respuesta (`CorrectorResponse.motivo_respaldo`,
`WritingResponse.motivo_respaldo`, `ChatResponse.motivo_respaldo` y el evento SSE `sources` del tutor, `TranslateResponse.motivo_respaldo`
y `FeedbackResponse.motivo_respaldo`). Es `null` si respondió el
principal (también si respondió en su reintento) y es el motivo por el que se dejó el principal cuando respondió un respaldo o solo las reglas.

| Motivo | Cuándo |
|---|---|
| `json_invalido` | La salida no es JSON (en `/corrector`, después del reintento del principal) |
| `validacion` | El JSON no cumple el contrato Pydantic |
| `contradictoria` | `/corrector`: veredicto «correcta» con errores o «con_errores» sin errores · `/correct`: lista errores pero `corrected_text` es el texto original sin cambios |
| `idioma_distinto` | `frase_corregida`/`corrected_text` en otro idioma (ver abajo) |
| `tiempo_agotado` · `error_ollama` · `sin_ram` | Fallo de Ollama (timeout · otro error HTTP o conexión · el modelo no cabe en RAM) |

`idioma_distinto` es conservadora (`src/shared/domain/output_language.py`): en chino y ruso solo si el alumno escribió en caracteres
chinos / cirílico y la corrección los perdió; en los idiomas latinos solo con ≥ 4 palabras, ≥ 20 letras, confianza ≥ 0,8 y si el texto
del alumno no estaba ya en ese otro idioma. Ante la duda no se activa. Las explicaciones (en español por diseño) no se evalúan.
En `/correct`, «texto corregido distinto con la lista vacía» NO es contradicción: el diff recupera esas correcciones (comas, mayúsculas).

## Reglas deterministas por idioma

Fuente única: `src/modules/own_llm/domain/rules/registry.py`. Una regla se aplica a un idioma solo si está **definida** para él,
**implementada** (función pura con pruebas) y tiene **`validada_por`** para ese idioma; si no, no se activa (lo comprueba
`tests/unit/use_cases/own_llm/test_rules_registry.py`). Las reglas activas antes del enrutador llevan `validada_por = "previa al enrutador"`.

Para activar una propuesta: el docente (nativo en chino y ruso, RNF-38) valida la regla y aporta casos reales → se implementa la función
con sus pruebas → se registra `validated_by={"<idioma>": "<docente>"}`.

## Plan del enrutador

| Paso | Contenido | Estado |
|---|---|---|
| 1 | Configuración central de los 7 idiomas (`config/languages.json`) | Hecho |
| 2 | `ModelRouter` + `config/model_routing.json`; campo opcional `tarea` en `/own-llm/corrector` | Hecho |
| 3 | Registro de reglas con `validada_por` por idioma | Hecho |
| 4 | Señales de respaldo: contradictoria en `/correct`, idioma distinto al pedido; `motivo_respaldo` en `CorrectorResponse`, `WritingResponse` y el tutor | Hecho |
| 4b | Conectar tutor, traducción y feedback al `ModelRouter` | Hecho |
| 5 | RAG: sin fragmentos → «no hay información en el material» o respuesta marcada «sin referencias»; mismas referencias para todos los modelos | Pendiente |
| 6 | `run_eval.py` por (tarea, idioma), archivo de aprobaciones, informe por idioma, modo sombra opcional | Pendiente |
| 7 | Exportación JSONL solo con ejemplos revisados, de origen propio o con licencia (antes: comprobar si el contenido importado llega a `curriculum_items` `common_error`) | Pendiente |
| 8 | Prompt del corrector parametrizado por idioma | Pendiente |
| 9 | Trazabilidad (RNF-35): modelo y versión, idioma, fragmentos del RAG, motivo del respaldo | Pendiente |
