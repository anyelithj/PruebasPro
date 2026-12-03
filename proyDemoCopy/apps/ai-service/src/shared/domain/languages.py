"""Idiomas de la plataforma, tareas de IA y estado del LLM propio por (tarea, idioma).

[Fuente de la lista]: `LANGUAGES` de packages/shared-schemas/index.ts (la usan Next.js, Angular y NestJS). El ai-service se construye con
contexto apps/ai-service y no puede importar el paquete TS → este módulo es su ÚNICO espejo en Python; la prueba
tests/unit/test_languages_config.py falla si las dos listas difieren. Ningún flujo escribe su propia lista de idiomas.
[Estado del LLM propio]: lo decide la configuración (config/languages.json), nunca una rama del código del tipo «solo inglés».
[Patrón]: Value Object + Lookup Table | [Principio]: SSOT + OCP (un idioma = una entrada) | [Paradigma]: Declarativo + funcional.
"""

from collections.abc import Mapping
from dataclasses import dataclass, field
from enum import (
    StrEnum,
)  # stdlib (3.11+): enum cuyos miembros son str → se serializan tal cual en JSON
from types import MappingProxyType

# Orden y códigos idénticos a packages/shared-schemas/index.ts (ISO 639-1)
LANGUAGE_CODES: tuple[str, ...] = ("en", "fr", "de", "es", "pt", "zh", "ru")

# Nombre en español: lo usan los prompts en español (tutor, traducción) | `MappingProxyType`: solo lectura
NAME_ES: Mapping[str, str] = MappingProxyType(
    {
        "en": "inglés",
        "fr": "francés",
        "de": "alemán",
        "es": "español",
        "pt": "portugués",
        "zh": "chino mandarín",
        "ru": "ruso",
    }
)
# Nombre en inglés: lo usan los prompts del corrector escritos en inglés (servicio, dataset y evaluación)
NAME_EN: Mapping[str, str] = MappingProxyType(
    {
        "en": "English",
        "fr": "French",
        "de": "German",
        "es": "Spanish",
        "pt": "Portuguese",
        "zh": "Mandarin Chinese",
        "ru": "Russian",
    }
)


class Task(StrEnum):
    """Tareas de IA que se enrutan por (tarea, idioma)."""

    CORRECCION_REDACCION = "correccion_redaccion"
    CORRECCION_DIALOGO = "correccion_dialogo"
    TUTOR = "tutor"
    TRADUCCION = "traduccion"
    GENERACION_CONTENIDO = "generacion_contenido"
    PREGUNTAS_EXAMEN = "preguntas_examen"
    FEEDBACK = "feedback"


class OwnLlmStatus(StrEnum):
    """Estado del LLM propio en un par (tarea, idioma). Solo «aprobado» lo pone como principal."""

    SIN_ENTRENAR = "sin_entrenar"
    EN_EVALUACION = "en_evaluacion"
    APROBADO = "aprobado"


@dataclass(frozen=True, slots=True)
class LanguageProfile:
    """Configuración de un idioma. Las tareas que no aparecen en `own_llm` están «sin_entrenar»."""

    code: str
    own_llm: Mapping[Task, OwnLlmStatus] = field(default_factory=dict)
    eval_sets: Mapping[Task, str] = field(
        default_factory=dict
    )  # Conjunto de evaluación por tarea (ruta relativa al servicio)

    @property
    def name_es(self) -> str:
        return NAME_ES[self.code]

    @property
    def name_en(self) -> str:
        return NAME_EN[self.code]

    def own_llm_status(self, task: Task) -> OwnLlmStatus:
        return self.own_llm.get(task, OwnLlmStatus.SIN_ENTRENAR)

    def own_llm_approved(self, task: Task) -> bool:
        return self.own_llm_status(task) is OwnLlmStatus.APROBADO


@dataclass(frozen=True, slots=True)
class LanguageCatalog:
    """Los 7 idiomas con su configuración. Construirlo con otro conjunto de idiomas es un error (Fail Fast)."""

    profiles: Mapping[str, LanguageProfile]

    def __post_init__(self) -> None:
        if set(self.profiles) != set(LANGUAGE_CODES):
            missing, extra = (
                set(LANGUAGE_CODES) - set(self.profiles),
                set(self.profiles) - set(LANGUAGE_CODES),
            )
            raise ValueError(
                f"La configuración de idiomas debe tener exactamente {LANGUAGE_CODES}; faltan {sorted(missing)}, sobran {sorted(extra)}"
            )

    def get(self, code: str) -> LanguageProfile:
        try:
            return self.profiles[code]
        except KeyError:
            raise ValueError(f"Idioma no soportado: {code!r}") from None

    def own_llm_approved(self, task: Task, code: str) -> bool:
        return self.get(code).own_llm_approved(task)

    @classmethod
    def untrained(cls) -> "LanguageCatalog":
        """Los 7 idiomas sin LLM propio aprobado (evaluaciones que fijan un único modelo, pruebas)."""
        return cls(MappingProxyType({c: LanguageProfile(c) for c in LANGUAGE_CODES}))
