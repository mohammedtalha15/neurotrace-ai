import asyncio
import json
import logging
import os
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path
from threading import RLock
from time import perf_counter
from uuid import UUID, uuid4

from fastapi import FastAPI, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from PIL import Image

from . import reporting
from .classifier import ROOT, Classifier
from .contracts import (
    LABELS, Analysis, InputMetadata, CaseCreate, CaseRename, Event, InputError, Label, Model, ReportRequest, Stage, decisions,
)
from .imaging import MAX_BYTES, decode
from .store import Store, utc_now

LOGGER = logging.getLogger("neurotrace.pipeline")
PUBLIC = ROOT / "frontend" / "public"
FIXTURES = {item["id"]: item for item in json.loads((PUBLIC / "demo" / "fixtures.json").read_text())}
ACTIVE_STAGES = {Stage.queued, Stage.decoding, Stage.preprocessing, Stage.classifying, Stage.thresholds, Stage.preparing}
LIMITATIONS = [
    "Experimental single-slice research output. Review the complete examination independently.",
    "Scores are model outputs. A below-threshold score does not exclude hemorrhage.",
    "Saliency indicates influence on the selected class score. Localization requires separate validation.",
]


def create_app(root=None, classifier=None):
    state_dir = Path(root or os.getenv("NEUROTRACE_STORAGE", ROOT / ".runtime"))
    retention = os.getenv("NEUROTRACE_RETAIN_IMAGES") == "1"
    ttl = max(60, int(os.getenv("NEUROTRACE_IMAGE_TTL_SECONDS", "86400" if retention else "3600")))
    model = classifier or Classifier()
    lock = RLock()
    active = set()
    store: Store
    worker: ThreadPoolExecutor

    async def cleanup():
        while True:
            await asyncio.sleep(60)
            with lock:
                store.cleanup(active)

    @asynccontextmanager
    async def lifespan(_app):
        nonlocal store, worker
        store = Store(state_dir, ttl)
        for case in store.list():
            if case["status"] in ACTIVE_STAGES:
                case.update(status=Stage.failed, error="The previous analysis was interrupted. Validate the input again or retry.")
                store.save(case)
        store.cleanup(active)
        if classifier is None:
            model.configure()
        worker = ThreadPoolExecutor(max_workers=1, thread_name_prefix="analysis")
        task = asyncio.create_task(cleanup())
        yield
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)
        worker.shutdown(wait=True, cancel_futures=False)

    app = FastAPI(title=f"{reporting.PRODUCT_NAME} Research API", version="0.1.0", lifespan=lifespan)

    @app.middleware("http")
    async def response_headers(request, call_next):
        origin = request.headers.get("origin")
        allowed = set(os.getenv("NEUROTRACE_ALLOWED_ORIGINS", "http://127.0.0.1:3000,http://localhost:3000").split(","))
        if request.method not in {"GET", "HEAD", "OPTIONS"} and origin and origin not in allowed:
            # The same-origin Next proxy forwards its original Host.
            if origin != f"{request.url.scheme}://{request.headers.get('host')}":
                return JSONResponse({"code": "origin_rejected", "message": "Use the local research workspace."}, 403)
        response = await call_next(request)
        if request.url.path.startswith("/api/v1/"):
            response.headers["Cache-Control"] = "no-store"
            response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.exception_handler(InputError)
    async def input_error(_request, exc):
        return JSONResponse({"code": exc.code, "message": exc.message}, status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def request_error(_request, _exc):
        return JSONResponse({"code": "validation_error", "message": "Request fields are invalid."}, 422)

    @app.exception_handler(Exception)
    async def unexpected(_request, exc):
        LOGGER.error("unhandled_request type=%s", type(exc).__name__)
        return JSONResponse({"code": "internal_error", "message": "The service could not complete this request."}, 500)

    prefix = "/api/v1"

    def present(case):
        preview = case["mode"] == "demo" or store.path(case["id"], "preview.png").is_file()
        return {**case, "preview_available": preview}

    def mutable(case_id):
        case = store.get(case_id)
        if case_id in active:
            raise InputError("case_busy", "Wait for the current case operation to finish.", 409)
        return case

    def result_of(case):
        if not case.get("result"):
            raise InputError("analysis_unavailable", "Complete analysis before requesting results.", 409)
        return case["result"]

    @app.get(prefix + "/health")
    def health():
        return {"status": "ok", "version": app.version}

    @app.get(prefix + "/capabilities")
    def capabilities():
        ready = model.network is not None
        thresholds = bool(ready and all(model.manifest.thresholds.get(label) is not None for label in LABELS))
        return {
            "dicom": True, "classifier": ready, "thresholds": thresholds, "grad_cam": ready,
            "yolo": False, "sam2": False, "template_report": True,
            "llm_report": bool(os.getenv("NEUROTRACE_LLM_KEY") and os.getenv("NEUROTRACE_LLM_MODEL")),
            "demo": True, "series": False, "retention": retention, "image_ttl_seconds": ttl,
            "formats": model.manifest.formats if ready else [], "model_reason": model.reason,
        }

    @app.get(prefix + "/models")
    def models():
        return [{"id": "resnet18", "state": "ready" if model.network is not None else "unavailable",
                 "manifest": model.model_info(), "reason": model.reason}]

    @app.get(prefix + "/models/{model_id}")
    def model_by_id(model_id: str):
        if model_id != "resnet18":
            raise InputError("model_not_found", "Unknown model identifier.", 404)
        return models()[0]

    @app.get(prefix + "/models/{model_id}/evaluation")
    def evaluation(model_id: str):
        model_by_id(model_id)
        manifest = model.manifest
        if manifest and manifest.evaluation_artifact:
            path = model.manifest_path.parent / manifest.evaluation_artifact
            if path.is_file() and not path.is_symlink() and path.stat().st_size <= 15_000_000:
                try:
                    data = json.loads(path.read_text())
                    if (isinstance(data, dict) and data.get("schema_version") == 1 and data.get("checkpoint_sha256") == manifest.sha256
                            and data.get("analysis_unit") == manifest.unit and isinstance(data.get("classes"), dict)):
                        return {"available": True, "artifact": data}
                except (OSError, ValueError, AttributeError):
                    pass
        return {"available": False, "message": "Evaluation results are not yet available."}

    @app.get(prefix + "/demo/cases")
    def demo_cases():
        return [{key: item[key] for key in ("id", "name", "description", "image")} for item in FIXTURES.values()]

    @app.post(prefix + "/cases", status_code=201)
    def create_case(payload: CaseCreate):
        fixture = FIXTURES.get(payload.demo_id) if payload.demo_id else None
        if payload.demo_id and fixture is None:
            raise InputError("unknown_fixture", "Choose an available demonstration case.")
        if fixture is None and not payload.research_consent:
            raise InputError("research_consent_required", "Confirm permission and de-identification before upload.")
        case = {
            "id": str(uuid4()), "name": fixture["name"] if fixture else payload.name.strip() or "Untitled research case",
            "created_at": utc_now(), "mode": "demo" if fixture else "inference",
            "demo_id": payload.demo_id, "analysis_unit": "single_slice",
            "status": Stage.created, "input_metadata": None, "quality_flags": [],
            "result": None, "report": None, "error": None, "job_id": None, "trace": [],
        }
        with lock:
            return present(store.save(case))

    @app.get(prefix + "/cases")
    def cases():
        with lock:
            store.cleanup(active)
            return [present(case) for case in store.list()]

    @app.get(prefix + "/cases/{case_id}")
    def case_by_id(case_id: UUID):
        with lock:
            store.cleanup(active)
            return present(store.get(str(case_id)))

    @app.patch(prefix + "/cases/{case_id}")
    def rename(case_id: UUID, payload: CaseRename):
        with lock:
            case = mutable(str(case_id))
            case["name"] = payload.name.strip() or "Untitled research case"
            return present(store.save(case))

    @app.delete(prefix + "/cases/{case_id}", status_code=204)
    def delete(case_id: UUID):
        with lock:
            mutable(str(case_id))
            store.delete(str(case_id))
        return Response(status_code=204)

    @app.post(prefix + "/cases/{case_id}/upload")
    async def upload(case_id: UUID, request: Request):
        if request.headers.get("content-type", "").split(";")[0] != "application/octet-stream":
            raise InputError("upload_content_type", "Send the validated upload as a binary request.", 415)
        key = str(case_id)
        with lock:
            case = mutable(key)
            if case["mode"] == "demo" or case["status"] == Stage.completed:
                raise InputError("upload_not_allowed", "Create a new research case to upload a different image.", 409)
            active.add(key)
        try:
            length = request.headers.get("content-length", "")
            if length.isdecimal() and int(length) > MAX_BYTES:
                raise InputError("upload_size", "Select an image no larger than 12 MiB.", 413)
            data = bytearray()
            async with asyncio.timeout(25):
                async for chunk in request.stream():
                    if len(data) + len(chunk) > MAX_BYTES:
                        raise InputError("upload_size", "Select an image no larger than 12 MiB.", 413)
                    data.extend(chunk)
            start = perf_counter()
            scan = await asyncio.to_thread(decode, bytes(data))
            preview = BytesIO()
            scan.preview().save(preview, format="PNG")
            with lock:
                store.write(key, "source.bin", data)
                store.write(key, "preview.png", preview.getvalue())
                case.update(
                    status=Stage.validated, input_metadata=scan.metadata.model_dump(mode="json"), error=None,
                    quality_flags=scan.flags, trace=[event("validated", "Input validated and decoded", start)],
                )
                return present(store.save(case))
        except TimeoutError as exc:
            raise InputError("upload_timeout", "Upload took too long. Try a smaller file.", 408) from exc
        finally:
            with lock:
                active.discard(key)

    @app.get(prefix + "/cases/{case_id}/preview")
    def preview(case_id: UUID, center: float | None = Query(None, ge=-2048, le=4096),
                width: float | None = Query(None, ge=1, le=8192)):
        with lock:
            case = store.get(str(case_id))
            store.cleanup(active)
            if case["mode"] == "demo":
                path = PUBLIC / FIXTURES[case["demo_id"]]["image"].lstrip("/")
                return Response(path.read_bytes(), media_type="image/png")
            path = store.path(str(case_id), "source.bin" if center is not None and width is not None else "preview.png")
            if not path.is_file():
                raise InputError("preview_expired", "This preview has expired or was removed.", 404)
            data = path.read_bytes()
        if center is not None and width is not None:
            scan = decode(data)
            if not scan.metadata.hu_available:
                raise InputError("hu_unavailable", "DICOM Hounsfield units are required for window presets.")
            out = BytesIO()
            scan.preview(center, width).save(out, format="PNG")
            data = out.getvalue()
        return Response(data, media_type="image/png")

    def event(stage, detail, started=None):
        return Event(stage=stage, detail=detail,
                     duration_ms=round((perf_counter()-started)*1000, 2) if started is not None else None).model_dump()

    def run_case(key):
        start = perf_counter()
        with lock:
            case = store.get(key)
        events = list(case["trace"])

        def advance(status, detail, started=None):
            events.append(event(status, detail, started))
            with lock:
                case.update(status=status, trace=events)
                store.save(case)

        try:
            advance(Stage.decoding, "Reading the selected source")
            fixture = FIXTURES.get(case["demo_id"])
            phase = perf_counter()
            if fixture:
                metadata = InputMetadata(format="SYNTHETIC", width=512, height=512)
                flags = ["Original synthetic illustration. Scores and overlays are demonstration fixtures."]
                advance(Stage.preprocessing, "Synthetic fixture selected", phase)
                info = Model(name="Demonstration fixture", version="fixture-v1", architecture="Scripted fixture",
                             threshold_status="provisional")
                processing = "Synthetic axial illustration"
                advance(Stage.classifying, "Reading five labeled demonstration scores")
                scores = fixture["scores"]
                thresholds = dict.fromkeys(LABELS, 0.5)
                calibration = "Demo fixture"
                explanations = list(fixture["overlays"])
                limitations = ["Demonstration data uses fixed scores and illustrative overlays."] + LIMITATIONS
            else:
                scan = decode(store.path(key, "source.bin").read_bytes())
                metadata, flags = scan.metadata, scan.flags
                advance(Stage.preprocessing, "Source decoded. Applying configured preprocessing", phase)
                phase = perf_counter()
                values = model.prepare(scan)
                info = model.model_info()
                processing = model.manifest.preprocessing.version
                advance(Stage.classifying, f"Input prepared. Model {info.version} loaded", phase)
                phase = perf_counter()
                scores = model.predict(values)
                events.append(event("predictions", "Five independent model scores computed", phase))
                thresholds = model.manifest.thresholds
                calibration = "Platt calibrated" if model.manifest.calibration == "platt" else "Uncalibrated"
                explanations = []
                limitations = LIMITATIONS + model.manifest.limitations
            advance(Stage.thresholds, "Applying independent thresholds")
            rows, overall = decisions(scores, thresholds)
            advance(Stage.preparing, "Preparing structured results")
            events.append(event(Stage.completed, "Analysis complete", start))
            result = Analysis(
                case_id=key, analysis_id=str(uuid4()), mode=case["mode"], model=info, input_metadata=metadata,
                preprocessing=processing, subtype_predictions=rows, overall_status=overall, calibration_status=calibration,
                quality_flags=flags, explanations=explanations, processing_duration_ms=round((perf_counter()-start)*1000, 2),
                created_at=utc_now(), limitations=limitations, trace=events,
            )
            with lock:
                case.update(status=Stage.completed, result=result.model_dump(mode="json"), trace=events,
                            input_metadata=metadata.model_dump(), quality_flags=flags)
                store.save(case)
        except Exception as exc:
            LOGGER.warning("analysis_failed type=%s", type(exc).__name__)
            message = exc.message if isinstance(exc, InputError) else "The analysis could not complete. Validate the input and retry."
            with lock:
                case.update(status=Stage.failed, error=message, trace=[*events, event(Stage.failed, message)])
                store.save(case)
        finally:
            with lock:
                active.discard(key)

    @app.post(prefix + "/cases/{case_id}/analyse", status_code=202)
    def analyse(case_id: UUID):
        key = str(case_id)
        with lock:
            case = mutable(key)
            if case["status"] == Stage.completed:
                return {"job_id": case["job_id"], "status": case["status"]}
            if case["mode"] == "inference":
                if model.network is None:
                    raise InputError("model_unavailable", model.reason, 503)
                if not case["input_metadata"] or not store.path(key, "source.bin").is_file():
                    raise InputError("upload_required", "Upload and validate a supported image first.", 409)
                if case["input_metadata"]["format"] not in model.manifest.formats:
                    raise InputError("unsupported_model_input", "This image format is outside the model configuration.")
            if sum(item["status"] in ACTIVE_STAGES for item in store.list()) >= 4:
                raise InputError("queue_full", "The research worker is busy. Try again shortly.", 429)
            trace = [item for item in case["trace"] if item["stage"] == "validated"]
            case.update(status=Stage.queued, job_id=str(uuid4()), error=None,
                        trace=[*trace, event(Stage.queued, "Analysis queued")])
            store.save(case)
            active.add(key)
            worker.submit(run_case, key)
            return {"job_id": case["job_id"], "status": case["status"]}

    @app.get(prefix + "/jobs/{job_id}")
    def job(job_id: UUID):
        case = store.job(str(job_id))
        return {"job_id": str(job_id), "case_id": case["id"], "status": case["status"],
                "error": case["error"], "trace": case["trace"]}

    @app.get(prefix + "/cases/{case_id}/results", response_model=Analysis)
    def results(case_id: UUID):
        return result_of(store.get(str(case_id)))

    @app.post(prefix + "/cases/{case_id}/explanations")
    def explanation(case_id: UUID, label: Label):
        key = str(case_id)
        with lock:
            case = mutable(key)
            result = result_of(case)
            if case["mode"] == "demo":
                if label not in FIXTURES[case["demo_id"]]["overlays"]:
                    raise InputError("explanation_unavailable", "This fixture has no overlay for that subtype.", 404)
                return {"label": label, "method": "Demonstration overlay"}
            store.cleanup(active)
            path = store.path(key, "source.bin")
            if not path.is_file() or model.network is None or model.manifest.sha256 != result["model"]["sha256"]:
                raise InputError("explanation_unavailable", "The source image or matching classifier is unavailable.", 409)
            if len(active) >= 4:
                raise InputError("queue_full", "The research worker is busy. Try again shortly.", 429)
            active.add(key)
        try:
            start = perf_counter()
            heatmap = model.explain(decode(path.read_bytes()), label)
            buffer = BytesIO()
            heatmap.save(buffer, format="PNG")
            with lock:
                store.write(key, f"{label}.png", buffer.getvalue())
                result["explanations"] = sorted(set(result["explanations"]) | {label})
                result["trace"].append(event("explanation", f"{label} Grad-CAM generated", start))
                case["trace"] = result["trace"]
                store.save(case)
            return {"label": label, "method": "Grad-CAM"}
        finally:
            with lock:
                active.discard(key)

    @app.get(prefix + "/cases/{case_id}/explanations/{label}")
    def overlay(case_id: UUID, label: Label):
        with lock:
            case = store.get(str(case_id))
            store.cleanup(active)
            result = result_of(case)
            if label in result["explanations"]:
                if case["mode"] == "demo":
                    path = PUBLIC / FIXTURES[case["demo_id"]]["overlays"][label].lstrip("/")
                else:
                    path = store.path(str(case_id), f"{label}.png")
                if path.is_file():
                    return Response(path.read_bytes(), media_type="image/png")
            raise InputError("explanation_unavailable", "This explanation is unavailable.", 404)

    @app.post(prefix + "/cases/{case_id}/report")
    def report(case_id: UUID, payload: ReportRequest):
        key = str(case_id)
        with lock:
            case = mutable(key)
            result = result_of(case)
            active.add(key)
        try:
            start = perf_counter()
            summary = reporting.generate(result, assist=payload.assist, reviewed=payload.reviewed)
            with lock:
                case["report"] = summary
                result["trace"].append(event("report", "Structured summary validated and rendered", start))
                case["trace"] = result["trace"]
                store.save(case)
            return summary
        finally:
            with lock:
                active.discard(key)

    @app.get(prefix + "/cases/{case_id}/report/{file_format}")
    def export(case_id: UUID, file_format: str):
        key = str(case_id)
        with lock:
            case = store.get(key)
            data = case.get("report")
            if not data or file_format not in {"json", "pdf"}:
                raise InputError("report_unavailable", "Generate a research summary before exporting.", 404)
            headers = {"Content-Disposition": f'attachment; filename="{reporting.PRODUCT_SLUG}-{key}.{file_format}"'}
            if file_format == "json":
                return JSONResponse(data, headers=headers)
            store.cleanup(active)
            fixture = FIXTURES.get(case["demo_id"])
            path = PUBLIC / fixture["image"].lstrip("/") if fixture else store.path(key, "preview.png")
            preview_bytes = path.read_bytes() if path.is_file() else None
            label = next(iter(case["result"]["explanations"]), None)
            overlay_bytes = None
            if preview_bytes and label:
                heat = PUBLIC / fixture["overlays"][label].lstrip("/") if fixture else store.path(key, f"{label}.png")
                if heat.is_file():
                    base = Image.open(BytesIO(preview_bytes)).convert("RGBA")
                    merged = Image.alpha_composite(base, Image.open(heat).convert("RGBA"))
                    buffer = BytesIO()
                    merged.save(buffer, format="PNG")
                    overlay_bytes = buffer.getvalue()
        return Response(reporting.pdf(data, preview_bytes, overlay_bytes), media_type="application/pdf", headers=headers)

    return app


app = create_app()
