from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, FiniteFloat

LABELS = {
    "EDH": "Epidural hemorrhage",
    "IPH": "Intraparenchymal hemorrhage",
    "IVH": "Intraventricular hemorrhage",
    "SAH": "Subarachnoid hemorrhage",
    "SDH": "Subdural hemorrhage",
}
Label = Literal["EDH", "IPH", "IVH", "SAH", "SDH"]
Score = FiniteFloat


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Mode(StrEnum):
    demo = "demo"
    inference = "inference"


class Stage(StrEnum):
    created = "created"
    validated = "validated"
    queued = "queued"
    decoding = "decoding"
    preprocessing = "preprocessing"
    classifying = "classifying"
    thresholds = "thresholds"
    preparing = "preparing"
    completed = "completed"
    failed = "failed"


class Decision(StrEnum):
    above = "above_threshold"
    below = "below_threshold"
    unavailable = "unavailable"


class Overall(StrEnum):
    positive = "positive"
    negative = "negative"
    unavailable = "unable_to_assess"


class InputMetadata(Contract):
    format: Literal["PNG", "JPEG", "DICOM", "SYNTHETIC"]
    width: int
    height: int
    bytes: int | None = None
    hu_available: bool = False
    photometric: str | None = None
    slice_position: tuple[float, float, float] | None = None
    spacing_mm: tuple[float, float] | None = None
    orientation: tuple[float, float, float, float, float, float] | None = None


class Prediction(Contract):
    label: Label
    name: str
    score: Score | None = Field(ge=0, le=1)
    threshold: Score | None = Field(ge=0, le=1)
    decision: Decision


class Model(Contract):
    name: str
    version: str
    architecture: str
    device: str | None = None
    sha256: str | None = None
    threshold_status: str


class Event(Contract):
    stage: str
    detail: str
    duration_ms: float | None = None


class Analysis(Contract):
    case_id: str
    analysis_id: str
    status: Literal["completed"] = "completed"
    mode: Mode
    analysis_unit: Literal["single_slice"] = "single_slice"
    model: Model
    input_metadata: InputMetadata
    preprocessing: str
    subtype_predictions: list[Prediction]
    overall_status: Overall
    calibration_status: str
    quality_flags: list[str]
    explanations: list[Label] = Field(default_factory=list)
    processing_duration_ms: float
    created_at: str
    limitations: list[str]
    trace: list[Event]


class CaseCreate(Contract):
    name: str = Field(default="Untitled research case", min_length=1, max_length=100)
    demo_id: str | None = None
    research_consent: bool = False


class CaseRename(Contract):
    name: str = Field(min_length=1, max_length=100)


class ReportRequest(Contract):
    assist: bool = False
    reviewed: bool = False


class InputError(Exception):
    def __init__(self, code: str, message: str, status: int = 422):
        self.code = code
        self.message = message
        self.status = status
        super().__init__(message)


def decisions(scores, thresholds):
    rows = []
    for label, name in LABELS.items():
        score = scores.get(label)
        threshold = thresholds.get(label)
        decision = Decision.unavailable
        if threshold is not None and score is not None:
            decision = Decision.above if score >= threshold else Decision.below
        rows.append(Prediction(label=label, name=name, score=score, threshold=threshold, decision=decision))
    if any(row.decision == Decision.unavailable for row in rows):
        return rows, Overall.unavailable
    return rows, Overall.positive if any(row.decision == Decision.above for row in rows) else Overall.negative
