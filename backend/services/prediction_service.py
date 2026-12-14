"""Prediction request validation and inference orchestration."""

from __future__ import annotations

import io
import time
import warnings
from typing import Any

from PIL import Image, UnidentifiedImageError

from backend.core.exceptions import (
    InvalidImageError,
    UnsupportedImageError,
)
from backend.services.model_loader import LoadedModel
from ml.preprocessing import ImagePreprocessingError


class PredictionService:
    def __init__(self, loaded_model: LoadedModel, max_decoded_pixels: int) -> None:
        self.predictor = loaded_model.predictor
        self.model_version = loaded_model.model_version
        self.max_decoded_pixels = max_decoded_pixels

    def predict_bytes(self, contents: bytes) -> dict[str, Any]:
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                with Image.open(io.BytesIO(contents)) as opened:
                    opened.load()
                    image_format = opened.format
                    if image_format not in {"PNG", "JPEG"}:
                        raise UnsupportedImageError()
                    if opened.width * opened.height > self.max_decoded_pixels:
                        raise InvalidImageError()
                    image = opened.copy()
        except UnsupportedImageError:
            raise
        except InvalidImageError:
            raise
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
            raise InvalidImageError() from exc
        except Image.DecompressionBombWarning as exc:
            raise InvalidImageError() from exc

        started = time.perf_counter_ns()
        try:
            result = self.predictor.predict(image, polarity="auto")
        except ImagePreprocessingError as exc:
            raise InvalidImageError() from exc
        elapsed_ms = (time.perf_counter_ns() - started) / 1_000_000

        probabilities = result["probability_scores"]
        if not isinstance(probabilities, dict):
            raise ValueError("probability scores are missing")
        top_three = result["top_three"]
        if not isinstance(top_three, list):
            raise ValueError("top-three predictions are missing")

        return {
            "predicted_digit": result["predicted_digit"],
            "confidence": result["confidence"],
            "probability_distribution": probabilities,
            "top_three": top_three,
            "model_version": self.model_version,
            "inference_time_ms": float(elapsed_ms),
            "uncertainty": {
                "confidence_is_model_score": True,
                "notice": (
                    "Confidence is a softmax model score, not a guaranteed "
                    "probability of correctness."
                ),
                "top_prediction_margin": float(
                    top_three[0]["confidence"] - top_three[1]["confidence"]
                ),
            },
            "single_digit_only": True,
        }
