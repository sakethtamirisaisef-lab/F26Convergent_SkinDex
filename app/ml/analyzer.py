"""Skin model inference with ONNX Runtime.

Point MODEL_DIR at a folder containing:
  model.onnx  - exported from PyTorch (torch.onnx.export), input [N, 3, H, W] float32
  model.json  - metadata, e.g.
    {
      "version": "skin-v1.2",
      "input_size": 224,
      "mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225],
      "activation": "sigmoid",               # "sigmoid" = multi-label, "softmax" = one class
      "labels": [{"id": "acne", "name": "Breakouts"}, {"id": "redness", "name": "Redness"}, ...],
      "display_threshold": 0.35,             # findings shown to the patient
      "flag_labels": ["suspicious_lesion"],  # labels that suggest seeing a dermatologist
      "flag_threshold": 0.6
    }
Export from the training repo with the same preprocessing you trained with.
"""
from __future__ import annotations

import json
import threading
import time
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Protocol

import numpy as np
from PIL import Image

from ..config import settings


@dataclass
class Result:
    scores: dict[str, float]
    findings: list[dict]
    flagged: bool
    latency_ms: float


class Analyzer(Protocol):
    version: str
    def analyze(self, img: Image.Image) -> Result: ...


class OnnxAnalyzer:
    def __init__(self, model_dir: str | Path):
        import onnxruntime as ort  # imported lazily so the API boots without it if no model is set

        d = Path(model_dir)
        meta = json.loads((d / "model.json").read_text())
        self.version: str = meta["version"]
        self.size: int = int(meta.get("input_size", 224))
        self.mean = np.array(meta.get("mean", [0.485, 0.456, 0.406]), dtype=np.float32).reshape(3, 1, 1)
        self.std = np.array(meta.get("std", [0.229, 0.224, 0.225]), dtype=np.float32).reshape(3, 1, 1)
        self.activation: str = meta.get("activation", "sigmoid")
        self.labels: list[dict] = meta["labels"]
        self.display_threshold = float(meta.get("display_threshold", 0.35))
        self.flag_labels = set(meta.get("flag_labels", []))
        self.flag_threshold = float(meta.get("flag_threshold", 0.6))

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 2
        self.session = ort.InferenceSession(str(d / "model.onnx"), opts, providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name
        self.lock = threading.Lock()

    def preprocess(self, img: Image.Image) -> np.ndarray:
        w, h = img.size
        side = min(w, h)
        img = img.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
        img = img.resize((self.size, self.size), Image.Resampling.BICUBIC)
        x = np.asarray(img, dtype=np.float32).transpose(2, 0, 1) / 255.0
        return ((x - self.mean) / self.std)[None].astype(np.float32)

    def analyze(self, img: Image.Image) -> Result:
        t0 = time.perf_counter()
        x = self.preprocess(img)
        with self.lock:
            logits = self.session.run(None, {self.input_name: x})[0][0].astype(np.float64)
        if self.activation == "softmax":
            e = np.exp(logits - logits.max())
            probs = e / e.sum()
        else:
            probs = 1 / (1 + np.exp(-logits))
        scores = {lab["id"]: round(float(p), 4) for lab, p in zip(self.labels, probs)}
        names = {lab["id"]: lab.get("name", lab["id"]) for lab in self.labels}
        findings = [{"id": k, "name": names[k], "score": v}
                    for k, v in sorted(scores.items(), key=lambda kv: -kv[1])
                    if v >= self.display_threshold][:3]
        flagged = any(scores.get(k, 0) >= self.flag_threshold for k in self.flag_labels)
        return Result(scores, findings, flagged, round((time.perf_counter() - t0) * 1000, 1))


_override: Analyzer | None = None


def set_analyzer(a: Analyzer | None) -> None:
    """For tests: swap in a fake model."""
    global _override
    _override = a
    _load.cache_clear()


@lru_cache(maxsize=1)
def _load() -> Analyzer | None:
    if _override is not None:
        return _override
    if not settings.model_dir:
        return None
    return OnnxAnalyzer(settings.model_dir)


def get_analyzer() -> Analyzer | None:
    return _load()
