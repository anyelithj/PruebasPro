"""Motor Debate rápido — el usuario defiende una postura; el agente contraargumenta.

[Patrón]: Strategy (GameEngine).
[Principio]: determinístico primero — longitud mínima, conectores usados y fin de partida sin LLM.
[Paradigma]: Funcional.
"""

from src.modules.assistant.domain.interfaces.game_engine import EngineMove, dialogue, says, words
from src.modules.assistant.domain.value_objects.game_context import GameContext
from src.modules.assistant.domain.value_objects.message import Message

MIN_WORDS = 8
# Conectores argumentativos (inglés por defecto; el feedback premia usarlos)
CONNECTORS = ("because", "however", "therefore", "although", "for example", "in my opinion", "on the other hand")


class DebateEngine:
    def play(self, ctx: GameContext, user_input: str, history: list[Message]) -> EngineMove:
        if ctx.turn > ctx.max_turns:
            return EngineMove(reply="¡Fin del debate! Revisa tus métricas de fluidez.", state={"finished": True})
        if len(words(user_input)) < MIN_WORDS:
            return EngineMove(reply=f"Desarrolla tu argumento (mínimo {MIN_WORDS} palabras).", state={"accepted": False})
        used = [c for c in CONNECTORS if says(user_input, c)]
        last = ctx.turn >= ctx.max_turns  # [2026-11-27]: último argumento → el agente concluye y la partida termina
        ask = (
            "Close the debate in ONE short sentence summarising both views. Do not ask anything."
            if last
            else "Reply with ONE short, polite NEW counter-argument (max 2 sentences, never repeat an earlier one) and end with a question."
        )
        return EngineMove(
            llm_prompt=f"Debate topic: {ctx.topic}.\nDebate so far:\n{dialogue(history)}\nThe student argues: {user_input}\n{ask}",
            fallback="Thank you, it was a good debate." if last else "That's a fair point, but have you considered the opposite view? Why?",
            state={"accepted": True, "connectors": used, **({"finished": True} if last else {})},
        )
