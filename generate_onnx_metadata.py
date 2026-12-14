import hashlib
import json
from pathlib import Path

folder = Path("ml/artifacts")
model = folder / "inkvision_mnist.onnx"

checksum = hashlib.sha256(model.read_bytes()).hexdigest()

checksum_path = folder / "inkvision_mnist.onnx.sha256"
checksum_path.write_text(
    f"{checksum}  {model.name}\n",
    encoding="utf-8"
)

metadata = json.loads(
    (folder / "model_metadata.json").read_text(encoding="utf-8")
)

metadata["model_file"] = model.name
metadata["sha256"] = checksum

metadata_path = folder / "model_metadata_onnx.json"
metadata_path.write_text(
    json.dumps(metadata, indent=2),
    encoding="utf-8"
)

print("ONNX checksum created successfully")
print("ONNX metadata created successfully")
print("SHA256:", checksum)