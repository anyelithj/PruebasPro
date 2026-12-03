"""Helper compartido: pedir JSON al LLM y degradar sin romper la petición.

[Patrón]: Template Method funcional (prompt → JSON → dict) + Null Object (None si falla).
[Principio]: DRY (lo usan LanguageTools, Assistant/juegos y Grading/práctica) + determinístico primero (el llamador decide el respaldo).
[Paradigma]: Funcional + asíncrono.
"""

import json
import logging
from typing import Any

from src.modules.feedback.domain.interfaces.llm_client import LLMClient
from src.shared.domain.fallback import FallbackReason, RejectedOutput

logger = logging.getLogger("ai-service.llm-json")


async def generate_json_strict(
    llm: LLMClient, prompt: str, *, system: str, model: str, max_tokens: int = 300, temperature: float = 0.2
) -> dict[str, Any]:
    """[Paso 4b]: objeto JSON de UN modelo de la ruta; lanza en vez de devolver None → run_chain clasifica el motivo.

    ModelInferenceError (Ollama) · json.JSONDecodeError (json_invalido) · RejectedOutput(validacion) si no es un objeto.
    """
    raw = await llm.generate(prompt, system=system, max_tokens=max_tokens, temperature=temperature, json_mode=True, strict=True, model=model)
    data = json.loads(raw)
    if not isinstance(data, dict):  # El contrato es un objeto, no una lista ni un escalar
        raise RejectedOutput(FallbackReason.VALIDACION, "la salida JSON no es un objeto")
    return data


async def generate_json(
    llm: LLMClient, prompt: str, *, system: str, max_tokens: int = 300, temperature: float = 0.2
) -> dict[str, Any] | None:
    """Devuelve el objeto JSON del LLM o None (LLM caído, texto de respaldo o JSON inválido)."""
    try:
        raw = await llm.generate(prompt, system=system, max_tokens=max_tokens, temperature=temperature, json_mode=True)
        data = json.loads(raw)
        return data if isinstance(data, dict) else None  # `isinstance`: el contrato es un objeto, no una lista
    except Exception as exc:  # noqa: BLE001 — cualquier fallo del LLM degrada a None (el IPA y los motores deterministas siguen)
        logger.warning("LLM sin JSON válido: %s", exc)
        return None
