"""Paso 3: registro de reglas deterministas por idioma con validada_por.

- Una regla sin validada_por (para ESE idioma) no se activa; las propuestas de ejemplo están inactivas en los 7 idiomas.
- Una regla de un idioma no se aplica a otro (inglés a/an, «niece/name», filtro del LLM; signos ¿¡ del español).
- Casos fijos del inglés: «niece/name», «Columbia», «a/an», verbo «to be».
"""

import pytest

from src.modules.own_llm.domain.rules import (
    RuleContext,
    accepts_llm_finding,
    apply_findings,
    finalize,
    opening_marks,
    rule_findings,
)
from src.modules.own_llm.domain.rules.registry import (
    PRIOR,
    RULES,
    RuleDef,
    RuleKind,
    _check_unique,
    active_rules,
)
from src.modules.own_llm.domain.writing_finding import WritingErrorType as T
from src.modules.own_llm.domain.writing_finding import WritingFinding as F
from src.shared.domain.languages import LANGUAGE_CODES

OTHERS = [c for c in LANGUAGE_CODES if c != "en"]
PROPOSALS = [
    "fr.elision",
    "de.sustantivos_mayuscula",
    "pt.acentos",
    "zh.puntuacion_ancho_completo",
    "ru.alfabeto_cirilico",
]


def _fix(text: str, language: str, question: str = "", spoken: bool = False) -> str:
    ctx = RuleContext(language, question=question, spoken=spoken)
    return apply_findings(text, finalize(text, rule_findings(text, ctx), ctx))


def _noop(text: str, ctx: RuleContext) -> list[F]:
    return [
        F(
            type=T.STYLE,
            original=text[:1],
            correction="X",
            start=0,
            end=1,
            explanation_es="prueba",
        )
    ]


# ───────── validada_por ─────────


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_ninguna_regla_activa_sin_validada_por(code: str) -> None:
    for kind in RuleKind:
        for r in active_rules(code, kind):
            assert r.fn is not None and r.validated_by.get(code, "").strip(), (
                r.id,
                code,
            )


def test_regla_implementada_sin_validada_por_no_se_activa() -> None:
    for validated in ({}, {"fr": ""}, {"fr": "   "}):
        r = RuleDef(
            "x", RuleKind.FINDINGS, frozenset({"fr"}), "prueba", _noop, validated
        )
        assert not any(r.active_for(c) for c in LANGUAGE_CODES)
        assert active_rules("fr", RuleKind.FINDINGS, (r,)) == ()


def test_validada_en_un_idioma_solo_se_activa_en_ese() -> None:
    r = RuleDef(
        "x",
        RuleKind.FINDINGS,
        frozenset({"fr", "de"}),
        "prueba",
        _noop,
        {"fr": "docente de francés"},
    )
    assert [c for c in LANGUAGE_CODES if r.active_for(c)] == ["fr"]


@pytest.mark.parametrize("rule_id", PROPOSALS)
def test_propuestas_de_ejemplo_inactivas_en_los_7_idiomas(rule_id: str) -> None:
    [r] = [r for r in RULES if r.id == rule_id]
    assert r.fn is None and not r.validated_by
    assert not any(r.active_for(c) for c in LANGUAGE_CODES)


def test_reglas_activas_por_idioma() -> None:
    """Exactamente las reglas activas antes del enrutador, todas con validada_por «previa al enrutador»."""
    active = {
        c: [r.id for k in RuleKind for r in active_rules(c, k)] for c in LANGUAGE_CODES
    }
    common = [
        "comun.paises_gentilicios",
        "comun.mayuscula_inicial",
        "comun.signo_final",
    ]
    assert active["en"] == ["en.reglas_ingles", *common, "en.filtro_inventos_llm"]
    assert active["es"] == ["es.signos_apertura", *common]
    for c in ("fr", "de", "pt", "ru"):
        assert active[c] == common
    assert active["zh"] == ["comun.signo_final"]  # Sin mayúsculas ni tabla de países
    assert {v for r in RULES for v in r.validated_by.values()} == {PRIOR}


@pytest.mark.parametrize(
    ("kwargs", "fragment"),
    [
        ({"fn": None, "validated_by": {"fr": "docente"}}, "necesita implementación"),
        ({"fn": _noop, "validated_by": {"de": "docente"}}, "no se definió"),
        ({"fn": _noop, "languages": frozenset({"it"})}, "no soportados"),
    ],
    ids=[
        "validada_sin_implementar",
        "validada_fuera_de_sus_idiomas",
        "idioma_desconocido",
    ],
)
def test_definicion_invalida(kwargs: dict, fragment: str) -> None:
    base = {
        "rule_id": "x",
        "kind": RuleKind.FINDINGS,
        "languages": frozenset({"fr"}),
        "description": "prueba",
    } | kwargs
    with pytest.raises(ValueError, match=fragment):
        RuleDef(base.pop("rule_id"), **base)


def test_ids_repetidos() -> None:
    r = RuleDef("x", RuleKind.FINDINGS, frozenset({"fr"}), "prueba")
    with pytest.raises(ValueError, match="repetidos"):
        _check_unique((r, r))


# ───────── Una regla de un idioma no se aplica a otro ─────────


@pytest.mark.parametrize("code", OTHERS)
def test_a_an_solo_en_ingles(code: str) -> None:
    findings = rule_findings("We want a apple and an banana", RuleContext(code))
    assert not [f for f in findings if f.type == T.ARTICLE]


@pytest.mark.parametrize("code", OTHERS)
def test_niece_name_solo_en_ingles(code: str) -> None:
    ctx = RuleContext(code, question="What's your name?", spoken=True)
    assert not [
        f for f in rule_findings("my niece is Laura", ctx) if f.original == "niece"
    ]


@pytest.mark.parametrize("code", [c for c in LANGUAGE_CODES if c != "es"])
def test_signos_de_apertura_solo_en_espanol(code: str) -> None:
    assert "¿" not in _fix("Cómo estás?", code)


def test_opening_marks_es_solo_espanol() -> None:
    assert opening_marks("Cómo estás?") == "¿Cómo estás?"


@pytest.mark.parametrize("code", OTHERS)
def test_filtro_del_llm_del_ingles_no_se_aplica_a_otros(code: str) -> None:
    text = "My name is Paula"
    invented = F(
        type=T.CAPITALIZATION,
        original="name",
        correction="Name",
        start=3,
        end=7,
        explanation_es="x",
    )
    assert not accepts_llm_finding(text, invented, "en")
    assert accepts_llm_finding(text, invented, code)


# ───────── Casos fijos del inglés ─────────


def test_caso_niece_name() -> None:
    assert (
        _fix("my niece is Laura", "en", "What's your name?", spoken=True)
        == "My name is Laura."
    )


def test_caso_columbia() -> None:
    assert _fix("I'm from Columbia", "en") == "I'm from Colombia."


def test_caso_a_an() -> None:
    assert _fix("I want a apple and an banana", "en") == "I want an apple and a banana."


def test_caso_verbo_to_be() -> None:
    assert (
        _fix("i m teacher", "en") == "I'm a teacher."
    )  # Contracción de «I am» + profesión tras «to be»
    concordant = F(
        type=T.GRAMMAR,
        original="is",
        correction="am",
        start=8,
        end=10,
        explanation_es="x",
    )
    assert not accepts_llm_finding(
        "My name is Paula", concordant, "en"
    )  # «name is» ya concuerda: el LLM no lo cambia
