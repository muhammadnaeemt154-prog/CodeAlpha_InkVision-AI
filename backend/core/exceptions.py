"""Sanitized application exceptions."""

from __future__ import annotations


class AppError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


class ModelUnavailableError(AppError):
    def __init__(self) -> None:
        super().__init__(503, "model_unavailable", "Model is not ready")


class ModelLoadingError(Exception):
    """Raised when a model artifact cannot be safely loaded."""


class ReportUnavailableError(AppError):
    def __init__(self) -> None:
        super().__init__(
            503,
            "report_unavailable",
            "Evaluation report is unavailable",
        )


class InvalidImageError(AppError):
    def __init__(self) -> None:
        super().__init__(400, "invalid_image", "The uploaded image is invalid")


class UnsupportedImageError(AppError):
    def __init__(self) -> None:
        super().__init__(
            415,
            "unsupported_image",
            "Only PNG and JPEG images are supported",
        )


class PayloadTooLargeError(AppError):
    def __init__(self) -> None:
        super().__init__(
            413,
            "payload_too_large",
            "Upload exceeds the configured maximum size",
        )
