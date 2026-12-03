"""Carga y valida config/languages.json → LanguageCatalog (estado del LLM propio y evaluación por idioma).
Las reglas deterministas NO están aquí: su fuente única es src/modules/own_llm/domain/rules/registry.py (con validada_por por idioma).

Ruta: variable LANGUAGES_CONFIG_PATH (Settings.languages_config_path). Un archivo inválido detiene el servicio al primer uso
(mejor que enrutar con una configuración a medias). Cambiar un estado = editar el JSON y reiniciar; sin tocar código.
[Patrón]: Configuration as Data + Lazy Singleton | [Principio]: Fail Fast + SSOT | [Paradigma]: Declarativo (esquema Pydantic v2).
"""

import json
from functools import lru_cache
from pathlib import Path
from types import MappingProxyType

from pydantic import BaseModel, ConfigDict, Field, model_validator

from src.shared.config.settings import get_settings
from src.shared.domain.languages import (
    LanguageCatalog,
    LanguageProfile,
    OwnLlmStatus,
    Task,
)


class _LanguageEntry(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    llm_propio: dict[Task, OwnLlmStatus] = Field(
        default_factory=dict
    )  # Tarea ausente = «sin_entrenar»
    evaluacion: dict[Task, str] = Field(default_factory=dict)

    @model_validator(mode="after")
    def _approved_needs_eval_set(self) -> "_LanguageEntry":
        """«aprobado» sin conjunto de evaluación para esa tarea no se acepta: la aprobación tiene que poder reproducirse."""
        missing = [
            t.value
            for t, s in self.llm_propio.items()
            if s is OwnLlmStatus.APROBADO and t not in self.evaluacion
        ]
        if missing:
            raise ValueError(f"Tareas «aprobado» sin conjunto de evaluación: {missing}")
        return self


class _LanguagesFile(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    version: int
    nota: str = (
        ""  # JSON no admite comentarios: explicación para quien edite el archivo
    )
    idiomas: dict[str, _LanguageEntry]


def parse_languages(data: object) -> LanguageCatalog:
    """dict del JSON → LanguageCatalog. Lanza ValueError (Pydantic) si el formato, una tarea, un estado o la lista de idiomas no cuadran."""
    raw = _LanguagesFile.model_validate(data)
    return LanguageCatalog(MappingProxyType({
        code: LanguageProfile(code, MappingProxyType(dict(e.llm_propio)), MappingProxyType(dict(e.evaluacion)))
        for code, e in raw.idiomas.items()
    }))  # fmt: skip


def load_languages(path: str | Path) -> LanguageCatalog:
    return parse_languages(json.loads(Path(path).read_text(encoding="utf-8")))


@lru_cache(maxsize=1)
def get_language_catalog() -> LanguageCatalog:
    return load_languages(get_settings().languages_config_path)
