"""Pydantic response schemas."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class APIModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class HealthResponse(APIModel):
    status: str
    application: str
    model_ready: bool
    model_version: str | None = None
    checksum_verified: bool
    single_digit_only: bool = True
    model_error: str | None = None
    uptime_seconds: float = Field(ge=0.0)
    environment: str


class ModelInfoResponse(APIModel):
    project: str
    model_version: str
    model_file: str
    checksum: str
    checksum_verified: bool
    created_at_utc: str
    input_shape: list[int]
    classes: list[int]
    normalization: dict[str, Any]
    architecture: dict[str, Any]
    training_configuration: dict[str, Any]
    library_versions: dict[str, Any]
    single_digit_only: bool = True


class MetricsResponse(APIModel):
    test_loss: float
    accuracy: float
    macro_precision: float
    weighted_precision: float
    macro_recall: float
    weighted_recall: float
    macro_f1: float
    weighted_f1: float
    classification_report: dict[str, Any]


class ConfusionMatrixResponse(APIModel):
    labels: list[int]
    matrix: list[list[int]]


class TrainingHistoryEntry(APIModel):
    epoch: int
    accuracy: float
    loss: float
    val_accuracy: float
    val_loss: float
    learning_rate: float


class TrainingHistoryResponse(APIModel):
    history: list[TrainingHistoryEntry]


class ClassPerformance(APIModel):
    digit: int
    precision: float
    recall: float
    f1_score: float
    support: int


class PerformanceSummary(APIModel):
    precision: float
    recall: float
    f1_score: float
    support: int


class ClassPerformanceResponse(APIModel):
    classes: list[ClassPerformance]
    accuracy: float
    macro_average: PerformanceSummary
    weighted_average: PerformanceSummary


class TopPrediction(APIModel):
    digit: int
    confidence: float


class UncertaintyInfo(APIModel):
    confidence_is_model_score: bool = True
    notice: str
    top_prediction_margin: float


class PredictionResponse(APIModel):
    predicted_digit: int
    confidence: float
    probability_distribution: dict[str, float]
    top_three: list[TopPrediction]
    model_version: str
    inference_time_ms: float = Field(ge=0.0)
    uncertainty: UncertaintyInfo
    single_digit_only: bool = True
