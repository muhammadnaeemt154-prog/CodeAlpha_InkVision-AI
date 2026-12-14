"""Train, evaluate, and package the InkVision AI MNIST CNN."""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import platform
import random
from datetime import datetime, timezone
from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
import tensorflow as tf
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from tensorflow import keras


PROJECT_ROOT = Path(__file__).resolve().parents[1]
ML_DIR = PROJECT_ROOT / "ml"
ARTIFACT_DIR = ML_DIR / "artifacts"
REPORT_DIR = ML_DIR / "reports"
PLOT_DIR = ML_DIR / "plots"
MODEL_PATH = ARTIFACT_DIR / "inkvision_mnist.keras"
METADATA_PATH = ARTIFACT_DIR / "model_metadata.json"
CHECKSUM_PATH = ARTIFACT_DIR / "inkvision_mnist.sha256"
RANDOM_SEED = 42
CLASS_NAMES = [str(digit) for digit in range(10)]


def configure_runtime(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    keras.utils.set_random_seed(seed)
    tf.config.experimental.enable_op_determinism()
    tf.config.threading.set_intra_op_parallelism_threads(4)
    tf.config.threading.set_inter_op_parallelism_threads(1)


def load_mnist_data(
    validation_size: float,
    seed: int,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    (x_train_raw, y_train_raw), (x_test_raw, y_test_raw) = (
        keras.datasets.mnist.load_data()
    )
    x_train, x_val, y_train, y_val = train_test_split(
        x_train_raw,
        y_train_raw,
        test_size=validation_size,
        random_state=seed,
        shuffle=True,
        stratify=y_train_raw,
    )

    x_train = x_train.astype(np.float32)[..., np.newaxis] / 255.0
    x_val = x_val.astype(np.float32)[..., np.newaxis] / 255.0
    x_test = x_test_raw.astype(np.float32)[..., np.newaxis] / 255.0
    y_train = y_train.astype(np.int64)
    y_val = y_val.astype(np.int64)
    y_test = y_test_raw.astype(np.int64)
    return x_train, y_train, x_val, y_val, x_test, y_test


def build_model(learning_rate: float) -> keras.Model:
    inputs = keras.Input(shape=(28, 28, 1), name="mnist_input")
    x = keras.layers.Conv2D(
        32, 3, padding="same", activation="relu", name="conv_1"
    )(inputs)
    x = keras.layers.BatchNormalization(name="batch_norm_1")(x)
    x = keras.layers.Conv2D(
        32, 3, padding="same", activation="relu", name="conv_2"
    )(x)
    x = keras.layers.BatchNormalization(name="batch_norm_2")(x)
    x = keras.layers.MaxPooling2D(2, name="pool_1")(x)
    x = keras.layers.Dropout(0.25, name="dropout_1")(x)

    x = keras.layers.Conv2D(
        64, 3, padding="same", activation="relu", name="conv_3"
    )(x)
    x = keras.layers.BatchNormalization(name="batch_norm_3")(x)
    x = keras.layers.Conv2D(
        64, 3, padding="same", activation="relu", name="conv_4"
    )(x)
    x = keras.layers.BatchNormalization(name="batch_norm_4")(x)
    x = keras.layers.MaxPooling2D(2, name="pool_2")(x)
    x = keras.layers.Dropout(0.25, name="dropout_2")(x)

    x = keras.layers.Flatten(name="flatten")(x)
    x = keras.layers.Dense(128, activation="relu", name="dense_1")(x)
    x = keras.layers.BatchNormalization(name="batch_norm_dense")(x)
    x = keras.layers.Dropout(0.5, name="dropout_dense")(x)
    outputs = keras.layers.Dense(
        10, activation="softmax", name="digit_probabilities"
    )(x)

    model = keras.Model(inputs=inputs, outputs=outputs, name="inkvision_mnist")
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=learning_rate),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def get_callbacks(patience: int) -> list[keras.callbacks.Callback]:
    return [
        keras.callbacks.EarlyStopping(
            monitor="val_accuracy",
            mode="max",
            patience=patience,
            min_delta=0.0001,
            restore_best_weights=True,
            verbose=1,
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss",
            factor=0.5,
            patience=max(2, patience // 2),
            min_lr=1e-6,
            verbose=1,
        ),
        keras.callbacks.ModelCheckpoint(
            filepath=str(MODEL_PATH),
            monitor="val_accuracy",
            mode="max",
            save_best_only=True,
            verbose=1,
        ),
    ]


def evaluate_model(
    model: keras.Model,
    x_test: np.ndarray,
    y_test: np.ndarray,
) -> tuple[dict[str, object], np.ndarray, np.ndarray]:
    test_loss, test_accuracy = model.evaluate(x_test, y_test, verbose=0)
    probabilities = model.predict(x_test, verbose=0)
    y_pred = np.argmax(probabilities, axis=1)

    report = classification_report(
        y_test,
        y_pred,
        labels=list(range(10)),
        target_names=CLASS_NAMES,
        output_dict=True,
        zero_division=0,
    )
    cm = confusion_matrix(y_test, y_pred, labels=list(range(10)))
    metrics: dict[str, object] = {
        "test_loss": float(test_loss),
        "accuracy": float(accuracy_score(y_test, y_pred)),
        "macro_precision": float(
            precision_score(y_test, y_pred, average="macro", zero_division=0)
        ),
        "weighted_precision": float(
            precision_score(y_test, y_pred, average="weighted", zero_division=0)
        ),
        "macro_recall": float(
            recall_score(y_test, y_pred, average="macro", zero_division=0)
        ),
        "weighted_recall": float(
            recall_score(y_test, y_pred, average="weighted", zero_division=0)
        ),
        "macro_f1": float(
            f1_score(y_test, y_pred, average="macro", zero_division=0)
        ),
        "weighted_f1": float(
            f1_score(y_test, y_pred, average="weighted", zero_division=0)
        ),
        "classification_report": report,
    }
    return metrics, y_pred, cm


def save_reports(
    metrics: dict[str, object],
    history: dict[str, list[float]],
    confusion: np.ndarray,
) -> None:
    REPORT_DIR.mkdir(parents=True, exist_ok=True)

    report = metrics["classification_report"]
    if not isinstance(report, dict):
        raise TypeError("classification report is missing")

    with (REPORT_DIR / "evaluation.json").open("w", encoding="utf-8") as stream:
        json.dump(metrics, stream, indent=2, allow_nan=False)

    pd.DataFrame(report).transpose().to_csv(
        REPORT_DIR / "classification_report.csv"
    )
    pd.DataFrame(
        confusion,
        index=CLASS_NAMES,
        columns=CLASS_NAMES,
    ).to_csv(REPORT_DIR / "confusion_matrix.csv")

    history_rows = {"epoch": np.arange(1, len(history["loss"]) + 1)}
    history_rows.update(history)
    pd.DataFrame(history_rows).to_csv(
        REPORT_DIR / "training_history.csv", index=False
    )


def _save_figure(fig: plt.Figure, filename: str) -> None:
    fig.tight_layout()
    fig.savefig(PLOT_DIR / filename, dpi=220, bbox_inches="tight")
    plt.close(fig)


def create_plots(
    x_train: np.ndarray,
    y_train: np.ndarray,
    y_val: np.ndarray,
    y_test: np.ndarray,
    history: dict[str, list[float]],
    x_test: np.ndarray,
    y_pred: np.ndarray,
    confusion: np.ndarray,
    metrics: dict[str, object],
) -> None:
    PLOT_DIR.mkdir(parents=True, exist_ok=True)
    sns.set_theme(style="whitegrid", context="notebook")

    fig, axes = plt.subplots(5, 5, figsize=(10, 10))
    sample_indices = [
        np.flatnonzero(y_train == digit)[0] for digit in range(10)
    ]
    sample_indices += [
        np.flatnonzero(y_train == digit)[1] for digit in range(10)
    ]
    sample_indices += [
        np.flatnonzero(y_train == digit)[2] for digit in range(10)
    ]
    for axis, index in zip(axes.ravel(), sample_indices):
        axis.imshow(x_train[index, ..., 0], cmap="gray")
        axis.set_title(f"Class {y_train[index]}")
        axis.axis("off")
    _save_figure(fig, "mnist_samples.png")

    train_counts = np.bincount(y_train, minlength=10)
    val_counts = np.bincount(y_val, minlength=10)
    test_counts = np.bincount(y_test, minlength=10)
    fig, axis = plt.subplots(figsize=(12, 6))
    positions = np.arange(10)
    width = 0.25
    axis.bar(positions - width, train_counts, width, label="Training")
    axis.bar(positions, val_counts, width, label="Validation")
    axis.bar(positions + width, test_counts, width, label="Official test")
    axis.set(
        xlabel="Digit",
        ylabel="Image count",
        title="MNIST Class Distribution",
        xticks=positions,
    )
    axis.legend()
    _save_figure(fig, "class_distribution.png")

    epochs = np.arange(1, len(history["loss"]) + 1)
    fig, axis = plt.subplots(figsize=(10, 6))
    axis.plot(epochs, history["accuracy"], marker="o", label="Training")
    axis.plot(epochs, history["val_accuracy"], marker="o", label="Validation")
    axis.set(
        xlabel="Epoch",
        ylabel="Accuracy",
        title="Training and Validation Accuracy",
    )
    axis.legend()
    _save_figure(fig, "training_accuracy.png")

    fig, axis = plt.subplots(figsize=(10, 6))
    axis.plot(epochs, history["loss"], marker="o", label="Training")
    axis.plot(epochs, history["val_loss"], marker="o", label="Validation")
    axis.set(
        xlabel="Epoch",
        ylabel="Loss",
        title="Training and Validation Loss",
    )
    axis.legend()
    _save_figure(fig, "training_loss.png")

    fig, axis = plt.subplots(figsize=(10, 8))
    sns.heatmap(
        confusion,
        annot=True,
        fmt="d",
        cmap="Blues",
        xticklabels=CLASS_NAMES,
        yticklabels=CLASS_NAMES,
        cbar_kws={"label": "Count"},
        ax=axis,
    )
    axis.set(
        xlabel="Predicted digit",
        ylabel="True digit",
        title="Held-out Test Confusion Matrix",
    )
    _save_figure(fig, "confusion_matrix.png")

    correct = np.flatnonzero(y_pred == y_test)
    incorrect = np.flatnonzero(y_pred != y_test)
    _plot_prediction_samples(
        x_test,
        y_test,
        y_pred,
        correct,
        "Sample Correct Predictions",
        "correct_predictions.png",
    )
    _plot_prediction_samples(
        x_test,
        y_test,
        y_pred,
        incorrect,
        "Sample Incorrect Predictions",
        "incorrect_predictions.png",
    )

    report = metrics["classification_report"]
    if not isinstance(report, dict):
        raise TypeError("classification report is missing")
    class_report = pd.DataFrame(report).transpose().loc[CLASS_NAMES]
    fig, axis = plt.subplots(figsize=(12, 7))
    class_report[["precision", "recall", "f1-score"]].plot(
        kind="bar", ax=axis
    )
    axis.set(
        xlabel="Digit",
        ylabel="Score",
        title="Per-class Test Performance",
        ylim=(0.0, 1.05),
    )
    axis.legend(["Precision", "Recall", "F1-score"])
    axis.tick_params(axis="x", rotation=0)
    _save_figure(fig, "per_class_performance.png")


def _plot_prediction_samples(
    x_test: np.ndarray,
    y_test: np.ndarray,
    y_pred: np.ndarray,
    indices: np.ndarray,
    title: str,
    filename: str,
) -> None:
    selected = indices[:12]
    fig, axes = plt.subplots(3, 4, figsize=(12, 9))
    for axis in axes.ravel():
        axis.axis("off")
    if len(selected) == 0:
        axes.ravel()[0].text(
            0.5,
            0.5,
            "No examples available",
            ha="center",
            va="center",
        )
    for axis, index in zip(axes.ravel(), selected):
        axis.imshow(x_test[index, ..., 0], cmap="gray")
        axis.set_title(f"True {y_test[index]} / Pred {y_pred[index]}")
        axis.axis("off")
    fig.suptitle(title)
    _save_figure(fig, filename)


def save_metadata(
    model: keras.Model,
    metrics: dict[str, object],
    epochs: int,
    epochs_completed: int,
    batch_size: int,
    validation_size: float,
    learning_rate: float,
    seed: int,
    patience: int,
) -> None:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    model_summary = io.StringIO()
    model.summary(print_fn=lambda line: model_summary.write(line + "\n"))

    metadata = {
        "project": "InkVision AI - Handwritten Character Recognition System",
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "model_file": MODEL_PATH.name,
        "input_shape": [28, 28, 1],
        "classes": list(range(10)),
        "normalization": {"range": [0.0, 1.0], "pixel_divisor": 255},
        "architecture": model.get_config(),
        "model_summary": model_summary.getvalue(),
        "evaluation": metrics,
        "training_configuration": {
            "epochs_requested": epochs,
            "epochs_completed": epochs_completed,
            "batch_size": batch_size,
            "validation_size": validation_size,
            "validation_split": "stratified",
            "optimizer": "Adam",
            "learning_rate": learning_rate,
            "loss": "sparse_categorical_crossentropy",
            "random_seed": seed,
            "early_stopping_patience": patience,
            "checkpoint_monitor": "val_accuracy",
            "official_test_set_used_for_final_evaluation_only": True,
        },
        "library_versions": {
            "python": platform.python_version(),
            "tensorflow": tf.__version__,
            "keras": keras.__version__,
            "numpy": np.__version__,
            "scikit_learn": __import__("sklearn").__version__,
            "matplotlib": matplotlib.__version__,
            "seaborn": sns.__version__,
            "pandas": pd.__version__,
        },
    }

    with METADATA_PATH.open("w", encoding="utf-8") as stream:
        json.dump(metadata, stream, indent=2, allow_nan=False)

    digest = hashlib.sha256(MODEL_PATH.read_bytes()).hexdigest()
    CHECKSUM_PATH.write_text(
        f"{digest}  {MODEL_PATH.name}\n",
        encoding="utf-8",
    )
    metadata["sha256"] = digest
    with METADATA_PATH.open("w", encoding="utf-8") as stream:
        json.dump(metadata, stream, indent=2, allow_nan=False)


def train(
    epochs: int,
    batch_size: int,
    validation_size: float,
    learning_rate: float,
    seed: int,
    patience: int,
) -> None:
    if epochs <= 0:
        raise ValueError("epochs must be positive")
    if batch_size <= 0:
        raise ValueError("batch_size must be positive")
    if not 0.0 < validation_size < 1.0:
        raise ValueError("validation_size must be between 0 and 1")

    configure_runtime(seed)
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    MODEL_PATH.unlink(missing_ok=True)
    x_train, y_train, x_val, y_val, x_test, y_test = load_mnist_data(
        validation_size, seed
    )
    model = build_model(learning_rate)
    history = model.fit(
        x_train,
        y_train,
        validation_data=(x_val, y_val),
        epochs=epochs,
        batch_size=batch_size,
        shuffle=True,
        callbacks=get_callbacks(patience),
        verbose=2,
    )

    best_model = keras.models.load_model(MODEL_PATH)
    metrics, y_pred, confusion = evaluate_model(best_model, x_test, y_test)
    save_reports(metrics, history.history, confusion)
    create_plots(
        x_train,
        y_train,
        y_val,
        y_test,
        history.history,
        x_test,
        y_pred,
        confusion,
        metrics,
    )
    save_metadata(
        best_model,
        metrics,
        epochs,
        len(history.history["loss"]),
        batch_size,
        validation_size,
        learning_rate,
        seed,
        patience,
    )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Train and evaluate the InkVision AI MNIST CNN."
    )
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--batch-size", type=int, default=128)
    parser.add_argument("--validation-size", type=float, default=0.1)
    parser.add_argument("--learning-rate", type=float, default=0.001)
    parser.add_argument("--seed", type=int, default=RANDOM_SEED)
    parser.add_argument("--patience", type=int, default=6)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    train(
        epochs=args.epochs,
        batch_size=args.batch_size,
        validation_size=args.validation_size,
        learning_rate=args.learning_rate,
        seed=args.seed,
        patience=args.patience,
    )


if __name__ == "__main__":
    main()