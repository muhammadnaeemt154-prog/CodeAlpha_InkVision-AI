"""Verified model artifact loading."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from ml.inference import DigitPredictor

from backend.core.exceptions import ModelLoadingError


@dataclass(frozen=True)
class LoadedModel:
    predictor: DigitPredictor
    metadata: dict[str, Any]
    model_version: str
    checksum: str


class ModelLoadingService:
    def __init__(
        self,
        model_path: Path,
        metadata_path: Path,
        checksum_path: Path,
    ) -> None:
        self.model_path = model_path
        self.metadata_path = metadata_path
        self.checksum_path = checksum_path

    def load(self) -> LoadedModel:
        try:
            if not self.model_path.is_file():
                raise ModelLoadingError("model artifact is missing")
            if not self.metadata_path.is_file():
                raise ModelLoadingError("model metadata is missing")
            if not self.checksum_path.is_file():
                raise ModelLoadingError("model checksum is missing")

            checksum = self.checksum_path.read_text(encoding="utf-8").split()[0]
            actual_checksum = hashlib.sha256(
                self.model_path.read_bytes()
            ).hexdigest()
            if checksum != actual_checksum:
                raise ModelLoadingError("model checksum mismatch")

            metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
            if not isinstance(metadata, dict):
                raise ModelLoadingError("model metadata is invalid")
            if metadata.get("sha256") != checksum:
                raise ModelLoadingError("metadata checksum mismatch")
            if metadata.get("model_file") != self.model_path.name:
                raise ModelLoadingError("metadata model file mismatch")
            if metadata.get("classes") != list(range(10)):
                raise ModelLoadingError("unsupported model classes")
            if metadata.get("input_shape") != [28, 28, 1]:
                raise ModelLoadingError("unsupported model input shape")

            try:
                predictor = DigitPredictor(self.model_path)
            except Exception as exc:
                raise ModelLoadingError("model initialization failed") from exc
            model_version = str(metadata["model_file"])
            return LoadedModel(
                predictor=predictor,
                metadata=metadata,
                model_version=model_version,
                checksum=checksum,
            )
        except ModelLoadingError:
            raise
        except (
            OSError,
            json.JSONDecodeError,
            KeyError,
            IndexError,
            AttributeError,
            ImportError,
            RuntimeError,
            TypeError,
            ValueError,
        ) as exc:
            raise ModelLoadingError("model artifact could not be loaded") from exc
