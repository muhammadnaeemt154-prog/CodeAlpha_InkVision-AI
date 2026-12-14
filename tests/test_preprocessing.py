import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

from ml.preprocessing import ImagePreprocessingError, preprocess_image


class PreprocessingTests(unittest.TestCase):
    def test_dark_on_light_image_is_normalized_and_centered(self) -> None:
        source = Image.new("L", (64, 32), color=255)
        source.paste(0, (20, 10, 44, 22))

        result = preprocess_image(source, polarity="dark-on-light")

        self.assertEqual(result.shape, (28, 28, 1))
        self.assertEqual(result.dtype, np.float32)
        self.assertGreaterEqual(float(result.min()), 0.0)
        self.assertLessEqual(float(result.max()), 1.0)
        self.assertGreater(float(result.mean()), 0.0)

    def test_light_on_dark_image_is_inverted(self) -> None:
        source = Image.new("L", (64, 64), color=0)
        source.paste(255, (22, 22, 42, 42))

        result = preprocess_image(source, polarity="light-on-dark")

        self.assertEqual(result.shape, (28, 28, 1))
        self.assertGreater(float(result.max()), 0.5)

    def test_blank_image_is_rejected(self) -> None:
        source = Image.new("L", (28, 28), color=255)

        with self.assertRaises(ImagePreprocessingError):
            preprocess_image(source, polarity="dark-on-light")

    def test_invalid_image_is_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "invalid.png"
            path.write_bytes(b"not a png")
            with self.assertRaises(ImagePreprocessingError):
                preprocess_image(path)

    def test_dark_border_is_removed_before_cropping(self) -> None:
        source = Image.new("L", (100, 100), color=0)
        source.paste(255, (10, 10, 90, 90))
        source.paste(0, (42, 42, 58, 58))

        result = preprocess_image(source, polarity="auto")

        self.assertLess(float(np.mean(result[:2, :, 0])), 0.01)
        self.assertLess(float(np.mean(result[-2:, :, 0])), 0.01)

    def test_low_contrast_image_is_rejected(self) -> None:
        source = Image.new("L", (100, 100), color=100)
        source.paste(80, (40, 40, 60, 60))

        with self.assertRaises(ImagePreprocessingError):
            preprocess_image(source, polarity="dark-on-light")

    def test_noisy_background_does_not_hide_digit(self) -> None:
        rng = np.random.default_rng(42)
        source = Image.fromarray(
            np.clip(rng.normal(248, 2, (100, 100)), 0, 255).astype(np.uint8)
        )
        source.paste(0, (42, 42, 58, 58))

        result = preprocess_image(source, polarity="auto")

        self.assertGreater(float(np.max(result)), 0.5)
        self.assertGreater(float(np.mean(result)), 0.0)

    def test_multiple_separated_digits_are_rejected(self) -> None:
        source = Image.new("L", (100, 100), color=255)
        source.paste(0, (20, 40, 35, 60))
        source.paste(0, (65, 40, 80, 60))

        with self.assertRaises(ImagePreprocessingError):
            preprocess_image(source, polarity="dark-on-light")


if __name__ == "__main__":
    unittest.main()
