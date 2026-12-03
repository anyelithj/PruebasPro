"""Paso 1 del enrutador: configuración central de los 7 idiomas y estado del LLM propio por (tarea, idioma).

Comprueba que la lista de idiomas sale de la plataforma, que el archivo versionado es válido y que ningún idioma queda
excluido del LLM propio por una regla heredada: solo decide el estado «aprobado» de la configuración.
"""

import copy
import json
import re
from pathlib import Path
from typing import get_args

import pytest
from pydantic import ValidationError

from src.modules.own_llm.application.schemas.corrector_io import (
    CorrectorInput,
    CorrectorTask,
)
from src.modules.own_llm.application.schemas.writing_request import SUPPORTED_LANGUAGES
from src.modules.own_llm.application.use_cases.correct_sentence import corrector_task
from src.shared.config.languages_config import load_languages, parse_languages
from src.shared.config.settings import get_settings
from src.shared.domain import language_detect
from src.shared.domain.languages import (
    LANGUAGE_CODES,
    NAME_EN,
    NAME_ES,
    OwnLlmStatus,
    Task,
)
from tests.unit.languages_fakes import catalog

SERVICE = Path(__file__).resolve().parents[2]  # apps/ai-service
SHARED_SCHEMAS = SERVICE.parents[1] / "packages" / "shared-schemas" / "index.ts"
CONFIG = SERVICE / "config" / "languages.json"


def _config() -> dict:
    return json.loads(CONFIG.read_text(encoding="utf-8"))


# ───────── La lista de idiomas sale de la plataforma ─────────


@pytest.mark.skipif(
    not SHARED_SCHEMAS.is_file(),
    reason="Fuera del monorepo (imagen Docker): no hay packages/",
)
def test_lista_igual_a_shared_schemas() -> None:
    m = re.search(
        r"export const LANGUAGES = \[([^\]]*)\]",
        SHARED_SCHEMAS.read_text(encoding="utf-8"),
    )
    assert m is not None
    assert tuple(re.findall(r'"(\w+)"', m.group(1))) == LANGUAGE_CODES


def test_los_flujos_usan_la_misma_lista() -> None:
    assert set(SUPPORTED_LANGUAGES) == set(
        LANGUAGE_CODES
    )  # Contrato HTTP (Literal de Pydantic)
    assert language_detect.SUPPORTED == LANGUAGE_CODES
    assert set(NAME_ES) == set(NAME_EN) == set(LANGUAGE_CODES)


def test_ninguna_lista_solo_ingles_en_el_codigo() -> None:
    """La rama heredada «solo inglés» no vuelve: ninguna constante de idiomas del modelo propio en src/ ni training/."""
    offenders = [
        str(p.relative_to(SERVICE))
        for root in ("src", "training")
        for p in (SERVICE / root).rglob("*.py")
        if re.search(
            r"OWN_MODEL_LANGUAGES|own_languages", p.read_text(encoding="utf-8")
        )
    ]
    assert offenders == []


# ───────── Archivo versionado config/languages.json ─────────


def test_el_archivo_versionado_es_valido_y_tiene_los_7_idiomas() -> None:
    cat = load_languages(CONFIG)
    assert set(cat.profiles) == set(LANGUAGE_CODES)


def test_la_ruta_sale_de_la_variable_de_entorno(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    data = _config()
    data["idiomas"]["ru"] = {"llm_propio": {"tutor": "en_evaluacion"}}
    path = tmp_path / "idiomas.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    monkeypatch.setenv("LANGUAGES_CONFIG_PATH", str(path))
    get_settings.cache_clear()
    try:
        assert (
            load_languages(get_settings().languages_config_path)
            .get("ru")
            .own_llm_status(Task.TUTOR)
            is OwnLlmStatus.EN_EVALUACION
        )
    finally:
        get_settings.cache_clear()


def test_los_conjuntos_de_evaluacion_existen() -> None:
    for code, profile in load_languages(CONFIG).profiles.items():
        for task, path in profile.eval_sets.items():
            assert (SERVICE / path).is_file(), f"{code}/{task}: {path}"


@pytest.mark.parametrize(
    ("mutate", "fragment"),
    [
        (lambda d: d["idiomas"].pop("zh"), "zh"),
        (lambda d: d["idiomas"].update({"it": {}}), "it"),
        (
            lambda d: d["idiomas"]["fr"].update(
                {"llm_propio": {"resumen": "aprobado"}}
            ),
            "resumen",
        ),
        (
            lambda d: d["idiomas"]["fr"].update({"llm_propio": {"tutor": "listo"}}),
            "listo",
        ),
        (
            lambda d: d["idiomas"]["de"].update({"reglas": ["x"]}),
            "reglas",
        ),  # Las reglas viven en el registro, no aquí
        (
            lambda d: d["idiomas"]["pt"].update(
                {"llm_propio": {"traduccion": "aprobado"}}
            ),
            "sin conjunto de evaluación",
        ),
    ],
    ids=[
        "falta_idioma",
        "idioma_extra",
        "tarea_desconocida",
        "estado_desconocido",
        "campo_desconocido",
        "aprobado_sin_evaluacion",
    ],
)
def test_configuracion_invalida_se_rechaza(mutate, fragment: str) -> None:
    data = copy.deepcopy(_config())
    mutate(data)
    with pytest.raises((ValidationError, ValueError), match=fragment):
        parse_languages(data)


def test_tarea_ausente_es_sin_entrenar() -> None:
    cat = parse_languages(_config())
    for code in LANGUAGE_CODES:
        assert (
            cat.get(code).own_llm_status(Task.GENERACION_CONTENIDO)
            is OwnLlmStatus.SIN_ENTRENAR
        )


# ───────── Tarea del corrector único ─────────


def test_tarea_del_corrector_unico() -> None:
    assert (
        corrector_task(
            CorrectorInput(
                texto="hola", idioma="es", pregunta_previa="¿Cómo te llamas?"
            )
        )
        is Task.CORRECCION_DIALOGO
    )
    assert (
        corrector_task(CorrectorInput(texto="hola", idioma="es"))
        is Task.CORRECCION_REDACCION
    )
    assert (
        corrector_task(CorrectorInput(texto="hola", idioma="es", pregunta_previa="   "))
        is Task.CORRECCION_REDACCION
    )


def test_la_tarea_enviada_gana_a_la_deduccion() -> None:
    req = CorrectorInput(
        texto="hola",
        idioma="es",
        pregunta_previa="¿Cómo te llamas?",
        tarea="correccion_redaccion",
    )
    assert corrector_task(req) is Task.CORRECCION_REDACCION
    assert (
        corrector_task(
            CorrectorInput(texto="hola", idioma="es", tarea="correccion_dialogo")
        )
        is Task.CORRECCION_DIALOGO
    )


def test_tarea_solo_admite_las_del_corrector() -> None:
    with pytest.raises(ValidationError):
        CorrectorInput(texto="hola", idioma="es", tarea="tutor")  # type: ignore[arg-type]
    assert set(get_args(CorrectorTask)) <= {t.value for t in Task}


def test_la_tarea_no_viaja_al_modelo() -> None:
    """El prompt del Anexo A no cambia: «tarea» es para el enrutador, no para el modelo (servicio, dataset y evaluación)."""
    req = CorrectorInput(texto="hola", idioma="es", tarea="correccion_dialogo")
    assert "tarea" not in json.loads(
        req.prompt_json()
    ) and "referencias" not in json.loads(req.prompt_json())
    assert json.loads(req.model_copy(update={"referencias": ["x"]}).prompt_json())[
        "referencias"
    ] == ["x"]


def test_idioma_desconocido_falla_explicitamente() -> None:
    with pytest.raises(ValueError, match="no soportado"):
        catalog().get("it")
