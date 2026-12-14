# InkVision AI — Handwritten Character Recognition System

InkVision AI is a professional internship project for the CodeAlpha Machine
Learning internship. It trains and verifies a CNN for MNIST digits 0–9,
exposes the model through FastAPI, and provides a React frontend.

## Project structure

- `ml/` — training, preprocessing, inference, reports, plots and model artifacts.
- `backend/` — FastAPI application, API schemas, services and tests.
- `frontend/` — React + TypeScript + Vite application.
- `tests/` — ML preprocessing tests.
- `docs/` — ML module documentation.

## Local startup

Backend:

```powershell
cd C:\InkVision-AI
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Frontend:

```powershell
cd C:\InkVision-AI\frontend
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:5173`. Swagger UI is available at
`http://127.0.0.1:8000/docs`.

## Verification

```powershell
.venv\Scripts\python.exe -m pytest -q
cd frontend
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

## Dependency groups

- `requirements.txt` contains production ONNX inference dependencies.
- `backend/requirements.txt` contains production inference dependencies.
- `backend/requirements-dev.txt` adds test dependencies.

The production requirements are intentionally separate from training-only
packages such as Matplotlib, Pandas, Seaborn, and scikit-learn.

The model recognizes one handwritten digit from 0–9 only. It does not recognize
words, alphabets or multiple-digit strings.

## Production inference

ONNX Runtime replaces TensorFlow for production inference. Both models achieved 99.06% MNIST test accuracy and 100% prediction agreement across 10,000 test images. Training dependencies remain in requirements-training.txt.

