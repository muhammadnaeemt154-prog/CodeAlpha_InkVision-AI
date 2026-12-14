# InkVision AI FastAPI Backend

The backend exposes the existing trained MNIST CNN through a secure, modular
FastAPI application. It reuses `ml.inference.DigitPredictor` and does not
duplicate preprocessing or model inference logic.

## Architecture

- `backend/main.py` creates the application, configures CORS/logging, loads the
  model once during startup, and installs sanitized exception handlers.
- `backend/api/router.py` contains the REST routes.
- `backend/api/schemas.py` contains Pydantic response schemas.
- `backend/config.py` reads deployment configuration from environment variables.
- `backend/services/model_loader.py` verifies the model checksum and metadata
  before loading the native Keras artifact.
- `backend/services/prediction_service.py` validates actual PNG/JPEG content,
  invokes the existing ML predictor, and measures inference latency.
- `backend/services/report_service.py` reads generated JSON/CSV reports without
  modifying them.
- `backend/core/` contains exception and structured logging helpers.

The model is loaded once per application process. Inference uses a lock to
prevent concurrent calls from sharing mutable Keras state unsafely.

## Local startup

From the project root:

```powershell
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Swagger UI is available at:

```text
http://127.0.0.1:8000/docs
```

The application starts in a degraded state if the model cannot be verified or
loaded. Health reports the degraded state and prediction endpoints return
`503`.

## Environment configuration

Copy `.env.example` to `.env` when using a process manager that loads it.
The application itself reads environment variables directly.

| Variable | Default | Purpose |
|---|---|---|
| `INKVISION_ENV` | `development` | Runtime environment label |
| `INKVISION_LOG_LEVEL` | `INFO` | Structured logging level |
| `INKVISION_CORS_ORIGINS` | Localhost ports 5173/3000 | Comma-separated explicit origins |
| `INKVISION_MAX_UPLOAD_BYTES` | `5242880` | Maximum upload size, 5 MB |
| `INKVISION_MAX_DECODED_PIXELS` | `12000000` | Maximum decoded pixel count |
| `INKVISION_RATE_LIMIT_ENABLED` | `true` | Enable per-process prediction throttling |
| `INKVISION_RATE_LIMIT_REQUESTS` | `30` | Requests allowed in a window |
| `INKVISION_RATE_LIMIT_WINDOW_SECONDS` | `60` | Rate-limit window duration |
| `INKVISION_RATE_LIMIT_TRUST_PROXY_HEADERS` | `false` | Trust `X-Forwarded-For` only behind a trusted proxy |
| `INKVISION_MODEL_PATH` | `ml/artifacts/inkvision_mnist.keras` | Model artifact path |
| `INKVISION_METADATA_PATH` | `ml/artifacts/model_metadata.json` | Metadata path |
| `INKVISION_CHECKSUM_PATH` | `ml/artifacts/inkvision_mnist.sha256` | Checksum path |
| `INKVISION_REPORT_DIR` | `ml/reports` | Generated report directory |

Paths may be absolute or relative to the project root. Wildcard CORS origins
are rejected.

## Dependency groups

Production inference dependencies:

```powershell
.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Development and test dependencies:

```powershell
.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
```

Training/report-generation dependencies remain in the root
`requirements-training.txt` and are referenced by `requirements.txt`.

## API endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Application and model readiness |
| GET | `/api/model/info` | Verified model metadata and classes |
| POST | `/api/predict` | Predict one handwritten digit |
| GET | `/api/model/metrics` | Actual held-out test metrics |
| GET | `/api/model/confusion-matrix` | Actual confusion matrix |
| GET | `/api/model/training-history` | Actual training/validation history |
| GET | `/api/model/class-performance` | Actual per-class performance |

The model supports a **single handwritten digit** per image. Uploaded images
are not persisted.

## Prediction request

```powershell
curl.exe -F "file=@digit.png;type=image/png" http://127.0.0.1:8000/api/predict
```

The actual image format is inspected with Pillow. Filename extensions and MIME
types are not trusted. Only PNG and JPEG content is accepted.

An observed live response for an MNIST digit was:

```json
{
  "predicted_digit": 7,
  "confidence": 0.9818955063819885,
  "probability_distribution": {
    "0": 0.000003925102646462619,
    "1": 0.0004919945495203137,
    "2": 0.01639343798160553,
    "3": 0.0011290735565125942,
    "4": 0.000007994237421371508,
    "5": 0.0000031161921469902154,
    "6": 0.0000004025944804197934,
    "7": 0.9818955063819885,
    "8": 0.000048560777941020206,
    "9": 0.00002595619844214525
  },
  "top_three": [
    {"digit": 7, "confidence": 0.9818955063819885},
    {"digit": 2, "confidence": 0.01639343798160553},
    {"digit": 3, "confidence": 0.0011290735565125942}
  ],
  "model_version": "inkvision_mnist.keras",
  "inference_time_ms": 390.8028,
  "uncertainty": {
    "confidence_is_model_score": true,
    "notice": "Confidence is a softmax model score, not a guaranteed probability of correctness.",
    "top_prediction_margin": 0.965502068400383
  },
  "single_digit_only": true
}
```

`inference_time_ms` is measured for preprocessing plus model inference in the
server process. It varies by hardware and load.

## Validation and security

- Maximum upload size: 5 MB by default.
- Maximum decoded pixel count: 12 million by default.
- Actual PNG/JPEG content is verified; corrupt and unsupported content fails.
- Pillow decompression-bomb warnings are treated as errors.
- Blank images are rejected by the existing ML preprocessor.
- Broad uniform borders are trimmed; low-contrast input and reliably separated
  multiple foreground components are rejected as a heuristic.
- Unsupported letters, noisy artwork and touching multiple digits cannot be
  perfectly rejected by this single-digit classifier.
- Uploaded bytes are held in memory only and are never persisted.
- CORS allows only configured explicit local origins.
- API responses include CSP, frame denial, MIME-sniffing prevention,
  referrer-policy, permissions-policy, and no-store cache control.
- Production HTTPS responses include HSTS.
- Environment variables configure paths and deployment limits.
- API errors are sanitized and do not expose paths, stack traces, or internal
  exception text.
- Structured request logs record method, path, status, duration, and request ID,
  never uploaded image contents.
- No authentication or database is implemented in this phase.

The application includes configurable in-process rate limiting. Its limits are
per process and are not shared across multiple workers or distributed replicas.
Use a shared Redis-style limiter or provider edge rate limiting when running
multiple instances.

Production authenticated administrative endpoints, TLS termination, managed
secret/configuration, and centralized monitoring remain required.

## Tests

Run the complete project suite:

```powershell
.venv\Scripts\python.exe -m pytest -q
```

The suite includes a real trained-model integration test, health/model readiness,
response schema and probability validation, blank/corrupted/unsupported images,
oversized uploads, invalid requests, metadata, metrics, confusion matrix,
training history, class performance, and model-loading failure handling.

## Deployment assessment

The current native Keras artifact is 5,713,929 bytes (about 5.45 MiB). The
TensorFlow package directory in the existing environment occupies about
1.48 GiB and the Keras package directory about 14.09 MiB. A live process
measurement showed approximately 375 MiB working set after model load.

Observed local cold-start behavior was approximately 13 seconds before the
application became ready. A 390.8 ms live prediction was observed for the
sample request.

Potential free-hosting constraints include package/image size, memory limits,
cold-start time, and TensorFlow runtime availability. The current full
TensorFlow deployment is therefore not guaranteed to fit free-tier limits.

- **TensorFlow Lite:** a smaller runtime may be possible, but conversion,
  verification, and format migration require approval.
- **ONNX Runtime:** another possible migration, also requiring approval and
  runtime verification.
- **TensorFlow.js:** browser inference could move work to the client, but
  requires model conversion and frontend integration.
- **Lightweight FastAPI:** FastAPI itself is small, but the current full
  TensorFlow runtime remains the dominant footprint.

No model format migration or deployment was performed.
