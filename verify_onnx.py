import tensorflow as tf
import onnxruntime as ort
import numpy as np

keras_model = tf.keras.models.load_model(
    "ml/artifacts/inkvision_mnist.keras",
    compile=False
)

session = ort.InferenceSession(
    "ml/artifacts/inkvision_mnist.onnx",
    providers=["CPUExecutionProvider"]
)

(_, _), (images, labels) = tf.keras.datasets.mnist.load_data()

images = images.astype(np.float32) / 255.0
images = images[..., np.newaxis]

keras_output = keras_model.predict(
    images, batch_size=128, verbose=0
)

onnx_output = session.run(
    None,
    {session.get_inputs()[0].name: images}
)[0]

keras_digits = np.argmax(keras_output, axis=1)
onnx_digits = np.argmax(onnx_output, axis=1)

agreement = np.mean(keras_digits == onnx_digits)
difference = np.max(np.abs(keras_output - onnx_output))

print("Total test images:", len(images))
print("Keras accuracy:", np.mean(keras_digits == labels))
print("ONNX accuracy:", np.mean(onnx_digits == labels))
print("Prediction agreement:", agreement * 100, "%")
print("Maximum score difference:", difference)

if agreement >= 0.999 and difference < 0.0001:
    print("VERIFICATION PASSED")
else:
    print("VERIFICATION FAILED")