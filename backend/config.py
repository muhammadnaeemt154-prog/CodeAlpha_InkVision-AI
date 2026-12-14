"""Environment-driven backend configuration."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
)


def _resolve_path(value: str) -> Path:
    path = Path(value).expanduser()
    if not path.is_absolute():
        path = PROJECT_ROOT / path
    return path.resolve()


def _parse_cors_origins(value: str) -> tuple[str, ...]:
    origins = tuple(origin.strip() for origin in value.split(",") if origin.strip())
    if not origins:
        raise ValueError("INKVISION_CORS_ORIGINS must contain at least one origin")
    for origin in origins:
        if origin == "*" or not origin.startswith(("http://", "https://")):
            raise ValueError("CORS origins must be explicit http or https URLs")
    return origins


def _parse_bool(value: str, name: str) -> bool:
    normalized = value.strip().lower()
    if normalized in {"1", "true", "yes", "on"}:
        return True
    if normalized in {"0", "false", "no", "off"}:
        return False
    raise ValueError(f"{name} must be true or false")


@dataclass(frozen=True)
class Settings:
    project_root: Path
    model_path: Path
    metadata_path: Path
    checksum_path: Path
    report_dir: Path
    max_upload_bytes: int
    max_decoded_pixels: int
    cors_origins: tuple[str, ...]
    environment: str
    log_level: str
    rate_limit_enabled: bool
    rate_limit_requests: int
    rate_limit_window_seconds: float
    rate_limit_trust_proxy_headers: bool

    @classmethod
    def from_environment(cls) -> "Settings":
        max_upload_bytes = int(
            os.getenv("INKVISION_MAX_UPLOAD_BYTES", str(5 * 1024 * 1024))
        )
        max_decoded_pixels = int(
            os.getenv("INKVISION_MAX_DECODED_PIXELS", "12000000")
        )
        if max_upload_bytes <= 0:
            raise ValueError("INKVISION_MAX_UPLOAD_BYTES must be positive")
        if max_decoded_pixels <= 0:
            raise ValueError("INKVISION_MAX_DECODED_PIXELS must be positive")
        rate_limit_requests = int(
            os.getenv("INKVISION_RATE_LIMIT_REQUESTS", "30")
        )
        rate_limit_window_seconds = float(
            os.getenv("INKVISION_RATE_LIMIT_WINDOW_SECONDS", "60")
        )
        if rate_limit_requests <= 0:
            raise ValueError("INKVISION_RATE_LIMIT_REQUESTS must be positive")
        if rate_limit_window_seconds <= 0:
            raise ValueError(
                "INKVISION_RATE_LIMIT_WINDOW_SECONDS must be positive"
            )

        cors_value = os.getenv(
            "INKVISION_CORS_ORIGINS",
            ",".join(DEFAULT_CORS_ORIGINS),
        )
        environment = os.getenv("INKVISION_ENV", "development").lower()
        if environment not in {"development", "production", "test"}:
            raise ValueError("INKVISION_ENV must be development, production, or test")

        return cls(
            project_root=PROJECT_ROOT,
            model_path=_resolve_path(
                os.getenv(
                    "INKVISION_MODEL_PATH",
                    "ml/artifacts/inkvision_mnist.onnx",
                )
            ),
            metadata_path=_resolve_path(
                os.getenv(
                    "INKVISION_METADATA_PATH",
                    "ml/artifacts/model_metadata_onnx.json",
                )
            ),
            checksum_path=_resolve_path(
                os.getenv(
                    "INKVISION_CHECKSUM_PATH",
                    "ml/artifacts/inkvision_mnist.onnx.sha256",
                )
            ),
            report_dir=_resolve_path(
                os.getenv("INKVISION_REPORT_DIR", "ml/reports")
            ),
            max_upload_bytes=max_upload_bytes,
            max_decoded_pixels=max_decoded_pixels,
            cors_origins=_parse_cors_origins(cors_value),
            environment=environment,
            log_level=os.getenv("INKVISION_LOG_LEVEL", "INFO").upper(),
            rate_limit_enabled=_parse_bool(
                os.getenv("INKVISION_RATE_LIMIT_ENABLED", "true"),
                "INKVISION_RATE_LIMIT_ENABLED",
            ),
            rate_limit_requests=rate_limit_requests,
            rate_limit_window_seconds=rate_limit_window_seconds,
            rate_limit_trust_proxy_headers=_parse_bool(
                os.getenv(
                    "INKVISION_RATE_LIMIT_TRUST_PROXY_HEADERS",
                    "false",
                ),
                "INKVISION_RATE_LIMIT_TRUST_PROXY_HEADERS",
            ),
        )
