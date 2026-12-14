"""Read-only access to generated ML reports."""

from __future__ import annotations

import csv
import json
from pathlib import Path
from typing import Any

from backend.core.exceptions import ReportUnavailableError


class ReportService:
    def __init__(self, report_dir: Path) -> None:
        self.report_dir = report_dir

    def _read_json(self, filename: str) -> dict[str, Any]:
        try:
            data = json.loads(
                (self.report_dir / filename).read_text(encoding="utf-8")
            )
            if not isinstance(data, dict):
                raise ValueError("report root is not an object")
            return data
        except (OSError, json.JSONDecodeError, ValueError, TypeError) as exc:
            raise ReportUnavailableError() from exc

    def _read_csv(self, filename: str) -> list[dict[str, str]]:
        try:
            with (self.report_dir / filename).open(
                "r",
                encoding="utf-8",
                newline="",
            ) as stream:
                return list(csv.DictReader(stream))
        except (OSError, csv.Error, UnicodeError) as exc:
            raise ReportUnavailableError() from exc

    def get_metrics(self) -> dict[str, Any]:
        return self._read_json("evaluation.json")

    def get_confusion_matrix(self) -> dict[str, Any]:
        rows = self._read_csv("confusion_matrix.csv")
        if not rows:
            raise ReportUnavailableError()
        try:
            labels = [int(value) for value in rows[0].keys() if value]
            matrix = [
                [int(row[str(label)]) for label in labels]
                for row in rows
            ]
            if len(labels) != 10 or len(matrix) != 10:
                raise ValueError("confusion matrix has invalid dimensions")
            return {"labels": labels, "matrix": matrix}
        except (KeyError, TypeError, ValueError) as exc:
            raise ReportUnavailableError() from exc

    def get_training_history(self) -> dict[str, Any]:
        rows = self._read_csv("training_history.csv")
        try:
            history = [
                {
                    "epoch": int(row["epoch"]),
                    "accuracy": float(row["accuracy"]),
                    "loss": float(row["loss"]),
                    "val_accuracy": float(row["val_accuracy"]),
                    "val_loss": float(row["val_loss"]),
                    "learning_rate": float(row["learning_rate"]),
                }
                for row in rows
            ]
            if not history:
                raise ValueError("training history is empty")
            return {"history": history}
        except (KeyError, TypeError, ValueError) as exc:
            raise ReportUnavailableError() from exc

    def get_class_performance(self) -> dict[str, Any]:
        rows = self._read_csv("classification_report.csv")
        try:
            classes = []
            summaries: dict[str, dict[str, float | int]] = {}
            for row in rows:
                label = row[""]
                performance = {
                    "precision": float(row["precision"]),
                    "recall": float(row["recall"]),
                    "f1_score": float(row["f1-score"]),
                    "support": int(float(row["support"])),
                }
                if label.isdigit():
                    classes.append({"digit": int(label), **performance})
                elif label == "macro avg":
                    summaries["macro_average"] = performance
                elif label == "weighted avg":
                    summaries["weighted_average"] = performance

            if len(classes) != 10:
                raise ValueError("class performance is incomplete")
            accuracy_row = next(
                row for row in rows if row[""] == "accuracy"
            )
            return {
                "classes": classes,
                "accuracy": float(accuracy_row["precision"]),
                "macro_average": summaries["macro_average"],
                "weighted_average": summaries["weighted_average"],
            }
        except (KeyError, StopIteration, TypeError, ValueError) as exc:
            raise ReportUnavailableError() from exc
