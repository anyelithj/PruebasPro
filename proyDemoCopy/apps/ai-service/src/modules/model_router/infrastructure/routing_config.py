"""Carga config/model_routing.json → RoutingTable y compone el ModelRouter del servicio.

Ruta: variable ROUTING_CONFIG_PATH (Settings.routing_config_path). Archivo inválido → el servicio se detiene al primer uso.
Cambiar el principal o los respaldos de un par = editar el JSON y reiniciar; sin tocar código.
[Patrón]: Configuration as Data + Composition Root (Lazy Singleton) | [Principio]: Fail Fast + DIP | [Paradigma]: Declarativo.
"""

import json
from functools import lru_cache
from pathlib import Path
from types import MappingProxyType

from pydantic import BaseModel, ConfigDict, Field

from src.modules.model_router.domain.router import ModelRouter, RouteSpec, RoutingTable
from src.shared.config.languages_config import get_language_catalog
from src.shared.config.settings import get_settings
from src.shared.domain.languages import Task


class _Spec(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    principal: str = Field(..., min_length=1)
    respaldos: list[str] = Field(default_factory=list)

    def to_domain(self) -> RouteSpec:
        return RouteSpec(
            self.principal.strip(), tuple(m.strip() for m in self.respaldos)
        )


class _TaskEntry(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    por_defecto: _Spec | None = None
    idiomas: dict[str, _Spec] = Field(default_factory=dict)


class _RoutingFile(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    version: int
    nota: str = ""
    por_defecto: _Spec
    tareas: dict[Task, _TaskEntry] = Field(default_factory=dict)


def parse_routing(data: object) -> RoutingTable:
    """dict del JSON → RoutingTable. Lanza ValueError si el formato, una tarea, un idioma o un modelo no son válidos."""
    raw = _RoutingFile.model_validate(data)
    by_task = {
        t: e.por_defecto.to_domain() for t, e in raw.tareas.items() if e.por_defecto
    }
    by_pair = {
        (t, lang): s.to_domain()
        for t, e in raw.tareas.items()
        for lang, s in e.idiomas.items()
    }
    return RoutingTable(
        raw.por_defecto.to_domain(),
        MappingProxyType(by_task),
        MappingProxyType(by_pair),
    )


def load_routing(path: str | Path) -> RoutingTable:
    return parse_routing(json.loads(Path(path).read_text(encoding="utf-8")))


@lru_cache(maxsize=1)
def get_model_router() -> ModelRouter:
    s = get_settings()
    return ModelRouter(
        load_routing(s.routing_config_path),
        get_language_catalog(),
        s.ollama_model,
        s.ollama_corrector_model,
        s.ollama_fallback_list,  # [Paso 4b]: escalera por RAM (OLLAMA_FALLBACK_MODELS)
    )
