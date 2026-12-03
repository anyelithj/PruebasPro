"""Rúbrica de una respuesta oral — reglas puras (2026-11-22 · Fase 3 del diseño docs/diseno_evaluacion_competencias.md §3.1).

[Patrón]: Funciones puras de dominio. [Principio]: determinista primero — la FLUIDEZ sale de las métricas medidas (no del LLM);
el LLM solo propone coherencia y alcance sobre la transcripción; la pronunciación la puntúa siempre el docente.
[Paradigma]: Funcional (sin I/O ni modelo).
"""

from src.modules.grading.domain.writing_rubric import MAX_POINTS, CriterionScore
from src.modules.speech.domain.fluency_metrics import FluencyMetrics


def fluency_score(m: FluencyMetrics, target_wpm: float, max_pauses_per_min: float) -> CriterionScore:
    """0–5 por velocidad respecto al objetivo del nivel, −1 si las pausas superan el máximo por minuto. Evidencia = las cifras medidas."""
    minutes = max(m.speaking_time_s / 60, 1 / 60)  # Evita dividir entre 0 en grabaciones muy cortas
    pauses_per_min = m.pauses / minutes
    score = round(MAX_POINTS * min(m.words_per_minute / target_wpm, 1.0)) if target_wpm > 0 else 0
    if pauses_per_min > max_pauses_per_min:
        score -= 1  # Habla entrecortada para el nivel
    score = min(max(score, 0), MAX_POINTS)
    evidence = f"{round(m.words_per_minute)} palabras/min · {m.pauses} pausas en {round(m.speaking_time_s)} s"
    return CriterionScore("fluency", score, evidence, f"Objetivo del nivel: unas {round(target_wpm)} palabras/min con pocas pausas.")


def partial_percent(scores: list[CriterionScore], teacher_only: set[str]) -> float | None:
    """% provisional SIN los criterios que solo puntúa el docente (p. ej. pronunciación); None si falta una nota automática."""
    auto = [s for s in scores if s.key not in teacher_only]
    if not auto or any(s.score is None for s in auto):
        return None
    return round(100 * sum(s.score or 0 for s in auto) / (MAX_POINTS * len(auto)), 1)
