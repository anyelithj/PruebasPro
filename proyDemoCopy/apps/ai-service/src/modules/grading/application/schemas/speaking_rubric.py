"""Schemas Pydantic v2 — POST /grading/speaking-rubric (2026-11-22 · Fase 3).

[Patrón]: DTO. [Principio]: validación en la frontera. [Datos]: descriptores y bandas de fluidez llegan de NestJS (BD), no se queman aquí.
"""

from pydantic import BaseModel, Field

from src.modules.grading.application.schemas.writing_rubric import RubricCriterionIn, RubricCriterionOut


class SpeakingMeta(BaseModel):
    task: str = Field(min_length=3, max_length=1000)
    language: str = Field(min_length=2, max_length=2)
    level: str = Field(pattern=r"^(A1|A2|B1|B2|C1|C2)$")
    criteria: list[RubricCriterionIn] = Field(min_length=1, max_length=8)  # Todos los criterios del nivel (incluidos fluency y los del docente)
    teacher_only: list[str] = Field(default_factory=list)  # Claves que solo puntúa el docente (p. ej. «pronunciation»)
    target_wpm: float = Field(gt=0, le=300)
    max_pauses_per_min: float = Field(ge=0, le=60)
    min_seconds: int = Field(ge=1, le=600, default=15)
    max_seconds: int = Field(ge=1, le=600, default=180)


class SpeakingRubricResponse(BaseModel):
    transcript: str
    duration: float
    metrics: dict[str, float | int]  # Palabras/min, pausas, racha más larga, tiempo hablando
    criteria: list[RubricCriterionOut]
    percent: float | None  # Provisional sin los criterios del docente; None si falta una nota automática
    model: str
