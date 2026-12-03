import hashlib
import importlib.util
import logging
import os
from pathlib import Path
from pickle import UnpicklingError
from threading import RLock
from typing import Literal

import numpy as np
from PIL import Image
from pydantic import Field, FiniteFloat, model_validator
from pydantic_core import ValidationError

from .contracts import LABELS, Contract, InputError, Label, Model
from .imaging import Preprocessing, tensor_array

ROOT = Path(__file__).resolve().parents[2]
LOGGER = logging.getLogger("neurotrace.classifier")


class Manifest(Contract):
    schema_version: Literal[1] = 1
    name: str
    version: str
    architecture: Literal["resnet18"]
    checkpoint: str
    sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    datasets: list[str]
    preprocessing: Preprocessing
    output_order: list[Label]
    thresholds: dict[Label, FiniteFloat | None]
    threshold_status: Literal["missing", "provisional", "validation_frozen"]
    calibration: Literal["none", "platt"] = "none"
    calibration_params: dict[Label, tuple[FiniteFloat, FiniteFloat]] = Field(default_factory=dict)
    formats: list[Literal["DICOM", "PNG", "JPEG"]]
    unit: Literal["single_slice"]
    devices: list[Literal["cpu", "cuda", "mps"]]
    limitations: list[str]
    evaluation_artifact: str | None = None

    @model_validator(mode="after")
    def verify_contract(self):
        if self.output_order != list(LABELS):
            raise ValueError("Output order must be EDH, IPH, IVH, SAH, SDH")
        if any(not 32 <= side <= 1024 for side in self.preprocessing.size) or min(self.preprocessing.std) <= 0:
            raise ValueError("Invalid input size or normalization")
        if any(value is not None and not 0 <= value <= 1 for value in self.thresholds.values()):
            raise ValueError("Thresholds must fall within [0, 1]")
        if self.threshold_status == "missing" and any(value is not None for value in self.thresholds.values()):
            raise ValueError("Missing thresholds cannot carry decision values")
        if self.calibration == "platt" and set(self.calibration_params) != set(LABELS):
            raise ValueError("Platt calibration requires parameters for each label")
        if not self.formats or not self.devices:
            raise ValueError("At least one format and device must be configured")
        for name in (self.checkpoint, self.evaluation_artifact):
            if name and Path(name).name != name:
                raise ValueError("Artifact paths must be adjacent filenames")
        return self


def build_network():
    from torch import nn
    from torchvision.models import resnet18

    network = resnet18(weights=None)
    network.fc = nn.Linear(network.fc.in_features, len(LABELS))
    return network


class Classifier:
    def __init__(self):
        self.manifest_path = Path(os.getenv("NEUROTRACE_MANIFEST", ROOT / "models" / "manifest.json"))
        self.manifest: Manifest | None = None
        self.network = None
        self.reason = "A trained checkpoint and matching SHA-256 model manifest are required."
        self.device = None
        self.lock = RLock()

    def configure(self):
        if not self.manifest_path.is_file():
            return
        try:
            self.manifest = Manifest.model_validate_json(self.manifest_path.read_text())
            checkpoint = self.manifest_path.parent / self.manifest.checkpoint
            if checkpoint.is_symlink() or not checkpoint.is_file():
                self.reason = "The checkpoint listed in the model manifest is missing."
                return
            with checkpoint.open("rb") as stream:
                if os.fstat(stream.fileno()).st_size > 256 * 1024 * 1024:
                    raise ValueError("The checkpoint exceeds the size limit for this architecture")
                digest = hashlib.file_digest(stream, "sha256").hexdigest()
                if digest != self.manifest.sha256:
                    self.reason = "The checkpoint checksum differs from the model manifest."
                    return
                if not importlib.util.find_spec("torch"):
                    self.reason = "Install the optional PyTorch and torchvision dependencies."
                    return
                self.load(stream)
        except (ValueError, OSError, RuntimeError, TypeError, ImportError, EOFError, UnpicklingError, ValidationError) as exc:
            self.reason = "The configured model could not be verified or loaded."
            LOGGER.warning("model_configuration_failed type=%s", type(exc).__name__)

    def load(self, stream):
        import torch

        usable = {"cpu": True, "cuda": torch.cuda.is_available(), "mps": torch.backends.mps.is_available()}
        requested = os.getenv("NEUROTRACE_DEVICE", "auto")
        devices = [requested] if requested != "auto" else ["cuda", "mps", "cpu"]
        self.device = next((d for d in devices if d in self.manifest.devices and usable.get(d)), None)
        if self.device is None:
            raise ValueError("No compatible device")
        stream.seek(0)
        weights = torch.load(stream, weights_only=True, map_location="cpu")
        network = build_network()
        network.load_state_dict(weights, strict=True)
        self.network = network.to(self.device).eval()
        self.reason = ""

    def model_info(self):
        if self.manifest is None:
            return None
        return Model(
            name=self.manifest.name, version=self.manifest.version, architecture="ResNet-18",
            device=self.device, sha256=self.manifest.sha256, threshold_status=self.manifest.threshold_status,
        )

    def require(self, scan):
        if self.network is None or self.manifest is None:
            raise InputError("model_unavailable", self.reason, 503)
        if scan.metadata.format not in self.manifest.formats or np.ptp(scan.pixels) == 0:
            raise InputError("unsupported_model_input", "This input falls outside the configured model's supported inputs.")

    def prepare(self, scan):
        self.require(scan)
        import torch
        return torch.from_numpy(tensor_array(scan, self.manifest.preprocessing)).unsqueeze(0).to(self.device)

    def predict(self, values):
        import torch

        with self.lock, torch.inference_mode():
            logits = self.network(values)[0]
            if self.manifest.calibration == "platt":
                params = torch.tensor([self.manifest.calibration_params[label] for label in LABELS], device=self.device)
                logits = logits * params[:, 0] + params[:, 1]
            scores = torch.sigmoid(logits).cpu().tolist()
        return dict(zip(LABELS, scores, strict=True))

    def explain(self, scan, label):
        import torch

        with self.lock, torch.enable_grad():
            values = self.prepare(scan).requires_grad_(True)
            activations = []

            def capture(_module, _inputs, output):
                activations.append(output)

            handle = self.network.layer4[-1].register_forward_hook(capture)
            try:
                logits = self.network(values)
                activation = activations[0]
                gradient, = torch.autograd.grad(logits[0, list(LABELS).index(label)], activation)
                heat = (gradient.mean(dim=(2, 3), keepdim=True) * activation).sum(dim=1).relu()
                maximum = heat.max().item()
                if not np.isfinite(maximum) or maximum <= 1e-12:
                    raise InputError("empty_explanation", "This class produced no usable Grad-CAM activation.")
                return render_heatmap((heat[0] / maximum).detach().cpu().numpy(), scan.metadata.width, scan.metadata.height)
            finally:
                handle.remove()


def render_heatmap(heatmap, width, height):
    values = np.asarray(
        Image.fromarray(heatmap.astype(np.float32)).resize((width, height), Image.Resampling.BILINEAR)
    ).clip(0, 1)
    rgba = np.stack([
        np.minimum(values * 1.8, 1),
        np.maximum(values * 1.7 - 0.45, 0),
        np.maximum(0.7 - values, 0),
        np.minimum(values * 0.9, 0.85),
    ], axis=-1)
    return Image.fromarray(np.rint(rgba * 255).astype(np.uint8))
