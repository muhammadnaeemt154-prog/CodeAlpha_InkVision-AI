# InkVision AI React Frontend

A responsive React + TypeScript frontend for the verified InkVision AI CNN
backend. It supports canvas drawing, image upload, predictions, model analytics,
CNN architecture education, theme switching, and session-only history.

## Local startup

From the project root:

```powershell
cd C:\InkVision-AI\frontend
npm.cmd install
npm.cmd run dev
```

The Vite development server is available at `http://localhost:5173`.

Start the FastAPI backend separately:

```powershell
cd C:\InkVision-AI
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

The Vite dev server proxies `/api` requests to `http://127.0.0.1:8000`.

## Environment

Copy `.env.example` to `.env.local` and configure the API server base:

```text
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Leave `VITE_API_BASE_URL` empty for same-origin production deployments. Do not
put secrets in `VITE_*` variables.

## API integration

`src/api/client.ts` is the centralized typed client. It uses the actual FastAPI
response fields, applies a timeout, supports cancellation, validates prediction
responses and 10-class probabilities, and converts backend errors into safe
messages. Uploaded images are not persisted.

The frontend uses:

- `GET /api/health`
- `GET /api/model/info`
- `POST /api/predict`
- `GET /api/model/metrics`
- `GET /api/model/confusion-matrix`
- `GET /api/model/training-history`
- `GET /api/model/class-performance`

## Features

- Responsive landing page with actual backend metrics.
- High-DPI canvas with mouse, touch, stylus, brush sizing, undo, redo, eraser,
  clear and blank validation.
- Drag-and-drop PNG/JPEG upload with 5 MB validation.
- Prediction results with model score, probability distribution, top three,
  latency and model version.
- Model evaluation charts, confusion matrix, test distribution and configuration.
- Actual saved Keras layer configuration visualization.
- Session-only history metadata; raw handwriting images are never stored.
- Light/dark themes and reduced-motion support.

The model supports one handwritten digit from 0–9 only.

## Commands

```powershell
npm.cmd run dev
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run preview
```

## Testing

The Vitest suite covers navigation, canvas blank validation, upload validation,
successful and failed predictions, probability rendering, history clearing,
API response validation, and analytics unavailable states.

## Known limitations

- No authentication or database is included.
- The frontend is not deployed.
- Browser rendering was not automatically screenshot-tested in this environment.
- The model is a single-digit MNIST classifier, not a word/alphabet recognizer.
- Multiple separated digit components receive a heuristic rejection; touching
  digits, letters and unusual artwork cannot be perfectly rejected.
- Confidence is a softmax model score, not guaranteed correctness.
