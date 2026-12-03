"""Recorrido de la cadena de modelos (principal → respaldos) con motivo de respaldo — el ÚNICO mecanismo de respaldo.

Antes cada corrector tenía su propio bucle `for model in chain: try … except` (copias). Ahora los dos correctores (y el tutor y la
traducción en el paso 4b) pasan aquí el intento de un modelo; el enrutador decide la cadena y este bucle la recorre.
`reason` = por qué se abandonó el principal (último fallo del principal); None si respondió el principal.
[Patrón]: Chain of Responsibility + Template Method (el intento lo pone el llamador) | [Principio]: DRY + SRP | [Paradigma]: Funcional + asíncrono.
"""

import logging
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass
from typing import Generic, TypeVar

from src.shared.domain.fallback import FallbackReason, reason_of

logger = logging.getLogger("ai-service.model-router")
T = TypeVar("T")


@dataclass(frozen=True, slots=True)
class ChainResult(Generic[T]):
    value: T | None  # None = ningún modelo dio una salida válida
    model: str | None  # Modelo que respondió
    reason: (
        FallbackReason | None
    )  # Motivo del respaldo (None si respondió el principal)


async def run_chain(
    models: Sequence[str],
    attempt: Callable[[str], Awaitable[T]],
    *,
    label: str = "",
    ram_fallbacks: Sequence[str] = (),
) -> ChainResult[T]:
    """Prueba los modelos en orden hasta una salida válida. Un fallo que no es del modelo (bug) se relanza.

    `ram_fallbacks` (escalera de OLLAMA_FALLBACK_MODELS): tras un fallo «sin_ram» se prueban a continuación los modelos más pequeños
    que aún no estén en la cola — la misma escalera que antes aplicaba OllamaClient por dentro, ahora visible (modelo y motivo).
    """
    queue = list(models)
    primary = queue[0] if queue else None
    reason: FallbackReason | None = None
    i = 0
    while i < len(queue):
        model = queue[i]
        i += 1
        try:
            value = await attempt(model)
        except Exception as exc:  # noqa: BLE001 — se clasifica; lo que no es fallo del modelo se relanza abajo
            failure = reason_of(exc)
            if failure is None:
                raise
            logger.warning(
                "%s: %s falló (%s): %s",
                label or "cadena",
                model,
                failure.value,
                str(exc)[:200],
            )
            if model == primary:
                reason = failure
            if failure is FallbackReason.SIN_RAM:
                queue[i:i] = [
                    m for m in ram_fallbacks if m not in queue
                ]  # A continuación, sin repetir
            continue
        if model != primary:
            logger.info(
                "%s: respondió el respaldo %s (motivo: %s)",
                label or "cadena",
                model,
                reason.value if reason else "-",
            )
        return ChainResult(value, model, None if model == primary else reason)
    return ChainResult(None, None, reason)
