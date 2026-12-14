import tensorflow as tf
import tf2onnx
import onnx
from pathlib import Path

model_path = Path("ml/artifacts/inkvision_mnist.keras")
output_path = Path("ml/artifacts/inkvision_mnist.onnx")

model = tf.keras.models.load_model(
    model_path,
    compile=False
)

signature = (
    tf.TensorSpec(
        (None, 28, 28, 1),
        tf.float32,
        name="input"
    ),
)

@tf.function(input_signature=signature)
def inference(x):
    return model(x, training=False)

tf2onnx.convert.from_function(
    inference,
    input_signature=signature,
    opset=17,
    output_path=str(output_path)
)

onnx.checker.check_model(str(output_path))

print("ONNX conversion successful!")
print("Model:", output_path)
print("Size:", output_path.stat().st_size / 1024 / 1024, "MB")