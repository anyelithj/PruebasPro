"""ModelRouter — (tarea, idioma) → modelo principal + cadena de respaldo.

Reglas (en este orden):
1. La tabla (config/model_routing.json) da el principal y los respaldos: par (tarea, idioma) > valor de la tarea > valor global.
   El valor global por defecto es el modelo base («base» = OLLAMA_MODEL).
2. El LLM propio («propio» = OLLAMA_CORRECTOR_MODEL) NO se puede escribir en la tabla: solo pasa a principal cuando el par está
   «aprobado» en config/languages.json (evaluación del punto 6). Entonces el principal de la tabla pasa a ser el primer respaldo.
3. Ningún idioma tiene ramas propias: los 7 se resuelven igual; solo cambian los datos.
El enrutador NO llama a modelos: devuelve la cadena y el mecanismo de respaldo existente (bucles de los correctores) la recorre.
[Patrón]: Strategy por datos (tabla) + Value Object (Route) | [Principio]: OCP + SRP + determinístico | [Paradigma]: Funcional (sin E/S).
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from types import MappingProxyType

from src.shared.domain.languages import LANGUAGE_CODES, LanguageCatalog, Task

BASE_ALIAS = "base"  # Se resuelve a OLLAMA_MODEL
OWN_ALIAS = "propio"  # Se resuelve a OLLAMA_CORRECTOR_MODEL (no admitido en la tabla)


@dataclass(frozen=True, slots=True)
class RouteSpec:
    """Una fila de la tabla: principal + respaldos (nombres de Ollama o el alias «base»)."""

    primary: str
    fallbacks: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class RoutingTable:
    """Tabla (tarea, idioma) → RouteSpec con valores por defecto por tarea y global."""

    default: RouteSpec = RouteSpec(BASE_ALIAS)
    by_task: Mapping[Task, RouteSpec] = field(default_factory=dict)
    by_pair: Mapping[tuple[Task, str], RouteSpec] = field(default_factory=dict)

    def __post_init__(self) -> None:
        for task, lang in self.by_pair:
            if lang not in LANGUAGE_CODES:
                raise ValueError(
                    f"Idioma no soportado en la tabla: {task.value}/{lang}"
                )
        for where, spec in self._specs():
            if OWN_ALIAS in (spec.primary, *spec.fallbacks):
                raise ValueError(
                    f"{where}: el LLM propio no se configura en la tabla; pasa a principal solo al quedar «aprobado» en languages.json"
                )
            if not spec.primary.strip() or any(not f.strip() for f in spec.fallbacks):
                raise ValueError(f"{where}: nombre de modelo vacío")

    def _specs(self) -> list[tuple[str, RouteSpec]]:
        return [("por_defecto", self.default), *((t.value, s) for t, s in self.by_task.items()),
                *((f"{t.value}/{lang}", s) for (t, lang), s in self.by_pair.items())]  # fmt: skip

    def spec(self, task: Task, language: str) -> RouteSpec:
        return (
            self.by_pair.get((task, language)) or self.by_task.get(task) or self.default
        )


@dataclass(frozen=True, slots=True)
class Route:
    """Resultado del enrutador: lo que se intenta, en orden, y por qué el principal es ese."""

    task: Task
    language: (
        str | None
    )  # None = petición sin idioma de la plataforma (valor de la tarea / global)
    primary: str
    fallbacks: tuple[str, ...]
    own_llm: bool  # True = el principal es el LLM propio (par aprobado)
    # [Paso 4b]: escalera por falta de RAM (OLLAMA_FALLBACK_MODELS); run_chain la usa solo tras un fallo «sin_ram» y solo en los
    # flujos que ya la tenían (tutor, traducción, feedback) — los correctores pasan del base a las reglas, como antes
    ram_fallbacks: tuple[str, ...] = ()

    @property
    def chain(self) -> tuple[str, ...]:
        return (self.primary, *self.fallbacks)


def _dedupe(models: Sequence[str], exclude: str) -> tuple[str, ...]:
    return tuple(
        m for m in dict.fromkeys(models) if m and m != exclude
    )  # `dict.fromkeys`: sin duplicados, conserva el orden


class ModelRouter:
    """Servicio único de enrutamiento (FastAPI). NestJS lo consultará más adelante vía GET /model-router/resolve."""

    def __init__(
        self,
        table: RoutingTable,
        languages: LanguageCatalog,
        base_model: str,
        own_model: str | None,
        ram_fallbacks: Sequence[str] = (),
    ) -> None:
        if not base_model.strip():
            raise ValueError("El modelo base (OLLAMA_MODEL) no puede estar vacío")
        self._table = table
        self._languages = languages
        self._aliases: Mapping[str, str] = MappingProxyType({BASE_ALIAS: base_model})
        self._own = (own_model or "").strip() or None
        self._ram = tuple(m for m in dict.fromkeys(ram_fallbacks) if m.strip())
        if self._own and any(
            self._own in (s.primary, *s.fallbacks) for _, s in table._specs()
        ):
            raise ValueError(
                f"El LLM propio ({self._own}) no se configura en la tabla; pasa a principal solo al quedar «aprobado»"
            )

    @classmethod
    def single(cls, model: str) -> "ModelRouter":
        """Todas las tareas e idiomas → un único modelo sin respaldos (run_eval evalúa los modelos de uno en uno)."""
        return cls(
            RoutingTable(RouteSpec(model)), LanguageCatalog.untrained(), model, None
        )

    def _name(self, model: str) -> str:
        return self._aliases.get(model, model)

    def resolve(self, task: Task, language: str | None) -> Route:
        """(tarea, idioma) → Route. Lanza ValueError si el idioma no es uno de los 7.

        `language=None` (p. ej. tutor sin idioma elegido): valor de la tarea o global, sin LLM propio (la aprobación es por par).
        """
        approved = language is not None and self._languages.own_llm_approved(
            task, language
        )  # También valida el idioma
        spec = (
            self._table.spec(task, language)
            if language is not None
            else (self._table.by_task.get(task) or self._table.default)
        )
        primary = self._name(spec.primary)
        fallbacks = [self._name(m) for m in spec.fallbacks]
        if approved and self._own:
            primary, fallbacks = (
                self._own,
                [primary, *fallbacks],
            )  # El principal de la tabla queda como primer respaldo
        return Route(
            task,
            language,
            primary,
            _dedupe(fallbacks, primary),
            own_llm=approved and self._own is not None,
            ram_fallbacks=self._ram,
        )
