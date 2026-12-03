# [Test translated_quotes · 2026-11-25]: «El verbo 'ocurrir' debe ser 'ocurrir'» (palabras del alumno traducidas) → se reemplaza por la explicación de reglas
from src.modules.own_llm.infrastructure.models.writing_corrector_model import ensure_spanish, translated_quotes
from src.shared.domain.error_finding import ErrorFinding

TEXT = "when university postgraduates make research in forums"


def _f(expl: str) -> ErrorFinding:
    return ErrorFinding(type="grammar", original="make", correction="conduct", explanation_es=expl, start=TEXT.index("make"), end=TEXT.index("make") + 4)


def test_detecta_cita_traducida_y_repetida() -> None:
    bad = _f("El verbo 'ocurrir' debe ser 'ocurrir' (ocurrir) en el tiempo correcto.")
    assert translated_quotes(bad, "en")
    fixed = ensure_spanish([bad], TEXT, "en")[0]
    assert "ocurrir" not in fixed.explanation_es


def test_respeta_citas_reales_y_textos_en_espanol() -> None:
    assert not translated_quotes(_f("Con research se usa 'conduct', no 'make'."), "en")
    assert not translated_quotes(_f("El verbo 'ocurrir' debe ser 'ocurrir'."), "es")
