"""Application entry point for the InkVision AI backend."""

from __future__ import annotations

import logging
import re
import time
import uuid
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from backend.api.router import router
from backend.config import Settings
from backend.core.exceptions import AppError, ModelLoadingError
from backend.core.logging import configure_logging
from backend.core.rate_limit import InMemoryRateLimiter
from backend.core.security import (
    RateLimitMiddleware,
    SecurityHeadersMiddleware,
)
from backend.services.model_loader import ModelLoadingService
from backend.services.prediction_service import PredictionService
from backend.services.report_service import ReportService


logger = logging.getLogger("inkvision.backend")
REQUEST_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def _error_response(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message}},
    )


def create_app(
    settings: Settings | None = None,
    model_loader: ModelLoadingService | None = None,
) -> FastAPI:
    settings = settings or Settings.from_environment()
    configure_logging(settings.log_level)
    model_loader = model_loader or ModelLoadingService(
        settings.model_path,
        settings.metadata_path,
        settings.checksum_path,
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        try:
            loaded_model = model_loader.load()
            app.state.loaded_model = loaded_model
            app.state.prediction_service = PredictionService(
                loaded_model,
                settings.max_decoded_pixels,
            )
            app.state.model_error = None
            app.state.started_at_monotonic = time.monotonic()
            logger.info(
                "Model loaded",
                extra={"model_version": loaded_model.model_version},
            )
        except ModelLoadingError:
            app.state.loaded_model = None
            app.state.prediction_service = None
            app.state.model_error = "model unavailable"
            logger.error("Model loading failed")
        yield

    app = FastAPI(
        title="InkVision AI API",
        description=(
            "Single handwritten digit recognition API for PNG and JPEG images."
        ),
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url=None,
    )
    app.state.settings = settings
    app.state.loaded_model = None
    app.state.prediction_service = None
    app.state.report_service = ReportService(settings.report_dir)
    app.state.model_error = None
    app.state.started_at_monotonic = time.monotonic()

    if settings.rate_limit_enabled:
        app.add_middleware(
            RateLimitMiddleware,
            limiter=InMemoryRateLimiter(
                settings.rate_limit_requests,
                settings.rate_limit_window_seconds,
            ),
            trust_proxy_headers=settings.rate_limit_trust_proxy_headers,
        )
    app.add_middleware(
        SecurityHeadersMiddleware,
        environment=settings.environment,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )

    @app.middleware("http")
    async def request_logging(request: Request, call_next):
        request_id = request.headers.get("x-request-id", "")
        if not REQUEST_ID_PATTERN.fullmatch(request_id):
            request_id = uuid.uuid4().hex
        started = time.perf_counter_ns()
        response = await call_next(request)
        duration_ms = (time.perf_counter_ns() - started) / 1_000_000
        response.headers["X-Request-ID"] = request_id
        logger.info(
            "request completed",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": round(duration_ms, 3),
            },
        )
        return response

    @app.exception_handler(AppError)
    async def app_error_handler(
        request: Request,
        exc: AppError,
    ) -> JSONResponse:
        return _error_response(exc.status_code, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        return _error_response(
            422,
            "validation_error",
            "Invalid request",
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_error_handler(
        request: Request,
        exc: StarletteHTTPException,
    ) -> JSONResponse:
        if exc.status_code == 404:
            message = "Endpoint not found"
        elif exc.status_code == 405:
            message = "Method not allowed"
        else:
            message = "Request failed"
        return _error_response(exc.status_code, "http_error", message)

    @app.exception_handler(Exception)
    async def unhandled_error_handler(
        request: Request,
        exc: Exception,
    ) -> JSONResponse:
        logger.exception("Unhandled request error")
        return _error_response(
            500,
            "internal_error",
            "An unexpected error occurred",
        )

    app.include_router(router)
    return app


app = create_app()
