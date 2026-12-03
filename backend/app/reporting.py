import json
import os
from io import BytesIO
from re import sub
from xml.sax.saxutils import escape

import httpx
from pydantic import Field, ValidationError
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Image as PDFImage
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .contracts import LABELS, Analysis, Contract, Label
from .store import utc_now

PRODUCT_NAME = os.getenv("NEXT_PUBLIC_PRODUCT_NAME", "").strip() or "NeuroTrace AI"
PRODUCT_SLUG = sub(r"[^a-z0-9]+", "-", PRODUCT_NAME.lower()).strip("-") or "neurotrace"
NOTICE = "AI-generated research summary. Requires review by a qualified clinician. Not a clinical diagnostic report."
STATUS = {"positive": "Model flag: ICH positive", "negative": "Model flag: ICH negative",
          "unable_to_assess": "Unable to assess"}


class ReportOrder(Contract):
    labels: list[Label] = Field(min_length=5, max_length=5)


def optional_order(analysis):
    key = os.getenv("NEUROTRACE_LLM_KEY")
    model = os.getenv("NEUROTRACE_LLM_MODEL")
    if not key or not model:
        return None
    payload = {
        "analysis_unit": analysis.analysis_unit,
        "scores": {row.label: row.score for row in analysis.subtype_predictions},
        "decisions": {row.label: row.decision for row in analysis.subtype_predictions},
    }
    try:
        response = httpx.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {key}"},
            json={
                "model": model, "max_completion_tokens": 220,
                "messages": [
                    {"role": "system", "content": "Order the five supplied label codes, placing above-threshold labels first. Return each exactly once."},
                    {"role": "user", "content": json.dumps(payload)},
                ],
                "response_format": {"type": "json_schema", "json_schema": {
                    "name": "report_order", "strict": True,
                    "schema": {"type": "object", "additionalProperties": False, "required": ["labels"],
                               "properties": {"labels": {"type": "array", "items": {"type": "string", "enum": list(LABELS)}}}},
                }},
            },
            timeout=8, follow_redirects=False,
        )
        response.raise_for_status()
        order = ReportOrder.model_validate_json(response.json()["choices"][0]["message"]["content"]).labels
        if set(order) == set(LABELS):
            outcomes = {row.label: row.decision == "above_threshold" for row in analysis.subtype_predictions}
            if [outcomes[label] for label in order] == sorted(outcomes.values(), reverse=True):
                return order
    except (httpx.HTTPError, ValidationError, KeyError, IndexError, TypeError, ValueError):
        pass
    return None


def generate(analysis_record, *, assist=False, reviewed=False):
    result = Analysis.model_validate(analysis_record)
    order = optional_order(result) if assist else None
    names = {row.label: row for row in result.subtype_predictions}
    ordered = [names[label] for label in (order or LABELS)]
    flag = STATUS[result.overall_status]
    prefix = "Demonstration data. " if result.mode == "demo" else ""
    scope = "Single-slice research analysis"
    scores = "\n".join(
        f"{row.label} ({row.name}): {number(row.score)} | threshold {number(row.threshold)} | {row.decision.replace('_', ' ')}"
        for row in ordered
    )
    summary = f"{prefix}{scope}. {flag}.\n{scores}\n{NOTICE}"
    return {
        "product": PRODUCT_NAME, "case_id": result.case_id, "created_at": utc_now(), "mode": result.mode,
        "analysis_unit": result.analysis_unit, "analysis_id": result.analysis_id,
        "model": result.model.model_dump(mode="json"), "calibration_status": result.calibration_status,
        "overall_status": result.overall_status, "overall_label": flag, "review_status": "Marked reviewed" if reviewed else "Pending review",
        "generator": "Schema-validated assisted ordering" if order else "Deterministic template",
        "notice": NOTICE, "summary": summary, "predictions": [row.model_dump(mode="json") for row in ordered],
        "input_metadata": result.input_metadata.model_dump(mode="json"), "quality_flags": result.quality_flags,
        "methodology": result.preprocessing, "limitations": result.limitations, "explanations": result.explanations,
    }


def number(value):
    return "Unavailable" if value is None else format(value, ".6g")


def pdf(report, preview=None, overlay=None):
    styles = getSampleStyleSheet()
    out = BytesIO()
    product = report.get("product", PRODUCT_NAME)
    doc = SimpleDocTemplate(out, title=f"{product} research summary", author=product,
                            topMargin=44, bottomMargin=44)
    story = [
        Paragraph(escape(product), styles["Title"]),
        Paragraph("Demonstration data" if report["mode"] == "demo" else "Experimental model output", styles["Heading2"]),
        Paragraph("Research summary", styles["Heading1"]),
        Paragraph(escape(report["notice"]), styles["BodyText"]),
        Spacer(1, 10),
        Paragraph(escape(f"Case {report['case_id']} · {report['created_at']}"), styles["BodyText"]),
        Paragraph(escape(f"Single slice · {report['model']['version']} · {report['review_status']}"), styles["BodyText"]),
        Paragraph(escape(report["overall_label"]), styles["Heading2"]),
    ]
    rows = [["Subtype", "Score", "Threshold", "Outcome"]] + [
        [row["label"], number(row["score"]), number(row["threshold"]), row["decision"].replace("_", " ")]
        for row in report["predictions"]
    ]
    table = Table(rows, hAlign="LEFT", colWidths=[70, 85, 100, 125])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#15313b")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f2f7f7"), colors.white]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.extend([table, Spacer(1, 10)])
    images = []
    for content in (preview, overlay):
        if content:
            image = PDFImage(BytesIO(content), width=130, height=130, kind="proportional")
            images.append(image)
    if images:
        story.extend([Table([images], hAlign="LEFT"),
                      Paragraph("Synthetic illustration and optional fixture overlay." if report["mode"] == "demo"
                                else "Source preview and optional class-specific Grad-CAM.", styles["BodyText"])])
    story.append(Paragraph("Method and limitations", styles["Heading2"]))
    for text in [report["methodology"], f"Calibration: {report['calibration_status']}",
                 *report["quality_flags"], *report["limitations"]]:
        story.append(Paragraph(escape(text), styles["BodyText"]))
    doc.build(story)
    return out.getvalue()
