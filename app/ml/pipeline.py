"""Runs the model on a new check-in and stores the result. Called as a background task."""
from __future__ import annotations

import logging
import uuid

from PIL import Image

from ..db import Analysis, SessionLocal, utcnow
from .analyzer import get_analyzer

log = logging.getLogger("skindex.ml")


def run_analysis(entry_id: uuid.UUID, image: Image.Image) -> None:
    db = SessionLocal()
    try:
        row = db.query(Analysis).filter_by(entry_id=entry_id).one_or_none()
        if row is None:
            return  # entry deleted before we got to it
        analyzer = get_analyzer()
        if analyzer is None:
            row.status = "skipped"
        else:
            try:
                res = analyzer.analyze(image)
                row.status, row.model_version = "done", analyzer.version
                row.scores, row.findings, row.flagged, row.latency_ms = res.scores, res.findings, res.flagged, res.latency_ms
            except Exception as exc:  # never let a model error lose the check-in
                log.exception("analysis failed for entry %s", entry_id)
                row.status, row.error = "failed", type(exc).__name__
        row.completed_at = utcnow()
        db.commit()
    finally:
        db.close()
