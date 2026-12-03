@../../CLAUDE.md

# FastAPI — reglas de esta app

- **Trazabilidad:** hoja «🤖 FastAPI Python» de la matriz · árbol `docs/fastapi_estructura.md`.
- Hexagonal por módulo (`src/modules/<x>/domain · application · infrastructure · presentation`): esquemas Pydantic v2 en `application/schemas`, casos de uso en `application/use_cases`, clientes (Ollama, RAG, FAISS) en `infrastructure`, routers en `presentation`.
- Determinista primero: reglas y datos locales antes que el LLM; el LLM (Ollama) es el respaldo y su salida se valida con Pydantic.
- Errores con código estable (`VALIDATION_ERROR`, `SPEECH_ENGINE_MISSING`…) para que NestJS y los frontends los traduzcan.
- Arranque: `.venv\Scripts\python -m uvicorn src.main:app --reload --port 8000`. Tests: `pytest`.
