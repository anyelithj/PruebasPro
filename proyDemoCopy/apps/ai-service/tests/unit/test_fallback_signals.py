"""Paso 4: señales de respaldo y `motivo_respaldo` (lista cerrada) en /correct, /corrector y el tutor.

Cada señal se prueba de punta a punta con modelos simulados: el principal falla por esa señal → responde el respaldo y la respuesta
lleva el motivo. Sin respaldo, `motivo_respaldo` es null.
"""

import json

import httpx
import pytest
from pydantic import ValidationError

from src.modules.assistant.application.schemas.chat_request import ChatRequest
from src.modules.assistant.application.use_cases.chat_with_agent import (
    ChatWithAgentUseCase,
)
from src.modules.assistant.domain.entities.conversation import Conversation
from src.modules.assistant.infrastructure.agents.agent_factory import AgentFactory
from src.modules.assistant.infrastructure.agents.tutor_agent import TutorAgent
from src.modules.assistant.infrastructure.repositories.conversation_repository import (
    InMemoryConversationRepository,
)
from src.modules.feedback.infrastructure.clients import ollama_client
from src.modules.feedback.infrastructure.clients.ollama_client import (
    OllamaClient,
    failure_reason,
)
from src.modules.feedback.infrastructure.clients.rag_retriever import RAGRetriever
from src.modules.model_router.application.fallback_chain import run_chain
from src.modules.model_router.domain.router import RouteSpec, RoutingTable
from src.modules.own_llm.application.schemas.corrector_io import (
    CorrectorInput,
    CorrectorOutput,
)
from src.modules.own_llm.application.schemas.writing_request import WritingRequest
from src.modules.own_llm.application.use_cases.correct_sentence import (
    RULES_ONLY,
    CorrectSentenceUseCase,
)
from src.modules.own_llm.application.use_cases.correct_writing import (
    CorrectWritingUseCase,
)
from src.modules.own_llm.infrastructure.models.writing_corrector_model import (
    WritingCorrectorModel,
    contradictory,
)
from src.modules.own_llm.application.schemas.writing_response import CorrectionDraft
from src.shared.domain.fallback import (
    LLM_UNAVAILABLE_TEXT,
    FallbackReason,
    RejectedOutput,
    reason_of,
)
from src.shared.domain.output_language import in_other_language
from src.shared.exceptions.custom_errors import ModelInferenceError
from tests.conftest import FakeLLMClient
from tests.unit.languages_fakes import router

R = FallbackReason
TEXT = "She go to school every days with my friends"
GOOD = json.dumps({"findings": [{"type": "grammar", "original": "go", "correction": "goes", "explanation_es": "Tercera persona."}],
                   "corrected_text": "She goes to school every day with my friends.", "explanation_es": "x"})  # fmt: skip


def _err(reason: str | None) -> ModelInferenceError:
    return ModelInferenceError("caído", reason=reason)


class Llm:
    """Responde por modelo: str = salida, Exception = fallo (la misma para cada llamada a ese modelo)."""

    def __init__(self, replies: dict[str, object]) -> None:
        self.replies, self.calls = replies, []

    async def generate(self, prompt: str, **kw: object) -> str:
        self.calls.append(kw["model"])
        reply = self.replies[kw["model"]]  # type: ignore[index]
        if isinstance(reply, Exception):
            raise reply
        return reply  # type: ignore[return-value]


# ───────── Clasificación de fallos ─────────


def test_lista_cerrada_de_motivos() -> None:
    assert {r.value for r in R} == {
        "json_invalido",
        "validacion",
        "tiempo_agotado",
        "error_ollama",
        "contradictoria",
        "idioma_distinto",
        "sin_ram",
    }


def test_reason_of() -> None:
    assert reason_of(RejectedOutput(R.IDIOMA_DISTINTO)) is R.IDIOMA_DISTINTO
    assert reason_of(_err("tiempo_agotado")) is R.TIEMPO_AGOTADO
    assert reason_of(_err(None)) is R.ERROR_OLLAMA  # Sin clasificar → error de Ollama
    with pytest.raises(json.JSONDecodeError) as bad_json:
        json.loads("no es json")
    assert reason_of(bad_json.value) is R.JSON_INVALIDO
    with pytest.raises(ValidationError) as contra:
        CorrectorOutput.model_validate(
            {
                "frase_corregida": "x",
                "veredicto": "correcta",
                "errores": [
                    {
                        "categoria": "gramatica",
                        "original": "a",
                        "sugerencia": "b",
                        "explicacion": "c",
                    }
                ],
            }
        )
    assert reason_of(contra.value) is R.CONTRADICTORIA
    with pytest.raises(ValidationError) as invalid:
        CorrectorOutput.model_validate({"veredicto": "correcta"})
    assert reason_of(invalid.value) is R.VALIDACION
    assert reason_of(KeyError("bug")) is None  # No es un fallo del modelo → se relanza


def _status(code: int, body: str) -> httpx.HTTPStatusError:
    req = httpx.Request("POST", "http://ollama/api/generate")
    return httpx.HTTPStatusError(
        "x", request=req, response=httpx.Response(code, text=body, request=req)
    )


def test_failure_reason_de_ollama() -> None:
    assert failure_reason(httpx.ReadTimeout("lento")) is R.TIEMPO_AGOTADO
    assert (
        failure_reason(_status(500, "llama runner: failed to allocate CPU buffer"))
        is R.SIN_RAM
    )
    assert failure_reason(_status(500, "model crashed")) is R.ERROR_OLLAMA
    assert failure_reason(httpx.ConnectError("apagado")) is R.ERROR_OLLAMA


@pytest.mark.parametrize(
    ("handler", "expected"),
    [
        (
            lambda req: (_ for _ in ()).throw(httpx.ReadTimeout("lento", request=req)),
            R.TIEMPO_AGOTADO,
        ),
        (
            lambda req: httpx.Response(500, text="requires more system memory"),
            R.SIN_RAM,
        ),
        (lambda req: httpx.Response(404, text="model not found"), R.ERROR_OLLAMA),
    ],
    ids=["timeout", "sin_ram", "error"],
)
async def test_ollama_estricto_lleva_el_motivo(
    monkeypatch: pytest.MonkeyPatch, handler, expected: R
) -> None:
    real = httpx.AsyncClient
    monkeypatch.setattr(
        ollama_client.httpx,
        "AsyncClient",
        lambda **kw: real(transport=httpx.MockTransport(handler), **kw),
    )
    with pytest.raises(ModelInferenceError) as exc:
        await OllamaClient().generate("hola", model="m", strict=True)
    assert reason_of(exc.value) is expected


# ───────── Mecanismo único: run_chain ─────────


async def test_run_chain() -> None:
    async def attempt(model: str) -> str:
        if model.startswith("x"):
            raise _err(model[1:] or None)
        return model

    assert (await run_chain(("ok",), attempt)).reason is None
    r = await run_chain(("xtiempo_agotado", "ok"), attempt)
    assert (r.value, r.model, r.reason) == ("ok", "ok", R.TIEMPO_AGOTADO)
    r = await run_chain(("xsin_ram", "xerror_ollama"), attempt)
    assert (r.value, r.model, r.reason) == (
        None,
        None,
        R.SIN_RAM,
    )  # Motivo = por qué se dejó el principal


async def test_run_chain_relanza_lo_que_no_es_fallo_del_modelo() -> None:
    async def bug(model: str) -> str:
        raise KeyError("bug")

    with pytest.raises(KeyError):
        await run_chain(("a", "b"), bug)


# ───────── Señal «idioma_distinto» (conservadora) ─────────


@pytest.mark.parametrize(
    ("original", "corrected", "requested", "expected"),
    [
        (
            TEXT,
            "Ella va a la escuela todos los días con mis amigos.",
            "en",
            True,
        ),  # Tradujo al español
        (
            "je suis allé au cinéma avec mes amis hier soir",
            "I went to the cinema with my friends last night.",
            "fr",
            True,
        ),
        (
            "Eu fui ao cinema com meus amigos ontem a noite",
            "Yo fui al cine con mis amigos ayer por la noche.",
            "pt",
            True,
        ),
        (
            "我喜欢学习中文",
            "I like studying Chinese.",
            "zh",
            True,
        ),  # Perdió los caracteres chinos
        ("我喜欢学习中文", "Я люблю изучать китайский.", "zh", True),
        ("я люблю книги", "I love books.", "ru", True),
        (TEXT, "She goes to school every day with my friends.", "en", False),
        (
            "my name is laura and i live in bogota colombia",
            "My name is Laura and I live in Bogotá, Colombia.",
            "en",
            False,
        ),  # Nombres propios
        (
            "J'aime le football et le shopping le weekend",
            "J'aime le football et le shopping le week-end.",
            "fr",
            False,
        ),  # Préstamos
        (
            "no entendí el tema del verbo to be",
            "no entendí el tema del verbo to be",
            "en",
            False,
        ),  # El alumno ya escribió en español
        ("helo", "hola", "en", False),  # Demasiado corto: ante la duda, no
        (
            "wo xihuan xuexi zhongwen",
            "Wo xihuan xuexi zhongwen.",
            "zh",
            False,
        ),  # Pinyin: sin caracteres en el original → no se juzga
        (
            "我喜欢 Taylor Swift",
            "我喜欢 Taylor Swift。",
            "zh",
            False,
        ),  # Mezcla con nombre propio latino
    ],
)
def test_idioma_distinto(
    original: str, corrected: str, requested: str, expected: bool
) -> None:
    assert in_other_language(original, corrected, requested) is expected


# ───────── Señal «contradictoria» en /correct (sin veredicto) ─────────


def _draft(findings: list[tuple[str, str]], corrected: str) -> CorrectionDraft:
    return CorrectionDraft(findings=[{"type": "grammar", "original": o, "correction": c, "explanation_es": "x"} for o, c in findings],
                           corrected_text=corrected, explanation_es="x")  # fmt: skip


def test_contradictoria_en_correct() -> None:
    assert contradictory(
        "She go home", _draft([("go", "goes")], "She go home")
    )  # Lista errores y no corrige nada
    assert contradictory(
        "She go home", _draft([("go", "goes")], "She  go home ")
    )  # Solo cambian espacios
    assert not contradictory("She go home", _draft([("go", "goes")], "She goes home."))
    assert not contradictory(
        "She go home", _draft([], "She goes home.")
    )  # Lista vacía + texto distinto: lo recupera el diff
    assert not contradictory("She goes home.", _draft([], "She goes home."))
    assert not contradictory(
        "She goes home.", _draft([("home", "home")], "She goes home.")
    )  # Hallazgo sin cambio real


# ───────── /correct: cada señal → respaldo con motivo ─────────

CONTRA = json.dumps(
    {
        "findings": [
            {
                "type": "grammar",
                "original": "go",
                "correction": "goes",
                "explanation_es": "x",
            }
        ],
        "corrected_text": TEXT,
        "explanation_es": "x",
    }
)
SPANISH = json.dumps(
    {
        "findings": [],
        "corrected_text": "Ella va a la escuela todos los días con mis amigos.",
        "explanation_es": "x",
    }
)


def _writing(replies: dict[str, object]) -> CorrectWritingUseCase:
    return CorrectWritingUseCase(
        WritingCorrectorModel(
            Llm(replies), router(table=RoutingTable(RouteSpec("base", ("respaldo",))))
        )
    )  # type: ignore[arg-type]


@pytest.mark.parametrize(
    ("failure", "reason"),
    [
        ("no es json", R.JSON_INVALIDO),
        ('{"findings": []}', R.VALIDACION),
        (CONTRA, R.CONTRADICTORIA),
        (SPANISH, R.IDIOMA_DISTINTO),
        (_err("tiempo_agotado"), R.TIEMPO_AGOTADO),
        (_err("error_ollama"), R.ERROR_OLLAMA),
        (_err("sin_ram"), R.SIN_RAM),
    ],
)
async def test_correct_cada_senal_activa_el_respaldo(
    failure: object, reason: R
) -> None:
    res = await _writing({"base": failure, "respaldo": GOOD}).execute(
        WritingRequest(text=TEXT, level="A2")
    )
    assert (
        res.model_used == "respaldo"
        and res.fallback_used
        and res.motivo_respaldo is reason
    )


async def test_correct_sin_respaldo_motivo_nulo() -> None:
    res = await _writing({"base": GOOD}).execute(WritingRequest(text=TEXT, level="A2"))
    assert (
        res.model_used == "base"
        and not res.fallback_used
        and res.motivo_respaldo is None
    )
    assert (
        json.loads(res.model_dump_json())["motivo_respaldo"] is None
    )  # Null en el JSON de la respuesta


async def test_correct_solo_reglas_lleva_el_motivo() -> None:
    res = await _writing(
        {"base": _err("tiempo_agotado"), "respaldo": _err("error_ollama")}
    ).execute(WritingRequest(text="i am from columbia"))
    assert (
        res.model_used == "reglas"
        and res.fallback_used
        and res.motivo_respaldo is R.TIEMPO_AGOTADO
    )


# ───────── /corrector (Anexo A): cada señal → respaldo con motivo ─────────

OK_OUT = {"frase_corregida": "She goes to school every day with my friends.", "veredicto": "con_errores",
          "errores": [{"categoria": "gramatica", "original": "go", "sugerencia": "goes", "explicacion": "Tercera persona."}],
          "traduccion": "Ella va a la escuela.", "alternativas_traduccion": [], "comentario": "Bien."}  # fmt: skip


def _out(**update: object) -> str:
    return json.dumps(OK_OUT | update)


def _corrector(replies: dict[str, object]) -> tuple[CorrectSentenceUseCase, Llm]:
    llm = Llm(replies)
    return CorrectSentenceUseCase(
        llm, router(table=RoutingTable(RouteSpec("base", ("respaldo",))))
    ), llm  # type: ignore[arg-type]


@pytest.mark.parametrize(
    ("failure", "reason"),
    [
        ("no es json", R.JSON_INVALIDO),
        (json.dumps({"veredicto": "correcta"}), R.VALIDACION),
        (
            _out(veredicto="correcta"),
            R.CONTRADICTORIA,
        ),  # «correcta» con errores marcados
        (_out(veredicto="con_errores", errores=[]), R.CONTRADICTORIA),
        (
            _out(frase_corregida="Ella va a la escuela todos los días con mis amigos."),
            R.IDIOMA_DISTINTO,
        ),
        (_err("tiempo_agotado"), R.TIEMPO_AGOTADO),
        (_err("error_ollama"), R.ERROR_OLLAMA),
        (_err("sin_ram"), R.SIN_RAM),
    ],
)
async def test_corrector_cada_senal_activa_el_respaldo(
    failure: object, reason: R
) -> None:
    uc, llm = _corrector({"base": failure, "respaldo": _out()})
    res = await uc.execute(CorrectorInput(texto=TEXT, idioma="en"))
    assert llm.calls == ["base", "base", "respaldo"]  # Principal + reintento → respaldo
    assert res.modelo == "respaldo" and res.respaldo and res.motivo_respaldo is reason


async def test_corrector_sin_respaldo_motivo_nulo() -> None:
    uc, _ = _corrector({"base": _out()})
    res = await uc.execute(CorrectorInput(texto=TEXT, idioma="en"))
    assert res.modelo == "base" and not res.respaldo and res.motivo_respaldo is None
    assert json.loads(res.model_dump_json())["motivo_respaldo"] is None


async def test_corrector_reintento_del_principal_no_es_respaldo() -> None:
    class Flaky(Llm):
        async def generate(self, prompt: str, **kw: object) -> str:
            self.calls.append(kw["model"])
            return "no es json" if len(self.calls) == 1 else _out()

    llm = Flaky({})
    res = await CorrectSentenceUseCase(llm, router()).execute(
        CorrectorInput(texto=TEXT, idioma="en")
    )  # type: ignore[arg-type]
    assert (
        llm.calls == ["base", "base"]
        and not res.respaldo
        and res.motivo_respaldo is None
    )


async def test_corrector_solo_reglas_lleva_el_motivo() -> None:
    uc, _ = _corrector({"base": _err("sin_ram"), "respaldo": _err("sin_ram")})
    res = await uc.execute(CorrectorInput(texto="i am from columbia", idioma="en"))
    assert (
        res.modelo == RULES_ONLY and res.respaldo and res.motivo_respaldo is R.SIN_RAM
    )


# ───────── Tutor ─────────


class DownLlm(FakeLLMClient):
    def __init__(self, reason: str) -> None:
        super().__init__()
        self.reason = reason

    async def generate(self, prompt: str, **kw: object) -> str:  # type: ignore[override]
        assert (
            kw.get("strict") is True
        )  # El tutor pide el modo estricto para conocer el motivo
        raise _err(self.reason)


@pytest.mark.parametrize("reason", [R.TIEMPO_AGOTADO, R.ERROR_OLLAMA, R.SIN_RAM])
async def test_tutor_sin_llm_devuelve_el_respaldo_con_motivo(reason: R) -> None:
    reply = await TutorAgent(DownLlm(reason.value), RAGRetriever(None)).reply(
        Conversation("c", "u"), "explícame el presente simple", "en"
    )
    # [2026-11-26]: sin modelo ni material → mensaje honesto (ya no el genérico «Revisa el concepto clave…»), con el motivo
    assert reply.fallback_reason is reason and not reply.text.startswith(LLM_UNAVAILABLE_TEXT) and "no pudo generar" in reply.text


async def test_tutor_motivo_en_la_respuesta_http_y_nulo_si_responde() -> None:
    req = ChatRequest(message="explícame el presente simple", language="en", level="A1")
    down = ChatWithAgentUseCase(
        InMemoryConversationRepository(),
        AgentFactory(
            {"tutor": TutorAgent(DownLlm("tiempo_agotado"), RAGRetriever(None))}
        ),
    )
    assert (await down.execute(req, "u1")).motivo_respaldo is R.TIEMPO_AGOTADO
    ok = ChatWithAgentUseCase(
        InMemoryConversationRepository(),
        AgentFactory(
            {"tutor": TutorAgent(FakeLLMClient(reply="Claro."), RAGRetriever(None))}
        ),
    )
    resp = await ok.execute(req, "u1")
    assert (
        resp.motivo_respaldo is None
        and json.loads(resp.model_dump_json())["motivo_respaldo"] is None
    )
