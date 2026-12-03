"""Motivos de respaldo (lista cerrada) y clasificación de fallos de un modelo.

Una respuesta pasa al siguiente modelo de la cadena SOLO por señales objetivas, nunca porque el modelo «diga que no sabe»:
JSON inválido, fallo de validación (Pydantic), tiempo agotado, error de Ollama, falta de RAM, respuesta contradictoria o
corrección en un idioma distinto al pedido. El motivo se registra en el log y se devuelve en la respuesta (`motivo_respaldo`).
[Patrón]: Value Object (enum) + Exception Translation | [Principio]: SSOT (un solo vocabulario de motivos) | [Paradigma]: Funcional.
"""

import json
from enum import StrEnum

from pydantic import ValidationError

from src.shared.exceptions.custom_errors import ModelInferenceError

# Texto genérico cuando el LLM no responde (lo devuelve OllamaClient sin `strict` y lo usa el tutor como respaldo)
LLM_UNAVAILABLE_TEXT = (
    "Revisa el concepto clave de la pregunta. "
    "Intenta descomponer el problema en pasos más pequeños y compara tu respuesta con la información que ya conoces sobre el tema."
)
CONTRADICTION = "contradictoria"  # Tipo de error Pydantic (PydanticCustomError) de una salida incoherente consigo misma


class FallbackReason(StrEnum):
    JSON_INVALIDO = "json_invalido"
    VALIDACION = "validacion"
    TIEMPO_AGOTADO = "tiempo_agotado"
    ERROR_OLLAMA = "error_ollama"
    CONTRADICTORIA = "contradictoria"
    IDIOMA_DISTINTO = "idioma_distinto"
    SIN_RAM = "sin_ram"


class RejectedOutput(ValueError):
    """Salida del modelo descartada por una señal objetiva (hereda de ValueError: los llamadores existentes la siguen capturando)."""

    def __init__(self, reason: FallbackReason, detail: str = "") -> None:
        super().__init__(f"{reason.value}: {detail}" if detail else reason.value)
        self.reason = reason


def reason_of(exc: BaseException) -> FallbackReason | None:
    """Excepción → motivo de respaldo; None = no es un fallo del modelo (el llamador la relanza). Función pura."""
    if isinstance(exc, RejectedOutput):
        return exc.reason
    if isinstance(exc, ModelInferenceError):
        return FallbackReason(exc.reason) if exc.reason else FallbackReason.ERROR_OLLAMA
    if isinstance(
        exc, ValidationError
    ):  # Antes que ValueError: ValidationError hereda de ValueError
        contradictory = any(e.get("type") == CONTRADICTION for e in exc.errors())
        return (
            FallbackReason.CONTRADICTORIA
            if contradictory
            else FallbackReason.VALIDACION
        )
    if isinstance(exc, json.JSONDecodeError):
        return FallbackReason.JSON_INVALIDO
    return None
