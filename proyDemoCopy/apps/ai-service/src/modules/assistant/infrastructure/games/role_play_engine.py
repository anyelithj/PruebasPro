"""Motor Role-play — escenario con papel del agente y objetivos (restaurante, entrevista, aeropuerto, médico, hotel, reunión).

[Patrón]: Strategy (GameEngine) + State (objetivos pendientes → cumplidos).
[Principio]: determinístico primero — los objetivos se marcan por palabras clave, sin LLM; el LLM solo actúa el papel.
[Paradigma]: Funcional.
"""

from src.modules.assistant.domain.interfaces.game_engine import EngineMove, dialogue, says
from src.modules.assistant.domain.value_objects.game_context import GameContext
from src.modules.assistant.domain.value_objects.message import Message


def objectives_met(ctx: GameContext, user_input: str) -> list[str]:
    """Ids de objetivos cumplidos (los anteriores + los de este turno). [Paradigma]: función pura."""
    now = {o.id for o in ctx.objectives if o.id not in ctx.met and any(says(user_input, k) for k in o.keywords)}
    return sorted(set(ctx.met) | now)


class RolePlayEngine:
    def play(self, ctx: GameContext, user_input: str, history: list[Message]) -> EngineMove:
        met = objectives_met(ctx, user_input)
        pending = [o.text for o in ctx.objectives if o.id not in met]
        # [Fix 2026-11-27 · role-play largo y repetitivo]: termina al cumplir los objetivos O al llegar al tope de turnos (NestJS: 8)
        done = (bool(ctx.objectives) and not pending) or ctx.turn >= ctx.max_turns
        goals = f" so the customer can: {'; '.join(pending)}." if pending else "."
        ask = "Politely close the conversation now (goodbye). Do not ask anything." if done else f"NEVER repeat a question you already asked. Move the scene forward{goals}"
        return EngineMove(
            llm_prompt=(
                # El guion (`dialogue`) deja ver al LLM lo ya preguntado; las metas pendientes llevan la escena al final
                f"Role-play. You are {ctx.role or 'a friendly local'}. Stay in character and answer in 1–2 short sentences.\n"
                f"Conversation so far:\n{dialogue(history)}\nCustomer: {user_input}\n{ask}"
            ),
            fallback="Thank you, have a nice day!" if done else "Of course. Is there anything else I can help you with?",
            state={"met": met, "pending": pending, "finished": done},
        )
