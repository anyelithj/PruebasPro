"""Motor Historia encadenada — usuario y agente añaden una frase por turno usando la palabra del turno.

[Patrón]: Strategy (GameEngine).
[Principio]: determinístico primero — la palabra obligatoria del turno, la longitud mínima y el FIN se validan sin LLM.
[Paradigma]: Funcional.
"""

from src.modules.assistant.domain.interfaces.game_engine import EngineMove, dialogue, says, words
from src.modules.assistant.domain.value_objects.game_context import GameContext
from src.modules.assistant.domain.value_objects.message import Message

MIN_WORDS = 4


def word_for_turn(ctx: GameContext) -> str | None:
    """Palabra obligatoria del turno: rota sobre el vocabulario de la sesión. [Paradigma]: función pura."""
    return ctx.vocabulary[(ctx.turn - 1) % len(ctx.vocabulary)] if ctx.vocabulary else None


class ChainedStoryEngine:
    def play(self, ctx: GameContext, user_input: str, history: list[Message]) -> EngineMove:
        required = word_for_turn(ctx)
        if len(words(user_input)) < MIN_WORDS:
            return EngineMove(reply=f"Escribe una frase completa (mínimo {MIN_WORDS} palabras).", state={"accepted": False, "required": required})
        if required and not says(user_input, required):
            return EngineMove(reply=f"Tu frase debe usar la palabra «{required}».", state={"accepted": False, "required": required})
        # [Fix 2026-11-27 · «parece no tener fin»]: el último turno cierra la historia (max_turns lo fija NestJS por juego)
        last = ctx.turn >= ctx.max_turns
        nxt = None if last else (ctx.vocabulary[ctx.turn % len(ctx.vocabulary)] if ctx.vocabulary else None)
        ask = "Write ONE short sentence that ENDS the story" if last else "Continue with ONE short NEW sentence (never repeat an earlier one)"
        return EngineMove(
            llm_prompt=(
                # [Fix 2026-11-27 · repetía lo mismo]: el guion completo (`dialogue`) + prohibición explícita de repetir
                f"We are writing a story together. Opening: {ctx.topic or 'anything'}.\nStory so far:\n{dialogue(history)}\n"
                f"Learner: {user_input}\n{ask}" + (f" that uses the word '{nxt}'." if nxt else ".")
            ),
            fallback="And they lived happily ever after. The end." if last else "And then something unexpected happened…",
            state={"accepted": True, "next_word": nxt, **({"finished": True} if last else {})},
        )
