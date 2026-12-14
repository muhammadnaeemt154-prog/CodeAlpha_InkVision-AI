"""FastAPI API routes."""

from __future__ import annotations

import time

from fastapi import APIRouter, File, Request, Response, UploadFile
from starlette.concurrency import run_in_threadpool

from backend.api.schemas import (
    ClassPerformanceResponse,
    ConfusionMatrixResponse,
    HealthResponse,
    MetricsResponse,
    ModelInfoResponse,
    PredictionResponse,
    TrainingHistoryResponse,
)
from backend.core.exceptions import (
    ModelUnavailableError,
    PayloadTooLargeError,
)


router = APIRouter(prefix="/api")


@router.get("/health", response_model=HealthResponse)
async def health(request: Request, response: Response) -> HealthResponse:
    loaded_model = request.app.state.loaded_model
    model_ready = loaded_model is not None
    if not model_ready:
        response.status_code = 503
    return HealthResponse(
        status="ready" if model_ready else "degraded",
        application="InkVision AI",
        model_ready=model_ready,
        model_version=(
            loaded_model.model_version if loaded_model is not None else None
        ),
        checksum_verified=model_ready,
        single_digit_only=True,
        model_error=None if model_ready else "model unavailable",
        uptime_seconds=max(
            0.0,
            time.monotonic() - request.app.state.started_at_monotonic,
        ),
        environment=request.app.state.settings.environment,
    )


@router.get("/model/info", response_model=ModelInfoResponse)
async def model_info(request: Request) -> ModelInfoResponse:
    loaded_model = request.app.state.loaded_model
    if loaded_model is None:
        raise ModelUnavailableError()
    metadata = loaded_model.metadata
    return ModelInfoResponse(
        project=metadata["project"],
        model_version=loaded_model.model_version,
        model_file=metadata["model_file"],
        checksum=loaded_model.checksum,
        checksum_verified=True,
        created_at_utc=metadata["created_at_utc"],
        input_shape=metadata["input_shape"],
        classes=metadata["classes"],
        normalization=metadata["normalization"],
        architecture=metadata["architecture"],
        training_configuration=metadata["training_configuration"],
        library_versions=metadata["library_versions"],
        single_digit_only=True,
    )


@router.post("/predict", response_model=PredictionResponse)
async def predict(
    request: Request,
    file: UploadFile = File(...),
) -> PredictionResponse:
    loaded_model = request.app.state.loaded_model
    prediction_service = request.app.state.prediction_service
    if loaded_model is None or prediction_service is None:
        raise ModelUnavailableError()

    settings = request.app.state.settings
    contents = await file.read(settings.max_upload_bytes + 1)
    await file.close()
    if len(contents) > settings.max_upload_bytes:
        raise PayloadTooLargeError()

    result = await run_in_threadpool(
        prediction_service.predict_bytes,
        contents,
    )
    return PredictionResponse(**result)


@router.get("/model/metrics", response_model=MetricsResponse)
async def model_metrics(request: Request) -> MetricsResponse:
    report_service = request.app.state.report_service
    return MetricsResponse(**report_service.get_metrics())


@router.get(
    "/model/confusion-matrix",
    response_model=ConfusionMatrixResponse,
)
async def confusion_matrix(request: Request) -> ConfusionMatrixResponse:
    report_service = request.app.state.report_service
    return ConfusionMatrixResponse(**report_service.get_confusion_matrix())


@router.get(
    "/model/training-history",
    response_model=TrainingHistoryResponse,
)
async def training_history(request: Request) -> TrainingHistoryResponse:
    report_service = request.app.state.report_service
    return TrainingHistoryResponse(**report_service.get_training_history())


@router.get(
    "/model/class-performance",
    response_model=ClassPerformanceResponse,
)
async def class_performance(request: Request) -> ClassPerformanceResponse:
    report_service = request.app.state.report_service
    return ClassPerformanceResponse(**report_service.get_class_performance())
