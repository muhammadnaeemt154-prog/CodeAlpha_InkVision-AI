"""Inference API and command-line interface for InkVision AI."""

from __future__ import annotations

import argparse
import json
import threading
from pathlib import Path

import numpy as np
from PIL import Image
import onnxruntime as ort

if __package__:
    from .preprocessing import preprocess_image
else:
    from preprocessing import preprocess_image


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MODEL_PATH = PROJECT_ROOT / "ml" / "artifacts" / "inkvision_mnist.onnx"


class DigitPredictor:
    """Load an ONNX model and produce digit predictions."""

    def __init__(self, model_path: str | Path = DEFAULT_MODEL_PATH) -> None:
        self.model_path = Path(model_path)

        if not self.model_path.is_file():
            raise FileNotFoundError(
                f"model artifact not found: {self.model_path}"
            )

        self.model = ort.InferenceSession(
            str(self.model_path),
            providers=["CPUExecutionProvider"]
        )

        self.input_name = self.model.get_inputs()[0].name
        self._prediction_lock = threading.Lock()

        output_shape = tuple(self.model.get_outputs()[0].shape)

        if output_shape[-1] != 10:
            raise ValueError(
                f"expected a 10-class model, found output shape {output_shape}"
            )

    def predict(
        self,
        source: str | Path | Image.Image,
        *,
        polarity: str = "auto",
        max_pixels: int = 20_000_000,
        max_file_bytes: int = 20 * 1024 * 1024,
        blank_threshold: float = 0.01,
    ) -> dict[str, object]:

        processed = preprocess_image(
            source,
            polarity=polarity,
            max_pixels=max_pixels,
            max_file_bytes=max_file_bytes,
            blank_threshold=blank_threshold,
        )

        with self._prediction_lock:
            probabilities = np.asarray(
                self.model.run(
                    None,
                    {self.input_name: processed[np.newaxis, ...]}
                )[0][0],
                dtype=np.float64,
            )

        if probabilities.shape != (10,) or not np.all(np.isfinite(probabilities)):
            raise ValueError("model returned invalid probability scores")

        if not np.isclose(float(np.sum(probabilities)), 1.0, atol=1e-5):
            raise ValueError("model returned invalid probability distribution")

        top_indices = np.argsort(probabilities)[::-1][:3]
        predicted_digit = int(np.argmax(probabilities))

        return {
            "predicted_digit": predicted_digit,
            "confidence": float(probabilities[predicted_digit]),
            "probability_scores": {
                str(digit): float(probabilities[digit])
                for digit in range(10)
            },
            "top_three": [
                {
                    "digit": int(digit),
                    "confidence": float(probabilities[digit]),
                }
                for digit in top_indices
            ],
        }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Predict a handwritten digit from a PNG or JPEG image."
    )

    parser.add_argument("image", help="Path to a PNG or JPEG image")
    parser.add_argument("--model", default=str(DEFAULT_MODEL_PATH))

    parser.add_argument(
        "--polarity",
        choices=["auto", "dark-on-light", "light-on-dark"],
        default="auto",
    )

    args = parser.parse_args()

    predictor = DigitPredictor(args.model)

    print(json.dumps(
        predictor.predict(args.image, polarity=args.polarity),
        indent=2
    ))


if __name__ == "__main__":
    main()