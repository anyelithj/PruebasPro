"""Tests Writing con rúbrica MCER (2026-11-22): validación de la salida del LLM y caso de uso con LLM falso.

[Patrón]: AAA + Test Double (LLM en memoria, sin Ollama).
"""

import json

import pytest

from src.modules.grading.application.schemas.writing_rubric import WritingRubricRequest
from src.modules.grading.application.use_cases.score_writing import ScoreWritingUseCase
from src.modules.grading.domain.writing_rubric import cap_task, parse_rubric, percent

TEXT = "Dear Ana, I am writing to tell you about my holidays. We went to the beach and it was amazing."
KEYS = ["task", "accuracy"]


def test_nota_sin_evidencia_real_se_descarta():
    raw = {"criteria": [
        {"key": "task", "score": 4, "evidence": "we went to the beach", "comment_es": "Cumple."},  # Cita real (sin mayúsculas)
        {"key": "accuracy", "score": 5, "evidence": "I have been to Paris", "comment_es": "Inventada"},  # No está en el texto
    ]}
    out = parse_rubric(raw, KEYS, TEXT)
    assert (out[0].score, out[1].score) == (4, None)
    assert percent(out) is None  # Falta una nota → decide el docente


def test_nota_fuera_de_rango_o_booleana_no_vale_y_llm_caido_da_todo_none():
    raw = {"criteria": [{"key": "task", "score": 7, "evidence": "Dear Ana"}, {"key": "accuracy", "score": True, "evidence": "Dear Ana"}]}
    assert [s.score for s in parse_rubric(raw, KEYS, TEXT)] == [None, None]
    assert [s.score for s in parse_rubric(None, KEYS, TEXT)] == [None, None]


def test_texto_corto_limita_la_tarea_a_2_y_porcentaje():
    out = parse_rubric({"criteria": [{"key": "task", "score": 5, "evidence": "Dear Ana"}, {"key": "accuracy", "score": 3, "evidence": "Dear Ana"}]}, KEYS, TEXT)
    capped = cap_task(out, words=10, min_words=80)
    assert capped[0].score == 2
    assert percent(capped) == 50.0  # (2 + 3) / 10


class FakeLLM:
    model = "qwen2.5:3b"

    def __init__(self, reply: str | Exception) -> None:
        self.reply = reply

    async def generate(self, *_args, **_kwargs) -> str:
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def request() -> WritingRubricRequest:
    return WritingRubricRequest(
        text=TEXT, task="Write an email about your holidays", language="en", level="A2", min_words=10,
        criteria=[{"key": k, "name_es": k, "descriptor_es": "descriptor"} for k in KEYS],
    )


@pytest.mark.asyncio
async def test_caso_de_uso_con_llm_y_sin_llm():
    reply = json.dumps({"criteria": [{"key": "task", "score": 5, "evidence": "Dear Ana", "comment_es": "Bien"}, {"key": "accuracy", "score": 4, "evidence": "it was amazing", "comment_es": "Ok"}]})
    ok = await ScoreWritingUseCase(FakeLLM(reply)).execute(request())
    assert (ok.percent, ok.model, ok.words) == (90.0, "qwen2.5:3b", 20)
    down = await ScoreWritingUseCase(FakeLLM(RuntimeError("ollama caído"))).execute(request())
    assert down.model == "unavailable" and down.percent is None
