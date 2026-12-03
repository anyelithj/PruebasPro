"""Rúbrica MCER de una redacción — reglas puras de dominio (2026-11-22 · diseño docs/diseno_evaluacion_competencias.md §3).

[Patrón]: Value Object (CriterionScore) + funciones puras de validación.
[Principio]: SRP + «el LLM propone, el dominio valida» — una nota sin evidencia real en el texto del alumno se descarta (no se inventa).
[Paradigma]: Funcional (sin I/O ni modelo → se prueba con pytest sin Ollama).
"""

from dataclasses import dataclass
from typing import Any

from src.shared.domain.text_norm import norm

MAX_POINTS = 5  # Escala 0–5 por criterio (descriptores MCER en la BD de NestJS)


@dataclass(frozen=True)
class CriterionScore:
    key: str  # p. ej. «task», «coherence», «range», «accuracy» (las claves llegan con los descriptores)
    score: int | None  # None = el modelo no dio una nota válida con evidencia → la pone el docente
    evidence: str  # Cita literal del texto del alumno que justifica la nota
    comment_es: str  # Explicación breve para el alumno (español)


def word_count(text: str) -> int:
    """Palabras del texto (separadas por espacios). [Paradigma]: función pura."""
    return len(text.split())


def parse_rubric(raw: dict[str, Any] | None, keys: list[str], text: str) -> list[CriterionScore]:
    """JSON del LLM → una nota por criterio pedido, en el orden de `keys`.

    Reglas: nota entera 0–5 · la evidencia debe aparecer en el texto del alumno (sin mayúsculas ni tildes) · si falla, score=None.
    """
    by_key = {str(c.get("key")): c for c in (raw or {}).get("criteria", []) if isinstance(c, dict)}
    plain = norm(text)
    out: list[CriterionScore] = []
    for key in keys:
        c = by_key.get(key, {})
        score = c.get("score")
        evidence = str(c.get("evidence") or "").strip()
        valid = isinstance(score, int) and not isinstance(score, bool) and 0 <= score <= MAX_POINTS and bool(evidence) and norm(evidence) in plain
        out.append(CriterionScore(key=key, score=score if valid else None, evidence=evidence if valid else "", comment_es=str(c.get("comment_es") or "").strip()[:400]))
    return out


def cap_task(scores: list[CriterionScore], words: int, min_words: int, task_key: str = "task") -> list[CriterionScore]:
    """Texto por debajo del mínimo de palabras → «cumplimiento de la tarea» como máximo 2 (regla determinista, no del LLM)."""
    if words >= min_words:
        return scores
    return [
        CriterionScore(s.key, min(s.score, 2), s.evidence, s.comment_es) if s.key == task_key and s.score is not None else s
        for s in scores
    ]


def percent(scores: list[CriterionScore]) -> float | None:
    """% de la rúbrica (suma ÷ máximo) solo si TODOS los criterios tienen nota; si falta alguna, None (decide el docente)."""
    if not scores or any(s.score is None for s in scores):
        return None
    return round(100 * sum(s.score or 0 for s in scores) / (MAX_POINTS * len(scores)), 1)
