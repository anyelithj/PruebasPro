"""«Columbia» se corrige como país en cada idioma (con el nombre local) y nunca dentro de un nombre propio.

Regla `comun.paises_gentilicios` (activa, «previa al enrutador»): es/fr/de/pt usan su propio nombre del país, no la regla del inglés.
"""

import pytest

from src.modules.own_llm.domain.rules import (
    RuleContext,
    apply_findings,
    finalize,
    rule_findings,
)


def _fix(text: str, language: str) -> str:
    ctx = RuleContext(language)
    return apply_findings(text, finalize(text, rule_findings(text, ctx), ctx))


PROPER_NAMES = [
    ("en", "I study at Columbia University"),
    ("en", "I study at columbia university"),
    ("en", "She lives in British Columbia"),
    ("en", "I visited the District of Columbia"),
    ("en", "I like Columbia Pictures movies"),
    ("en", "We saw the Columbia River"),
    ("en", "We saw the columbia river"),
    ("es", "Estudio en la Universidad de Columbia"),
    ("es", "Vivo en la Columbia Británica"),
    ("es", "Visité el Distrito de Columbia"),
    ("es", "Navegamos por el río Columbia"),
    ("fr", "J'étudie à l'université Columbia"),
    ("fr", "Nous avons vu le fleuve Columbia"),
    ("fr", "Il habite dans le district de Columbia"),
    ("fr", "Elle vit en Columbia-Britannique"),
    ("de", "Ich studiere an der Columbia University"),
    ("de", "Ich studiere an der Columbia-Universität"),
    ("de", "Wir haben den Columbia River gesehen"),
    ("pt", "Estudo na Universidade Columbia"),
    ("pt", "Vimos o rio Columbia"),
    ("pt", "Moro na Columbia Britânica"),
]


@pytest.mark.parametrize(("language", "text"), PROPER_NAMES)
def test_columbia_en_un_nombre_propio_no_se_toca(language: str, text: str) -> None:
    assert not [
        f
        for f in rule_findings(text, RuleContext(language))
        if f.original.lower() == "columbia"
    ]


BARE = [
    ("en", "I'm from Columbia", "I'm from Colombia."),
    (
        "en",
        "I am from columbia and I like coffee",
        "I am from Colombia and I like coffee.",
    ),
    (
        "en",
        "The capital of Columbia is Bogota",
        "The capital of Colombia is Bogota.",
    ),  # «of» solo ya no protege
    (
        "en",
        "I'm from Columbia. Bogota is big",
        "I'm from Colombia. Bogota is big.",
    ),  # Mayúscula tras punto: otra oración
    ("es", "Soy de Columbia", "Soy de Colombia."),
    ("es", "Vivo en Columbia y me gusta", "Vivo en Colombia y me gusta."),
    ("fr", "Je viens de Columbia", "Je viens de Colombie."),
    ("de", "Ich komme aus Columbia", "Ich komme aus Kolumbien."),
    ("pt", "Eu sou da Columbia", "Eu sou da Colômbia."),
]


@pytest.mark.parametrize(("language", "text", "expected"), BARE)
def test_columbia_como_pais_se_corrige_con_el_nombre_local(
    language: str, text: str, expected: str
) -> None:
    assert _fix(text, language) == expected


@pytest.mark.parametrize("language", ["ru", "zh"])
def test_sin_regla_de_columbia_en_ruso_y_chino(language: str) -> None:
    assert not [
        f
        for f in rule_findings("Columbia", RuleContext(language))
        if f.original == "Columbia"
    ]
