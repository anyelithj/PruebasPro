"""Router del modulo Grading.

[Patron]: Controller (MVC) + Facade.
[Principio]: SRP — traduce HTTP a Use Case.
[Paradigma]: Funcional + asincrono.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from pydantic import ValidationError

from src.modules.grading.application.schemas.grading_request import GradingRequest
from src.modules.grading.application.schemas.grading_response import GradingResponse
from src.modules.grading.application.use_cases.batch_grade import BatchGradeUseCase
from src.modules.grading.application.use_cases.grade_answer import GradeAnswerUseCase
from src.modules.feedback.infrastructure.clients.ollama_client import OllamaClient
from src.modules.grading.application.schemas.evaluate_request import EvaluateRequest
from src.modules.grading.application.schemas.evaluate_response import EvaluateResponse
from src.modules.grading.application.use_cases.evaluate_attempt import EvaluateAttemptUseCase
from src.modules.grading.infrastructure.evaluators.fill_blank_evaluator import FillBlankEvaluator
from src.modules.grading.infrastructure.evaluators.mark_errors_evaluator import MarkErrorsEvaluator
from src.modules.grading.infrastructure.evaluators.open_answer_evaluator import OpenAnswerEvaluator
from src.modules.grading.infrastructure.evaluators.order_evaluator import OrderEvaluator
from src.modules.grading.infrastructure.models.model_factory import (
    ModelFactory,
    get_model_factory,
    get_similarity,
)
from src.modules.grading.application.schemas.writing_rubric import WritingRubricRequest, WritingRubricResponse
from src.modules.grading.application.use_cases.score_writing import ScoreWritingUseCase
from src.modules.grading.application.schemas.speaking_rubric import SpeakingMeta, SpeakingRubricResponse
from src.modules.grading.application.use_cases.score_speaking import ScoreSpeakingUseCase
from src.shared.clients.whisper_transcriber import WhisperTranscriber, get_speech_to_text
from src.shared.config.settings import get_settings
from src.shared.dependencies.auth_deps import CurrentUserDep
from src.shared.exceptions.custom_errors import ValidationDomainError

router = APIRouter(prefix="/grading", tags=["grading"])


def get_grade_use_case(
    factory: Annotated[ModelFactory, Depends(get_model_factory)],
) -> GradeAnswerUseCase:
    return GradeAnswerUseCase(factory)


def get_batch_use_case(
    grade_one: Annotated[GradeAnswerUseCase, Depends(get_grade_use_case)],
) -> BatchGradeUseCase:
    return BatchGradeUseCase(grade_one)


@router.get("/health", summary="Module health probe")
async def health() -> dict[str, str]:
    return {"module": "grading", "status": "ready"}


@router.post(
    "/grade",
    status_code=status.HTTP_200_OK,
    response_model=GradingResponse,
    summary="Califica una respuesta segun su tipo (Strategy)",
)
async def grade_answer(
    payload: GradingRequest,
    user: CurrentUserDep,
    use_case: Annotated[GradeAnswerUseCase, Depends(get_grade_use_case)],
) -> GradingResponse:
    return await use_case.execute(payload, user.id)


@router.post(
    "/batch",
    status_code=status.HTTP_200_OK,
    response_model=list[GradingResponse],
    summary="Califica un lote (concurrente)",
)
async def batch_grade(
    payload: list[GradingRequest],
    user: CurrentUserDep,
    use_case: Annotated[BatchGradeUseCase, Depends(get_batch_use_case)],
) -> list[GradingResponse]:
    return await use_case.execute(payload, user.id)


# [Sprint 8.13 · RF-112]: evaluador por tipo de ítem (Strategy) — determinístico primero, semántico y LLM solo para explicar
def get_evaluate_use_case() -> EvaluateAttemptUseCase:
    deterministic = FillBlankEvaluator()
    return EvaluateAttemptUseCase(
        {
            "multiple_choice": deterministic,
            "fill_blank": deterministic,
            "match_pairs": deterministic,
            "drag_order": OrderEvaluator(),
            "mark_errors": MarkErrorsEvaluator(),
            "open_answer": OpenAnswerEvaluator(get_similarity(), OllamaClient()),
        }
    )


@router.post("/practice", summary="Evaluar un ítem de práctica: errores con tipo y posición, respuesta correcta y consejo")
async def evaluate_practice(
    payload: EvaluateRequest,
    _user: CurrentUserDep,
    use_case: Annotated[EvaluateAttemptUseCase, Depends(get_evaluate_use_case)],
) -> EvaluateResponse:
    return await use_case.execute(payload)


# [2026-11-22 · Evaluación por destrezas · Fase 2]: Writing con rúbrica MCER — el LLM propio PROPONE (con evidencia citada) y NestJS lo guarda como provisional
def get_score_writing_use_case() -> ScoreWritingUseCase:
    return ScoreWritingUseCase(OllamaClient())


@router.post("/writing-rubric", summary="Rúbrica MCER de una redacción: nota 0–5 por criterio con evidencia citada (propuesta)")
async def writing_rubric(
    payload: WritingRubricRequest,
    _user: CurrentUserDep,
    use_case: Annotated[ScoreWritingUseCase, Depends(get_score_writing_use_case)],
) -> WritingRubricResponse:
    return await use_case.execute(payload)


# [2026-11-22 · Fase 3]: Speaking — multipart (audio + metadatos JSON) → transcripción, fluidez medida y rúbrica propuesta por el LLM propio (el audio no se guarda)
@router.post("/speaking-rubric", summary="Respuesta oral: transcripción, métricas de fluidez y rúbrica MCER propuesta (multipart)")
async def speaking_rubric(
    _user: CurrentUserDep,
    stt: Annotated[WhisperTranscriber, Depends(get_speech_to_text)],
    file: Annotated[UploadFile, File(description="Grabación del alumno")],
    meta: Annotated[str, Form(description="SpeakingMeta en JSON")],
) -> SpeakingRubricResponse:
    try:  # [Frontera]: multipart solo trae texto → se valida con el schema Pydantic
        parsed = SpeakingMeta.model_validate_json(meta)
    except ValidationError as exc:
        raise ValidationDomainError(f"Metadatos no válidos: {exc}") from exc
    max_bytes = get_settings().alignment_max_upload_mb * 1024 * 1024  # Mismo tope que las demás subidas de audio
    audio = await file.read(max_bytes + 1)
    return await ScoreSpeakingUseCase(stt, OllamaClient(), max_bytes).execute(audio, parsed)
