"""Puerto del agente conversacional.

[Patrón]: Port (Hexagonal) + Strategy (cualquier agente que responda a una conversación).
[Principio]: DIP + ISP.
[Paradigma]: POO estructural (`Protocol`) + Value Objects (`dataclass(frozen=True)`).
[Sprint 7.9]: la respuesta lleva sus fuentes y quién respondió (faq | manual | llm | none) → el Agente Guía cita la sección y la UI lo muestra.
"""

from dataclasses import dataclass, field
from typing import Any, Literal, Protocol

from src.modules.assistant.domain.entities.conversation import Conversation
from src.modules.assistant.domain.value_objects.language_usage import LanguageUsage
from src.modules.assistant.domain.value_objects.screen_context import ScreenContext
from src.shared.domain.fallback import FallbackReason

AnsweredBy = Literal["faq", "manual", "llm", "engine", "none"]  # [Sprint 8.7]: «engine» = motor determinista del juego


@dataclass(frozen=True)
class Source:
    """Cita de una respuesta: FAQ, sección del manual o fragmento del temario (trazabilidad: de dónde salió)."""

    kind: Literal["faq", "manual", "curriculum"]  # [Tarea 9]: «curriculum» = fragmento del RAG del tutor
    id: str  # Id de la FAQ, «slug#sección» del manual o id del fragmento
    title: str  # Pregunta de la FAQ, título de la sección o tema del recurso
    ref: str | None = None  # Artículo del manual al que enlaza (slug) o fuente del recurso (URL / archivo), si hay


@dataclass(frozen=True)
class AgentReply:
    text: str
    sources: list[Source] = field(default_factory=list)
    answered_by: AnsweredBy = "llm"
    game_state: dict[str, Any] | None = None  # [Sprint 8.7]: eventos de la partida (acierto, falta, objetivos) para NestJS
    language_usage: LanguageUsage | None = None  # [2026-10-28]: % de palabras del alumno en el idioma meta vs meta del nivel (solo tutor)
    fallback_reason: FallbackReason | None = None  # [Paso 4]: por qué no respondió el modelo (solo tutor por ahora); None = sin respaldo


class Agent(Protocol):
    async def reply(
        self,
        conversation: Conversation,
        user_input: str,
        language: str | None = None,
        context: ScreenContext | None = None,
    ) -> AgentReply: ...
