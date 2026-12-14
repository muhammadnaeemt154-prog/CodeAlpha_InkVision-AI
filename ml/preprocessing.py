"""Reusable image preprocessing for handwritten digit inference."""

from __future__ import annotations

import warnings
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError
from scipy import ndimage


SUPPORTED_FORMATS = {"PNG", "JPEG"}
DEFAULT_MAX_PIXELS = 20_000_000
DEFAULT_MAX_FILE_BYTES = 20 * 1024 * 1024


class ImagePreprocessingError(ValueError):
    """Raised when an image cannot be safely preprocessed."""


def _validate_polarity(polarity: str) -> str:
    normalized = polarity.lower()
    if normalized not in {"auto", "dark-on-light", "light-on-dark"}:
        raise ValueError(
            "polarity must be one of: auto, dark-on-light, light-on-dark"
        )
    return normalized


def _resolve_polarity(array: np.ndarray, polarity: str) -> str:
    if polarity != "auto":
        return polarity

    height, width = array.shape
    center_y = slice(height // 4, height - height // 4)
    center_x = slice(width // 4, width - width // 4)
    center_median = float(np.median(array[center_y, center_x]))
    return "dark-on-light" if center_median > 127.5 else "light-on-dark"


def _trim_uniform_border(array: np.ndarray) -> np.ndarray:
    """Remove a broad, uniform border when it differs from the center."""

    height, width = array.shape
    border_width = max(1, int(min(height, width) * 0.08))
    border = np.concatenate(
        (
            array[:border_width, :].ravel(),
            array[-border_width:, :].ravel(),
            array[:, :border_width].ravel(),
            array[:, -border_width:].ravel(),
        )
    )
    center_y = slice(height // 4, height - height // 4)
    center_x = slice(width // 4, width - width // 4)
    center_median = float(np.median(array[center_y, center_x]))
    border_median = float(np.median(border))
    border_std = float(np.std(border))

    if abs(center_median - border_median) < 70 or border_std > 30:
        return array

    top = 0
    bottom = height
    left = 0
    right = width
    for row in range(height):
        if abs(float(np.median(array[row, :])) - border_median) > 20:
            top = row
            break
    for row in range(height - 1, -1, -1):
        if abs(float(np.median(array[row, :])) - border_median) > 20:
            bottom = row + 1
            break
    for column in range(width):
        if abs(float(np.median(array[:, column])) - border_median) > 20:
            left = column
            break
    for column in range(width - 1, -1, -1):
        if abs(float(np.median(array[:, column])) - border_median) > 20:
            right = column + 1
            break

    if right <= left or bottom <= top:
        return array
    return array[top:bottom, left:right]


def _reject_multiple_large_components(mask: np.ndarray) -> None:
    """Reject reliably separated, large foreground components."""

    labeled, component_count = ndimage.label(mask)
    if component_count < 2:
        return

    foreground_area = int(np.count_nonzero(mask))
    if foreground_area == 0:
        return

    large_components = []
    for component_id in range(1, component_count + 1):
        component = labeled == component_id
        area = int(np.count_nonzero(component))
        if area >= max(6, foreground_area * 0.08):
            large_components.append(component)

    if len(large_components) > 1:
        raise ImagePreprocessingError(
            "multiple separated foreground components detected"
        )


def _load_pil_image(
    source: str | Path | Image.Image,
    max_pixels: int,
    max_file_bytes: int,
) -> Image.Image:
    if max_pixels <= 0:
        raise ValueError("max_pixels must be positive")
    if max_file_bytes <= 0:
        raise ValueError("max_file_bytes must be positive")

    if isinstance(source, Image.Image):
        image_format = source.format
        if image_format is not None and image_format.upper() not in SUPPORTED_FORMATS:
            raise ImagePreprocessingError(
                f"unsupported image format: {image_format}; expected PNG or JPEG"
            )
        try:
            source.load()
        except OSError as exc:
            raise ImagePreprocessingError("the provided image is invalid") from exc
        return source.copy()

    path = Path(source)
    if path.suffix.lower() not in {".png", ".jpg", ".jpeg"}:
        raise ImagePreprocessingError(
            "unsupported image extension; expected PNG or JPEG"
        )
    if not path.is_file():
        raise ImagePreprocessingError(f"image file not found: {path}")

    file_size = path.stat().st_size
    if file_size > max_file_bytes:
        raise ImagePreprocessingError(
            f"image exceeds maximum file size of {max_file_bytes} bytes"
        )

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(path) as opened:
                opened.load()
                image_format = opened.format
                if image_format is None or image_format.upper() not in SUPPORTED_FORMATS:
                    raise ImagePreprocessingError(
                        f"unsupported image format: {image_format}; expected PNG or JPEG"
                    )
                image = opened.copy()
    except Image.DecompressionBombError as exc:
        raise ImagePreprocessingError("image dimensions are too large") from exc
    except Image.DecompressionBombWarning as exc:
        raise ImagePreprocessingError("image dimensions are too large") from exc
    except UnidentifiedImageError as exc:
        raise ImagePreprocessingError("invalid or corrupt PNG/JPEG image") from exc
    except OSError as exc:
        raise ImagePreprocessingError(f"could not read image: {path}") from exc

    if image.width * image.height > max_pixels:
        raise ImagePreprocessingError(
            f"image exceeds maximum pixel count of {max_pixels}"
        )
    return image


def preprocess_image(
    source: str | Path | Image.Image,
    *,
    polarity: str = "auto",
    max_pixels: int = DEFAULT_MAX_PIXELS,
    max_file_bytes: int = DEFAULT_MAX_FILE_BYTES,
    blank_threshold: float = 0.01,
) -> np.ndarray:
    """Convert a PNG/JPEG image to a normalized MNIST-shaped array.

    The output is a float32 array with shape ``(28, 28, 1)`` and values in
    the range 0-1. The digit is cropped, resized proportionally to fit a
    20x20 box, and centered in a 28x28 canvas.
    """

    polarity = _validate_polarity(polarity)
    if not 0.0 < blank_threshold < 1.0:
        raise ValueError("blank_threshold must be between 0 and 1")

    image = _load_pil_image(source, max_pixels, max_file_bytes)
    if image.width * image.height > max_pixels:
        raise ImagePreprocessingError(
            f"image exceeds maximum pixel count of {max_pixels}"
        )

    image = ImageOps.exif_transpose(image)
    grayscale = np.asarray(image.convert("L"), dtype=np.float32)
    if float(np.ptp(grayscale)) < 25:
        raise ImagePreprocessingError("image contrast is too low")

    grayscale = _trim_uniform_border(grayscale)
    resolved_polarity = _resolve_polarity(grayscale, polarity)
    foreground = (
        255.0 - grayscale
        if resolved_polarity == "dark-on-light"
        else grayscale
    )

    maximum = float(np.max(foreground))
    if maximum < 20.0:
        raise ImagePreprocessingError("image appears blank")

    mask = foreground >= max(15.0, maximum * 0.35)
    foreground_fraction = float(np.mean(mask))
    if foreground_fraction < blank_threshold:
        raise ImagePreprocessingError("image appears blank")

    _reject_multiple_large_components(mask)

    rows, columns = np.where(mask)
    top, bottom = int(rows.min()), int(rows.max()) + 1
    left, right = int(columns.min()), int(columns.max()) + 1
    cropped = Image.fromarray(foreground.astype(np.uint8)).crop(
        (left, top, right, bottom)
    )

    cropped.thumbnail((20, 20), Image.Resampling.LANCZOS)
    canvas = Image.new("L", (28, 28), color=0)
    paste_x = (28 - cropped.width) // 2
    paste_y = (28 - cropped.height) // 2
    canvas.paste(cropped, (paste_x, paste_y))

    normalized = np.asarray(canvas, dtype=np.float32) / 255.0
    return normalized[..., np.newaxis]
