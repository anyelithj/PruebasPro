"""Schemas Pydantic v2 — POST /grading/writing-rubric (2026-11-22).

[Patrón]: DTO. [Principio]: ISP + validación en la frontera (longitudes acotadas).
[Datos]: los descriptores MCER llegan de NestJS (tabla rubric_descriptors) → aquí no hay texto de rúbrica quemado.
"""

from pydantic import BaseModel, Field


class RubricCriterionIn(BaseModel):
    key: str = Field(min_length=1, max_length=40)
    name_es: str = Field(min_length=1, max_length=80)
    descriptor_es: str = Field(min_length=1, max_length=600)  # Qué significa un 5 en este nivel


class WritingRubricRequest(BaseModel):
    text: str = Field(min_length=1, max_length=8000)
    task: str = Field(min_length=3, max_length=1000)  # Consigna que vio el alumno
    language: str = Field(min_length=2, max_length=2)
    level: str = Field(pattern=r"^(A1|A2|B1|B2|C1|C2)$")
    min_words: int = Field(ge=0, le=2000, default=0)
    criteria: list[RubricCriterionIn] = Field(min_length=1, max_length=8)


class RubricCriterionOut(BaseModel):
    key: str
    score: int | None  # None = sin nota válida con evidencia → la pone el docente
    evidence: str
    comment_es: str


class WritingRubricResponse(BaseModel):
    criteria: list[RubricCriterionOut]
    percent: float | None  # None si falta alguna nota
    words: int
    model: str  # «unavailable» si el LLM no respondió (la redacción queda para el docente)
