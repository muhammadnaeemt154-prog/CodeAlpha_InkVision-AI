from __future__ import annotations

import io
import json
import logging
from pathlib import Path

import pytest
from PIL import Image
from fastapi.testclient import TestClient
from tensorflow import keras

from backend.config import Settings
from backend.core.exceptions import ModelLoadingError
from backend.main import create_app
from backend.services.model_loader import ModelLoadingService


@pytest.fixture(scope="module")
def client() -> TestClient:
    app = create_app()
    with TestClient(app) as test_client:
        yield test_client


def _png_bytes(image: Image.Image) -> bytes:
    stream = io.BytesIO()
    image.save(stream, format="PNG")
    return stream.getvalue()


def _exact_size_png(size: int) -> bytes:
    png = _png_bytes(Image.new("L", (28, 28), 255))
    return png + b"\0" * (size - len(png))


def _mnist_png_bytes() -> bytes:
    (_, _), (x_test, _) = keras.datasets.mnist.load_data()
    return _png_bytes(Image.fromarray(x_test[0]))


def test_health_and_model_readiness(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ready"
    assert body["model_ready"] is True
    assert body["checksum_verified"] is True
    assert body["single_digit_only"] is True
    assert body["uptime_seconds"] >= 0.0
    assert body["environment"] == "development"


def test_model_info(client: TestClient) -> None:
    response = client.get("/api/model/info")
    assert response.status_code == 200
    body = response.json()
    assert body["model_file"] == "inkvision_mnist.keras"
    assert body["checksum_verified"] is True
    assert body["input_shape"] == [28, 28, 1]
    assert body["classes"] == list(range(10))
    metadata = json.loads(
        Path("ml/artifacts/model_metadata.json").read_text(encoding="utf-8")
    )
    assert body["checksum"] == metadata["sha256"]
    assert body["architecture"] == metadata["architecture"]
    assert [
        layer["class_name"] for layer in body["architecture"]["layers"]
    ] == [
        "InputLayer",
        "Conv2D",
        "BatchNormalization",
        "Conv2D",
        "BatchNormalization",
        "MaxPooling2D",
        "Dropout",
        "Conv2D",
        "BatchNormalization",
        "Conv2D",
        "BatchNormalization",
        "MaxPooling2D",
        "Dropout",
        "Flatten",
        "Dense",
        "BatchNormalization",
        "Dropout",
        "Dense",
    ]


def test_actual_trained_model_prediction(client: TestClient) -> None:
    response = client.post(
        "/api/predict",
        files={"file": ("digit.png", _mnist_png_bytes(), "image/png")},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["predicted_digit"] in range(10)
    assert body["confidence"] >= 0.0
    assert body["model_version"] == "inkvision_mnist.keras"
    assert body["inference_time_ms"] >= 0.0
    assert body["single_digit_only"] is True
    assert body["uncertainty"]["confidence_is_model_score"] is True
    assert "not a guaranteed" in body["uncertainty"]["notice"]

    probabilities = body["probability_distribution"]
    assert set(probabilities) == {str(digit) for digit in range(10)}
    assert abs(sum(probabilities.values()) - 1.0) < 1e-5
    assert len(body["top_three"]) == 3
    assert len({item["digit"] for item in body["top_three"]}) == 3


def test_blank_image_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/predict",
        files={"file": ("blank.png", _png_bytes(Image.new("L", (28, 28), 255)), "image/png")},
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_image"


def test_corrupted_image_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/predict",
        files={"file": ("bad.png", b"not an image", "image/png")},
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_image"


def test_uploaded_content_is_not_logged(
    client: TestClient,
    caplog: pytest.LogCaptureFixture,
) -> None:
    marker = "PRIVATE_UPLOAD_MARKER_8d31"
    caplog.set_level(logging.INFO)
    response = client.post(
        "/api/predict",
        files={"file": ("private.png", marker.encode(), "image/png")},
    )
    assert response.status_code == 400
    assert marker not in caplog.text


def test_unsupported_actual_format_rejected(client: TestClient) -> None:
    stream = io.BytesIO()
    Image.new("L", (28, 28), 0).save(stream, format="GIF")
    response = client.post(
        "/api/predict",
        files={"file": ("fake.png", stream.getvalue(), "image/png")},
    )
    assert response.status_code == 415
    assert response.json()["error"]["code"] == "unsupported_image"


def test_oversized_upload_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/predict",
        files={"file": ("large.png", b"x" * (5 * 1024 * 1024 + 1), "image/png")},
    )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "payload_too_large"


def test_exact_5mb_upload_is_not_rejected_by_multipart_overhead(
    client: TestClient,
) -> None:
    exact_size = 5 * 1024 * 1024
    response = client.post(
        "/api/predict",
        files={
            "file": (
                "exact.png",
                _exact_size_png(exact_size),
                "image/png",
            )
        },
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_image"


def test_missing_upload_rejected(client: TestClient) -> None:
    response = client.post("/api/predict")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


def test_evaluation_metrics(client: TestClient) -> None:
    response = client.get("/api/model/metrics")
    assert response.status_code == 200
    body = response.json()
    assert body["accuracy"] == pytest.approx(0.9906)
    assert body["test_loss"] == pytest.approx(0.02651149593293667)
    assert body["macro_precision"] == pytest.approx(0.9906802012205531)
    assert body["macro_recall"] == pytest.approx(0.9905059926529514)
    assert body["macro_f1"] == pytest.approx(0.9905796962574561)
    assert body["weighted_precision"] == pytest.approx(0.9906147188442159)
    assert body["weighted_recall"] == pytest.approx(0.9906)
    assert body["weighted_f1"] == pytest.approx(0.9905939099092291)


def test_confusion_matrix(client: TestClient) -> None:
    response = client.get("/api/model/confusion-matrix")
    assert response.status_code == 200
    body = response.json()
    assert body["labels"] == list(range(10))
    assert sum(sum(row) for row in body["matrix"]) == 10000


def test_training_history(client: TestClient) -> None:
    response = client.get("/api/model/training-history")
    assert response.status_code == 200
    history = response.json()["history"]
    assert len(history) == 3
    assert [entry["epoch"] for entry in history] == [1, 2, 3]


def test_class_performance(client: TestClient) -> None:
    response = client.get("/api/model/class-performance")
    assert response.status_code == 200
    body = response.json()
    assert len(body["classes"]) == 10
    assert body["accuracy"] == pytest.approx(0.9906)
    assert body["macro_average"]["f1_score"] == pytest.approx(
        0.9905796962574561
    )


def test_model_loading_failure_is_degraded() -> None:
    settings = Settings.from_environment()
    loader = ModelLoadingService(
        Path("missing-model.keras"),
        settings.metadata_path,
        settings.checksum_path,
    )
    with pytest.raises(ModelLoadingError):
        loader.load()

    app = create_app(settings=settings, model_loader=loader)
    with TestClient(app) as failing_client:
        response = failing_client.get("/api/health")
        assert response.status_code == 503
        assert response.json()["model_ready"] is False
