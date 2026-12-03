"""Paso 4b: tutor, traducción y feedback consultan el ModelRouter y usan el mecanismo único de respaldo (run_chain).

Cambiar la tabla (tarea, idioma) cambia el modelo de estos flujos sin tocar código; la escalera por RAM (OLLAMA_FALLBACK_MODELS)
sigue existiendo en ellos y ahora queda visible (modelo + motivo «sin_ram»); los correctores no la usan (pasan del base a las reglas).
"""

import json

import pytest

from src.modules.assistant.domain.entities.conversation import Conversation
from src.modules.assistant.infrastructure.agents.tutor_agent import TutorAgent
from src.modules.feedback.application.schemas.feedback_request import (
    GenerateFeedbackRequest,
)
from src.modules.feedback.application.use_cases.generate_feedback import (
    GenerateFeedbackUseCase,
)
from src.modules.feedback.infrastructure.clients.rag_retriever import RAGRetriever
from src.modules.language_tools.application.schemas.lines_request import LinesRequest
from src.modules.language_tools.application.schemas.translate_request import (
    TranslateRequest,
)
from src.modules.language_tools.application.use_cases.enrich_lines import (
    EnrichLinesUseCase,
)
from src.modules.language_tools.application.use_cases.translate_text import (
    UNAVAILABLE,
    TranslateTextUseCase,
)
from src.modules.model_router.application.fallback_chain import run_chain
from src.modules.model_router.domain.router import ModelRouter, RouteSpec, RoutingTable
from src.modules.own_llm.application.schemas.corrector_io import CorrectorInput
from src.modules.own_llm.application.use_cases.correct_sentence import (
    RULES_ONLY,
    CorrectSentenceUseCase,
)
from src.shared.domain.fallback import LLM_UNAVAILABLE_TEXT, FallbackReason
from src.shared.domain.languages import LANGUAGE_CODES, Task
from src.shared.exceptions.custom_errors import ModelInferenceError
from tests.conftest import FakeRAGRetriever
from tests.unit.languages_fakes import catalog

R = FallbackReason
RAM = ("qwen2.5:1.5b", "qwen2.5:0.5b")


def _router(table: RoutingTable | None = None, approved=None) -> ModelRouter:
    return ModelRouter(
        table or RoutingTable(), catalog(approved), "aya", "aula-corrector", RAM
    )


class Llm:
    """Responde según el modelo: valor = salida; excepción = fallo; modelo ausente = `default`."""

    def __init__(
        self,
        by_model: dict[str, object] | None = None,
        default: object = "Respuesta del modelo.",
    ) -> None:
        self.by_model, self.default, self.models = by_model or {}, default, []

    async def generate(self, prompt: str, **kw: object) -> str:
        self.models.append(kw.get("model"))
        out = self.by_model.get(kw.get("model"), self.default)  # type: ignore[arg-type]
        if isinstance(out, Exception):
            raise out
        return out if isinstance(out, str) else json.dumps(out)


def _down(reason: str) -> ModelInferenceError:
    return ModelInferenceError("caído", reason=reason)


# ───────── Enrutador y escalera por RAM ─────────


def test_sin_idioma_se_usa_el_valor_de_la_tarea_sin_llm_propio() -> None:
    table = RoutingTable(by_task={Task.TUTOR: RouteSpec("qwen2.5:7b", ("base",))})
    route = _router(table, {c: [Task.TUTOR] for c in LANGUAGE_CODES}).resolve(
        Task.TUTOR, None
    )
    assert (
        route.chain == ("qwen2.5:7b", "aya")
        and not route.own_llm
        and route.ram_fallbacks == RAM
    )


async def test_escalera_por_ram_solo_tras_sin_ram() -> None:
    async def oom(model: str) -> str:
        if model in ("aya", "qwen2.5:1.5b"):
            raise _down("sin_ram")
        return model

    r = await run_chain(("aya",), oom, ram_fallbacks=RAM)
    assert (r.value, r.reason) == ("qwen2.5:0.5b", R.SIN_RAM)

    async def timeout(model: str) -> str:
        raise _down("tiempo_agotado")

    calls: list[str] = []

    async def spy(model: str) -> str:
        calls.append(model)
        return await timeout(model)

    assert (
        await run_chain(("aya",), spy, ram_fallbacks=RAM)
    ).value is None and calls == ["aya"]  # Otro fallo: sin escalera


async def test_los_correctores_no_usan_la_escalera_por_ram() -> None:
    llm = Llm({"aya": _down("sin_ram")}, default=_down("sin_ram"))
    res = await CorrectSentenceUseCase(llm, _router()).execute(
        CorrectorInput(texto="i am from columbia", idioma="en")
    )  # type: ignore[arg-type]
    assert (
        llm.models == ["aya", "aya"]
        and res.modelo == RULES_ONLY
        and res.motivo_respaldo is R.SIN_RAM
    )


# ───────── Tutor ─────────


async def _tutor(llm: Llm, router: ModelRouter, language: str | None = "fr"):
    return await TutorAgent(llm, RAGRetriever(None), router=router).reply(
        Conversation("c", "u"), "explícame el presente", language
    )  # type: ignore[arg-type]


async def test_tutor_usa_la_tabla_por_idioma() -> None:
    table = RoutingTable(by_pair={(Task.TUTOR, "fr"): RouteSpec("mistral", ("base",))})
    llm = Llm()
    reply = await _tutor(llm, _router(table))
    assert set(llm.models) == {"mistral"} and reply.fallback_reason is None
    llm_de = Llm()
    await _tutor(llm_de, _router(table), "de")
    assert set(llm_de.models) == {"aya"}  # Otro idioma: el base


async def test_tutor_respaldo_de_la_tabla_con_motivo() -> None:
    table = RoutingTable(by_pair={(Task.TUTOR, "fr"): RouteSpec("mistral", ("base",))})
    llm = Llm({"mistral": _down("tiempo_agotado")})
    reply = await _tutor(llm, _router(table))
    assert (
        llm.models[:2] == ["mistral", "aya"]
        and reply.fallback_reason is R.TIEMPO_AGOTADO
    )
    assert not reply.text.startswith(LLM_UNAVAILABLE_TEXT)


async def test_tutor_escalera_por_ram_visible() -> None:
    llm = Llm({"aya": _down("sin_ram")})
    reply = await _tutor(llm, _router(), None)
    assert (
        llm.models[:2] == ["aya", "qwen2.5:1.5b"] and reply.fallback_reason is R.SIN_RAM
    )


async def test_tutor_llm_propio_solo_si_aprobado() -> None:
    llm = Llm()
    await _tutor(llm, _router(approved={"fr": [Task.TUTOR]}))
    assert llm.models[0] == "aula-corrector"
    llm_no = Llm()
    await _tutor(llm_no, _router(approved={"de": [Task.TUTOR]}))
    assert "aula-corrector" not in llm_no.models


async def test_tutor_ningun_modelo_texto_de_respaldo() -> None:
    reply = await _tutor(Llm(default=_down("error_ollama")), _router())
    assert "no pudo generar" in reply.text and reply.fallback_reason is R.ERROR_OLLAMA  # [2026-11-26]: mensaje honesto, no el genérico


# ───────── Traducción ─────────

OK = {"translation": "Bebo agua todos los días.", "register": "neutral"}


def _translate(llm: Llm, router: ModelRouter) -> TranslateTextUseCase:
    return TranslateTextUseCase(llm, router)  # type: ignore[arg-type]


async def test_traduccion_usa_la_ruta_del_idioma_estudiado() -> None:
    table = RoutingTable(
        by_pair={
            (Task.TRADUCCION, "de"): RouteSpec("qwen2.5:7b"),
            (Task.TRADUCCION, "en"): RouteSpec("mistral"),
        }
    )
    llm = Llm(default=OK)
    res = await _translate(llm, _router(table)).execute(
        TranslateRequest(text="Ich trinke jeden Tag Wasser", source="de")
    )
    assert (
        llm.models == ["qwen2.5:7b"]
        and res.model == "qwen2.5:7b"
        and res.motivo_respaldo is None
    )
    llm_es = Llm(default={"translation": "I drink water every day."})
    await _translate(llm_es, _router(table)).execute(
        TranslateRequest(text="Bebo agua todos los días", source="es", target="en")
    )
    assert llm_es.models[0] == "mistral"  # es → en: el idioma estudiado es el destino


async def test_traduccion_respaldo_con_motivo() -> None:
    table = RoutingTable(by_task={Task.TRADUCCION: RouteSpec("base", ("mistral",))})
    llm = Llm({"aya": "no es json", "mistral": OK})
    res = await _translate(llm, _router(table)).execute(
        TranslateRequest(text="I drink water every day", source="en")
    )
    assert (
        res.model == "mistral"
        and res.motivo_respaldo is R.JSON_INVALIDO
        and res.translation
    )


async def test_traduccion_no_aceptable_reintenta_en_el_mismo_modelo_y_luego_cambia() -> (
    None
):
    table = RoutingTable(by_task={Task.TRADUCCION: RouteSpec("base", ("mistral",))})
    llm = Llm(
        {"aya": {"translation": "I drink water every day"}, "mistral": OK}
    )  # Copia del original: no aceptable
    res = await _translate(llm, _router(table)).execute(
        TranslateRequest(text="I drink water every day", source="en")
    )
    assert (
        llm.models == ["aya", "aya", "mistral"] and res.motivo_respaldo is R.VALIDACION
    )


async def test_traduccion_sin_modelos_no_disponible_con_motivo() -> None:
    res = await _translate(Llm(default=_down("tiempo_agotado")), _router()).execute(
        TranslateRequest(text="I drink water", source="en")
    )
    assert (
        res.model == UNAVAILABLE
        and res.translation == ""
        and res.motivo_respaldo is R.TIEMPO_AGOTADO
    )


async def test_opciones_de_titulo_usan_la_ruta() -> None:
    opts = {
        "natural": "Luz azul de la mañana",
        "cercana": "Luz matinal azul",
        "literal": "Azul mañana luz",
    }
    table = RoutingTable(by_pair={(Task.TRADUCCION, "en"): RouteSpec("mistral")})
    llm = Llm(default=opts)  # Título sin opciones curadas → va al LLM
    res = await _translate(llm, _router(table)).execute(
        TranslateRequest(text="Blue Morning Light", source="en", tipo_de_texto="titulo")
    )
    assert (
        llm.models == ["mistral"]
        and res.model == "mistral"
        and res.translation == "Luz azul de la mañana"
    )


async def test_lote_de_lineas_usa_la_ruta() -> None:
    from tests.unit.use_cases.language_tools.test_enrich_lines import FakePhonetizer

    table = RoutingTable(by_pair={(Task.TRADUCCION, "fr"): RouteSpec("mistral")})
    llm = Llm(
        default={
            "translations": ["Hola a todos y a todas.", "Muchas gracias por venir."]
        }
    )
    lines = ["Bonjour à tous et à toutes.", "Merci beaucoup d'être venus."]
    await EnrichLinesUseCase(_translate(llm, _router(table)), FakePhonetizer()).execute(
        LinesRequest(lines=lines, language="fr")
    )
    assert llm.models and set(llm.models) == {"mistral"}


# ───────── Feedback ─────────


def _feedback(llm: Llm, router: ModelRouter) -> GenerateFeedbackUseCase:
    return GenerateFeedbackUseCase(llm, FakeRAGRetriever(snippets=[]), router)  # type: ignore[arg-type]


REQ = {
    "question_id": "q1",
    "question_text": "¿Plural de child?",
    "correct_answer": "children",
    "user_answer": "childs",
}


async def test_feedback_usa_la_ruta_y_motivo_nulo() -> None:
    table = RoutingTable(by_pair={(Task.FEEDBACK, "en"): RouteSpec("mistral")})
    llm = Llm()
    res = await _feedback(llm, _router(table)).execute(
        GenerateFeedbackRequest(**REQ, language="en")
    )
    assert llm.models == ["mistral"] and res.motivo_respaldo is None


async def test_feedback_idioma_fuera_de_los_7_usa_la_tarea() -> None:
    llm = Llm()
    await _feedback(llm, _router()).execute(
        GenerateFeedbackRequest(**REQ, language="xx")
    )
    assert llm.models == ["aya"]


async def test_feedback_respaldo_y_sin_modelos() -> None:
    table = RoutingTable(by_task={Task.FEEDBACK: RouteSpec("base", ("mistral",))})
    res = await _feedback(Llm({"aya": _down("error_ollama")}), _router(table)).execute(
        GenerateFeedbackRequest(**REQ)
    )
    assert (
        res.motivo_respaldo is R.ERROR_OLLAMA and res.message == "Respuesta del modelo."
    )
    down = await _feedback(Llm(default=_down("sin_ram")), _router()).execute(
        GenerateFeedbackRequest(**REQ)
    )
    assert down.message == LLM_UNAVAILABLE_TEXT and down.motivo_respaldo is R.SIN_RAM


@pytest.mark.parametrize("code", LANGUAGE_CODES)
def test_las_tres_tareas_resuelven_en_los_7_idiomas(code: str) -> None:
    for task in (Task.TUTOR, Task.TRADUCCION, Task.FEEDBACK):
        assert _router().resolve(task, code).primary == "aya"
