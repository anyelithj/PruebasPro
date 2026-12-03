"""Reglas deterministas del corrector para los 7 idiomas (deterministic-first, Anexo A).

Qué regla se aplica a qué idioma lo decide SOLO el registro (`registry.py`): definida para ese idioma, implementada y con `validada_por`.
Orden de prioridad (si dos hallazgos se solapan gana el primero) = orden del registro. El signo final se añade al final con `finalize`.
El LLM solo cubre lo que estas reglas no resuelven; con Ollama caído, el corrector devuelve al menos esto.
[Patrón]: Registry (idioma → reglas) + Chain of Responsibility por prioridad | [Principio]: OCP (una regla = una entrada) + DRY
[Paradigma]: Funcional (todas las reglas son funciones puras).
"""

from collections.abc import Sequence

from src.modules.own_llm.domain.rules.common import apply_findings, without_overlaps
from src.modules.own_llm.domain.rules.context import RuleContext
from src.modules.own_llm.domain.rules.registry import RuleKind, active_rules, rule
from src.shared.domain.error_finding import ErrorFinding

SPANISH_OPENING = "es.signos_apertura"


def rule_findings(text: str, ctx: RuleContext) -> list[ErrorFinding]:
    """Hallazgos deterministas de `text` sin solapes, por prioridad, solo con las reglas activas del idioma. Función pura."""
    return without_overlaps(
        [r.impl(text, ctx) for r in active_rules(ctx.language, RuleKind.FINDINGS)]
    )


def finalize(
    text: str, findings: Sequence[ErrorFinding], ctx: RuleContext
) -> list[ErrorFinding]:
    """Reglas de cierre activas del idioma (signo final: punto, «?» o 。/？ en chino). Función pura."""
    out = list(findings)
    for r in active_rules(ctx.language, RuleKind.CLOSING):
        out = r.impl(text, out, ctx)
    return out


def accepts_llm_finding(text: str, finding: ErrorFinding, language: str) -> bool:
    """¿Pasa el hallazgo del LLM los filtros activos de su idioma? (sin filtros activos → sí). Función pura."""
    return all(
        r.impl(text, finding) for r in active_rules(language, RuleKind.LLM_FILTER)
    )


def polish(text: str, language: str) -> str:
    """Texto ya corregido por las reglas del idioma (mayúscula, signo final, ¿¡, países…) — lo usan las traducciones al español. Función pura."""
    if not text.strip():
        return text
    ctx = RuleContext(language)
    return apply_findings(text, finalize(text, rule_findings(text, ctx), ctx))


def opening_marks(text: str) -> str:
    """Solo los signos de apertura del español (¿ ¡) que falten → no toca mayúsculas ni el punto de respuestas cortas («sí»). Función pura."""
    opening = rule(SPANISH_OPENING)
    if not text.strip() or not opening.active_for("es"):
        return text
    return apply_findings(text, opening.impl(text, RuleContext("es")))


__all__ = [
    "RuleContext",
    "accepts_llm_finding",
    "apply_findings",
    "finalize",
    "opening_marks",
    "polish",
    "rule_findings",
    "without_overlaps",
]
