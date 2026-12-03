"""Paso 2: ModelRouter — tabla (tarea, idioma) → principal + respaldos, configurable y sin ramas por idioma.

Cubre: valores por defecto (principal = base), prioridad par > tarea > global, promoción del LLM propio SOLO por aprobación,
los 7 idiomas × 7 tareas, validación del archivo y uso por los dos correctores con el mecanismo de respaldo existente.
"""

import copy
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from src.modules.model_router.domain.router import ModelRouter, RouteSpec, RoutingTable
from src.modules.model_router.infrastructure.routing_config import (
    load_routing,
    parse_routing,
)
from src.modules.own_llm.application.schemas.corrector_io import CorrectorInput
from src.modules.own_llm.application.use_cases.correct_sentence import (
    CorrectSentenceUseCase,
)
from src.modules.own_llm.infrastructure.models.writing_corrector_model import (
    WritingCorrectorModel,
)
from src.shared.config.languages_config import load_languages
from src.shared.domain.languages import LANGUAGE_CODES, LanguageCatalog, Task
from src.shared.exceptions.custom_errors import ModelInferenceError
from tests.unit.languages_fakes import router

SERVICE = Path(__file__).resolve().parents[2]
CONFIG = SERVICE / "config" / "model_routing.json"
ALL_TASKS = list(Task)
PAIRS = [(t, c) for t in ALL_TASKS for c in LANGUAGE_CODES]


def _config() -> dict:
    return json.loads(CONFIG.read_text(encoding="utf-8"))


# ───────── Tabla por defecto: principal = modelo base en los 49 pares ─────────


@pytest.mark.parametrize(("task", "code"), PAIRS)
def test_por_defecto_el_principal_es_el_base(task: Task, code: str) -> None:
    route = router(base="aya-expanse:8b").resolve(task, code)
    assert route.chain == ("aya-expanse:8b",) and not route.own_llm


@pytest.mark.parametrize(("task", "code"), PAIRS)
def test_el_llm_propio_es_principal_solo_en_el_par_aprobado(
    task: Task, code: str
) -> None:
    r = router({code: [task]}, base="aya-expanse:8b")
    route = r.resolve(task, code)
    assert (
        route.chain == ("aula-corrector", "aya-expanse:8b") and route.own_llm
    )  # El base pasa a primer respaldo
    others = [(t, c) for t, c in PAIRS if (t, c) != (task, code)]
    assert all(
        not r.resolve(t, c).own_llm and r.resolve(t, c).primary == "aya-expanse:8b"
        for t, c in others
    )


def test_sin_nombre_de_modelo_propio_no_hay_promocion() -> None:
    route = router({"en": [Task.TUTOR]}, own="").resolve(Task.TUTOR, "en")
    assert route.chain == ("base",) and not route.own_llm


def test_idioma_fuera_de_los_7_falla() -> None:
    with pytest.raises(ValueError, match="no soportado"):
        router().resolve(Task.TUTOR, "it")


# ───────── Prioridad y alias ─────────

TABLE = RoutingTable(
    RouteSpec("base"),
    {Task.TRADUCCION: RouteSpec("qwen2.5:3b", ("base",))},
    {
        (Task.TRADUCCION, "zh"): RouteSpec(
            "qwen2.5:7b", ("base", "qwen2.5:7b", "mistral")
        )
    },
)


def test_par_gana_a_tarea_y_tarea_a_global() -> None:
    r = router(table=TABLE, base="aya-expanse:8b")
    assert r.resolve(Task.TRADUCCION, "zh").chain == (
        "qwen2.5:7b",
        "aya-expanse:8b",
        "mistral",
    )  # Sin duplicar el principal
    assert r.resolve(Task.TRADUCCION, "ru").chain == ("qwen2.5:3b", "aya-expanse:8b")
    assert r.resolve(Task.TUTOR, "zh").chain == ("aya-expanse:8b",)


def test_aprobado_conserva_los_respaldos_de_la_tabla() -> None:
    r = router({"zh": [Task.TRADUCCION]}, table=TABLE, base="aya-expanse:8b")
    assert r.resolve(Task.TRADUCCION, "zh").chain == (
        "aula-corrector",
        "qwen2.5:7b",
        "aya-expanse:8b",
        "mistral",
    )


# ───────── El LLM propio no se puede forzar desde la tabla ─────────


@pytest.mark.parametrize("spec", [RouteSpec("propio"), RouteSpec("base", ("propio",))])
def test_la_tabla_rechaza_el_alias_propio(spec: RouteSpec) -> None:
    with pytest.raises(ValueError, match="LLM propio"):
        RoutingTable(spec)


def test_el_router_rechaza_el_nombre_del_modelo_propio_en_la_tabla() -> None:
    with pytest.raises(ValueError, match="LLM propio"):
        ModelRouter(
            RoutingTable(RouteSpec("aula-corrector")),
            LanguageCatalog.untrained(),
            "base",
            "aula-corrector",
        )


def test_tabla_con_idioma_desconocido_o_modelo_vacio() -> None:
    with pytest.raises(ValueError, match="no soportado"):
        RoutingTable(by_pair={(Task.TUTOR, "it"): RouteSpec("base")})
    with pytest.raises(ValueError, match="vacío"):
        RoutingTable(RouteSpec("base", ("  ",)))


# ───────── Archivo versionado config/model_routing.json ─────────


def test_archivo_versionado_valido_y_coherente_con_las_aprobaciones() -> None:
    """Con la configuración real: el LLM propio es principal exactamente en los pares «aprobado» de languages.json."""
    catalog = load_languages(SERVICE / "config" / "languages.json")
    r = ModelRouter(load_routing(CONFIG), catalog, "aya-expanse:8b", "aula-corrector")
    for task, code in PAIRS:
        route = r.resolve(task, code)
        assert route.own_llm == catalog.own_llm_approved(task, code), (task, code)
        assert route.chain  # Nunca vacía


def test_cambiar_el_principal_es_solo_configuracion(tmp_path: Path) -> None:
    data = _config()
    data["tareas"] = {
        "traduccion": {
            "idiomas": {"zh": {"principal": "qwen2.5:7b", "respaldos": ["base"]}}
        }
    }
    path = tmp_path / "routing.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    r = ModelRouter(
        load_routing(path),
        LanguageCatalog.untrained(),
        "aya-expanse:8b",
        "aula-corrector",
    )
    assert r.resolve(Task.TRADUCCION, "zh").chain == ("qwen2.5:7b", "aya-expanse:8b")
    assert r.resolve(Task.TRADUCCION, "ru").chain == ("aya-expanse:8b",)


@pytest.mark.parametrize(
    ("mutate", "fragment"),
    [
        (lambda d: d["tareas"].update({"resumen": {}}), "resumen"),
        (
            lambda d: d["tareas"].update(
                {"tutor": {"idiomas": {"it": {"principal": "base"}}}}
            ),
            "no soportado",
        ),
        (
            lambda d: d["tareas"].update(
                {"tutor": {"por_defecto": {"principal": "propio"}}}
            ),
            "LLM propio",
        ),
        (lambda d: d["por_defecto"].update({"principal": ""}), "principal"),
        (lambda d: d.update({"modelos": {}}), "modelos"),
        (lambda d: d.pop("por_defecto"), "por_defecto"),
    ],
    ids=[
        "tarea_desconocida",
        "idioma_desconocido",
        "propio_en_tabla",
        "principal_vacio",
        "campo_desconocido",
        "sin_por_defecto",
    ],
)
def test_configuracion_invalida_se_rechaza(mutate, fragment: str) -> None:
    data = copy.deepcopy(_config())
    mutate(data)
    with pytest.raises((ValidationError, ValueError), match=fragment):
        parse_routing(data)


def test_single_para_run_eval() -> None:
    r = ModelRouter.single("mistral")
    assert all(r.resolve(t, c).chain == ("mistral",) for t, c in PAIRS)


# ───────── Los correctores usan el enrutador y el mecanismo de respaldo existente ─────────


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_corrector_anexo_a_reintenta_el_principal_de_la_ruta(code: str) -> None:
    uc = CorrectSentenceUseCase(object(), router({code: [Task.CORRECCION_DIALOGO]}))  # type: ignore[arg-type]
    assert uc.attempts(Task.CORRECCION_DIALOGO, code) == (
        "aula-corrector",
        "aula-corrector",
        "base",
    )
    assert uc.attempts(Task.CORRECCION_REDACCION, code) == (
        "base",
        "base",
    )  # Aprobado solo para diálogo


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_corrector_de_redacciones_usa_la_ruta(code: str) -> None:
    assert WritingCorrectorModel(
        object(), router({code: [Task.CORRECCION_REDACCION]})
    ).chain_for(code) == ("aula-corrector", "base")  # type: ignore[arg-type]
    assert WritingCorrectorModel(object(), router()).chain_for(code) == ("base",)  # type: ignore[arg-type]


class _Llm:
    """Falla en los modelos de `down`; el resto responde una corrección válida del Anexo A."""

    def __init__(self, down: set[str]) -> None:
        self.down, self.models = down, []

    async def generate(self, prompt: str, **kw: object) -> str:
        self.models.append(kw["model"])
        if kw["model"] in self.down:
            raise ModelInferenceError("caído")
        return json.dumps(
            {
                "frase_corregida": "Привет.",
                "veredicto": "correcta",
                "errores": [],
                "traduccion": "Hola.",
                "alternativas_traduccion": [],
                "comentario": "Bien.",
            }
        )


async def test_respaldo_de_la_tabla_responde_cuando_cae_el_principal() -> None:
    table = RoutingTable(
        by_pair={(Task.CORRECCION_REDACCION, "ru"): RouteSpec("base", ("qwen2.5:3b",))}
    )
    llm = _Llm({"base"})
    res = await CorrectSentenceUseCase(llm, router(table=table)).execute(
        CorrectorInput(texto="Привет.", idioma="ru")
    )
    assert llm.models == [
        "base",
        "base",
        "qwen2.5:3b",
    ]  # Principal + reintento → respaldo de la tabla
    assert res.modelo == "qwen2.5:3b" and res.respaldo
