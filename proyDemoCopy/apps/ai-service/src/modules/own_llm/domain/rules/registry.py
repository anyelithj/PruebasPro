"""Registro de reglas deterministas por idioma (Paso 3 del enrutador).

Cada regla declara para qué idiomas se definió y quién la validó EN CADA idioma (`validated_by`). Una regla solo se aplica a un
idioma si: (1) se definió para él, (2) tiene implementación (función pura con pruebas) y (3) tiene `validada_por` para ese idioma.
Sin validación no se activa — tampoco las propuestas de ejemplo, que aún no tienen implementación: un docente (nativo en chino y ruso,
RNF-38) valida primero la regla; después se implementa con sus pruebas y se registra quién la validó.
El orden del registro es la prioridad: si dos hallazgos se solapan, gana la regla que aparece antes.
[Patrón]: Registry + Specification (activa = definida ∧ implementada ∧ validada) | [Principio]: OCP + Fail Fast | [Paradigma]: Declarativo.
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from enum import StrEnum
from types import MappingProxyType
from typing import Any

from src.modules.own_llm.domain.rules.common import capital_start, final_mark
from src.modules.own_llm.domain.rules.english import english_findings, plausible
from src.modules.own_llm.domain.rules.places import COUNTRIES, place_findings
from src.modules.own_llm.domain.rules.spanish import spanish_findings
from src.shared.domain.languages import LANGUAGE_CODES

PRIOR = "previa al enrutador"  # Reglas activas antes de este trabajo (aceptadas tal cual por el responsable del producto)


class RuleKind(StrEnum):
    FINDINGS = "hallazgos"  # (texto, contexto) -> hallazgos
    CLOSING = "cierre"  # (texto, hallazgos, contexto) -> hallazgos (p. ej. signo final)
    LLM_FILTER = "filtro_llm"  # (texto, hallazgo del LLM) -> ¿se acepta?


@dataclass(frozen=True, slots=True)
class RuleDef:
    id: str
    kind: RuleKind
    languages: frozenset[str]  # Idiomas para los que se definió la regla
    description: str
    fn: Callable[..., Any] | None = None  # None = propuesta sin implementar
    validated_by: Mapping[str, str] = field(
        default_factory=dict
    )  # idioma → quién la validó

    def __post_init__(self) -> None:
        if not self.languages or not self.languages <= set(LANGUAGE_CODES):
            raise ValueError(
                f"{self.id}: idiomas no soportados {sorted(self.languages - set(LANGUAGE_CODES))}"
            )
        if extra := set(self.validated_by) - self.languages:
            raise ValueError(
                f"{self.id}: validada para idiomas en los que no se definió: {sorted(extra)}"
            )
        if self.fn is None and any(v.strip() for v in self.validated_by.values()):
            raise ValueError(
                f"{self.id}: una regla validada necesita implementación (función pura con pruebas)"
            )

    @property
    def impl(self) -> Callable[..., Any]:
        """Implementación de una regla activa (solo se llama tras `active_for`)."""
        if self.fn is None:
            raise ValueError(f"{self.id}: propuesta sin implementar")
        return self.fn

    def active_for(self, language: str) -> bool:
        return (
            self.fn is not None
            and language in self.languages
            and bool(self.validated_by.get(language, "").strip())
        )


def _all(languages: frozenset[str]) -> Mapping[str, str]:
    return MappingProxyType(dict.fromkeys(languages, PRIOR))


_ALL = frozenset(LANGUAGE_CODES)
_CASED = _ALL - {"zh"}  # El chino no distingue mayúsculas
_PLACES = frozenset(COUNTRIES)  # Idiomas con tabla de países (todos menos chino)

RULES: tuple[RuleDef, ...] = (
    # ───── Activas antes del enrutador (validada_por = PRIOR) — orden = prioridad ─────
    RuleDef("en.reglas_ingles", RuleKind.FINDINGS, frozenset({"en"}),
            "Inglés: a/an por sonido, pronombre I, contracciones, profesión con artículo, «on from», oraciones pegadas, «niece/name» por voz.",
            english_findings, _all(frozenset({"en"}))),
    RuleDef("es.signos_apertura", RuleKind.FINDINGS, frozenset({"es"}),
            "Español: signos de apertura ¿ y ¡.", spanish_findings, _all(frozenset({"es"}))),
    RuleDef("comun.paises_gentilicios", RuleKind.FINDINGS, _PLACES,
            "Nombre del país en el idioma («Columbia» → Colombia/Colombie/Kolumbien/Colômbia, salvo en ruso) y mayúscula del gentilicio según el idioma.",
            place_findings, _all(_PLACES)),
    RuleDef("comun.mayuscula_inicial", RuleKind.FINDINGS, _CASED,
            "La oración empieza con mayúscula.", capital_start, _all(_CASED)),
    RuleDef("comun.signo_final", RuleKind.CLOSING, _ALL,
            "La oración termina con signo final (. o ?; 。 o ？ en chino).", final_mark, _all(_ALL)),
    RuleDef("en.filtro_inventos_llm", RuleKind.LLM_FILTER, frozenset({"en"}),
            "Inglés: descarta hallazgos del LLM que empeoran la frase (quitar el sujeto, «name → Name», «is → Am» que ya concuerda…).",
            plausible, _all(frozenset({"en"}))),
    # ───── Propuestas de ejemplo: INACTIVAS (sin validar ni implementar) ─────
    RuleDef("fr.elision", RuleKind.FINDINGS, frozenset({"fr"}), "Francés: elisión ante vocal (je ai → j'ai)."),
    RuleDef("de.sustantivos_mayuscula", RuleKind.FINDINGS, frozenset({"de"}), "Alemán: sustantivos con mayúscula inicial."),
    RuleDef("pt.acentos", RuleKind.FINDINGS, frozenset({"pt"}), "Portugués: acentos gráficos."),
    RuleDef("zh.puntuacion_ancho_completo", RuleKind.FINDINGS, frozenset({"zh"}),
            "Chino: puntuación de ancho completo (，。？！) y sin espacios entre caracteres."),
    RuleDef("ru.alfabeto_cirilico", RuleKind.FINDINGS, frozenset({"ru"}), "Ruso: palabras en alfabeto cirílico (sin letras latinas mezcladas)."),
)  # fmt: skip


def _check_unique(rules: tuple[RuleDef, ...]) -> None:
    ids = [r.id for r in rules]
    if dup := {i for i in ids if ids.count(i) > 1}:
        raise ValueError(f"Ids de regla repetidos: {sorted(dup)}")


_check_unique(RULES)


def active_rules(
    language: str, kind: RuleKind, rules: tuple[RuleDef, ...] = RULES
) -> tuple[RuleDef, ...]:
    """Reglas activas de `kind` para `language`, en orden de prioridad. Función pura."""
    return tuple(r for r in rules if r.kind is kind and r.active_for(language))


def rule(rule_id: str) -> RuleDef:
    return next(r for r in RULES if r.id == rule_id)
