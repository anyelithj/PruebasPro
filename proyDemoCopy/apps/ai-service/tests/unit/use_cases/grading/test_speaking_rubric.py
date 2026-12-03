"""Tests Speaking (2026-11-22 · Fase 3): fluidez por regla, % provisional sin criterios del docente y caso de uso con dobles.

[Patrón]: AAA + Test Doubles (transcriptor y LLM en memoria, sin faster-whisper ni Ollama).
"""

import json

import pytest

from src.modules.grading.application.schemas.speaking_rubric import SpeakingMeta
from src.modules.grading.application.use_cases.score_speaking import ScoreSpeakingUseCase
from src.modules.grading.domain.speaking_rubric import fluency_score, partial_percent
from src.modules.grading.domain.writing_rubric import CriterionScore
from src.modules.speech.domain.fluency_metrics import FluencyMetrics, compute_fluency
from src.modules.speech.domain.interfaces.speech_to_text import Transcript, WordStamp
from src.shared.exceptions.custom_errors import ValidationDomainError


def metrics(wpm: float, pauses: int, seconds: float) -> FluencyMetrics:
    return FluencyMetrics(0.0, seconds, pauses, seconds, int(wpm * seconds / 60), wpm, (), 0.0)


def test_fluidez_por_velocidad_y_pausas():
    assert fluency_score(metrics(120, 1, 60), target_wpm=120, max_pauses_per_min=6).score == 5
    assert fluency_score(metrics(60, 1, 60), target_wpm=120, max_pauses_per_min=6).score == 2  # round(2.5) = 2 (redondeo bancario)
    assert fluency_score(metrics(120, 12, 60), target_wpm=120, max_pauses_per_min=6).score == 4  # Demasiadas pausas → −1


def test_porcentaje_provisional_excluye_al_docente():
    s = [CriterionScore("fluency", 4, "x", ""), CriterionScore("range", 3, "x", ""), CriterionScore("pronunciation", None, "", "")]
    assert partial_percent(s, {"pronunciation"}) == 70.0
    assert partial_percent([CriterionScore("range", None, "", "")], set()) is None


def stamps(text: str, step: float = 0.4) -> tuple[WordStamp, ...]:
    return tuple(WordStamp(w, round(i * step, 2), round(i * step + 0.3, 2)) for i, w in enumerate(text.split()))


class FakeSTT:
    model = "fake"

    def __init__(self, text: str) -> None:
        self.words = stamps(text)

    async def transcribe(self, _audio: bytes, _lang: str | None) -> Transcript:
        end = self.words[-1].end if self.words else 0.0
        return Transcript(text=" ".join(w.word for w in self.words), language="en", duration=end, words=self.words)


class FakeLLM:
    model = "qwen2.5:3b"

    async def generate(self, *_a, **_k) -> str:
        return json.dumps({"criteria": [{"key": "range", "score": 4, "evidence": "my favourite city", "comment_es": "Buen léxico"}]})


def meta(**over) -> SpeakingMeta:
    base = dict(task="Describe your favourite city", language="en", level="B1", target_wpm=110, max_pauses_per_min=8, min_seconds=5,
                criteria=[{"key": k, "name_es": k, "descriptor_es": "d"} for k in ("fluency", "range", "pronunciation")], teacher_only=["pronunciation"])
    return SpeakingMeta(**{**base, **over})


SPEECH = "my favourite city is Lisbon because the streets are full of light and music every single day of the year"


@pytest.mark.asyncio
async def test_caso_de_uso_transcribe_mide_y_propone():
    r = await ScoreSpeakingUseCase(FakeSTT(SPEECH), FakeLLM(), 10_000_000).execute(b"audio", meta())
    keys = {c.key: c for c in r.criteria}
    assert keys["range"].score == 4 and keys["pronunciation"].score is None and keys["fluency"].score is not None
    assert r.percent is not None and r.model == "qwen2.5:3b" and r.metrics["words_per_minute"] > 0


@pytest.mark.asyncio
async def test_grabacion_sin_voz_o_corta_no_se_puntua():
    with pytest.raises(ValidationDomainError, match="No se reconoció voz"):
        await ScoreSpeakingUseCase(FakeSTT(""), FakeLLM(), 10_000_000).execute(b"audio", meta())
    with pytest.raises(ValidationDomainError, match="Habla al menos"):
        await ScoreSpeakingUseCase(FakeSTT("hello there"), FakeLLM(), 10_000_000).execute(b"audio", meta(min_seconds=30))


def test_compute_fluency_se_reutiliza_tal_cual():
    assert compute_fluency(stamps(SPEECH)).words_produced == len(SPEECH.split())
