# InkVision AI Machine Learning Module

## Training

Run the complete MNIST training pipeline from the project root:

```powershell
.venv\Scripts\python.exe ml\train.py --epochs 30 --batch-size 128
```

The pipeline:

- Loads the official 60,000 training and 10,000 test MNIST images.
- Creates a reproducible, stratified 90/10 split of the training data.
- Keeps the official test set separate for final evaluation.
- Trains a CPU-efficient CNN with Adam, early stopping, learning-rate reduction,
  and validation-accuracy model checkpointing.
- Writes the best native Keras model to `ml/artifacts/inkvision_mnist.keras`.
- Writes machine-readable reports to `ml/reports`.
- Writes high-resolution plots to `ml/plots`.
- Writes model metadata and a SHA-256 checksum alongside the model.

The official test set is never used for training or model selection.

## Inference

Use the reusable API:

```python
from ml.inference import DigitPredictor

predictor = DigitPredictor()
result = predictor.predict("digit.png", polarity="auto")
```

The predictor also accepts an already-open Pillow `Image.Image`, which is used
by the FastAPI backend to validate actual uploaded image content without
writing files to disk. Shared model inference is serialized with a lock.

The result contains `predicted_digit`, `confidence`, probability scores for
classes 0-9, and the top three predictions.

For command-line inference:

```powershell
.venv\Scripts\python.exe ml\inference.py digit.png --polarity auto
```

Supported polarity values are `auto`, `dark-on-light`, and `light-on-dark`.
The preprocessor accepts PNG/JPEG inputs, rejects invalid, blank, oversized,
and unsupported images, converts to grayscale, preserves aspect ratio,
crochets foreground, centers the digit, and normalizes to 28 x 28 x 1.

The preprocessing also trims a broad uniform border, rejects low-contrast
input, and rejects reliably separated large foreground components as a
multiple-digit heuristic. It does not guarantee perfect rejection of letters,
multiple digits, noisy artwork, or other unsupported input.

The predictor validates that the model output is a finite 10-value
distribution summing to one before returning probabilities.
