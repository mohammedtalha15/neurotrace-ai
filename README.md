# NeuroTrace AI

**See beyond the scan.** NeuroTrace AI is an experimental research prototype for inspecting non-contrast head CT and studying five intracranial hemorrhage subtypes. It combines an editorial public site, a CT research workstation, a versioned Python API, and separate training and evaluation tools.

Run an end-to-end demonstration using one of two original synthetic slice illustrations. Live inference activates once a compatible, trained checkpoint and its preprocessing manifest pass verification. The distribution contains no medical dataset, trained checkpoint or clinical validation results.

## Start locally

Use Python 3.12 and Node.js 22 or newer. Python 3.12.14 and Node.js 24.22.3 were used for verification.

macOS or Linux:

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
npm ci --prefix frontend
python scripts/dev.py
```

Windows PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm ci --prefix frontend
.\.venv\Scripts\python.exe scripts/dev.py
```

Open http://127.0.0.1:3000 and choose **Launch workspace**. FastAPI serves OpenAPI at http://127.0.0.1:8765/docs. Use `python scripts/dev.py --port 3001 --api-port 8766` if the defaults are occupied. Ctrl+C stops both services.

For a production-mode local frontend, run `npm run build --prefix frontend` and `npm run start --prefix frontend` while FastAPI runs in another terminal:

```bash
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8765 --no-access-log
```

Copy `.env.example` to `.env` to set overrides for the combined launcher. When starting services separately, set variables in each process environment. Change `NEXT_PUBLIC_PRODUCT_NAME` to update the interface wordmark, page titles and exported report branding. Rebuild when changing public Next.js variables for a production-mode frontend.

## Use the demonstration

1. Open **Workspace → New analysis → Demo cases** and choose **Axial phantom · 01**.
2. Run the demo and inspect the five independent score bars. IPH and IVH cross the provisional fixture thresholds.
3. Zoom, pan, reset, or switch between the original slice and the illustrative overlay.
4. Generate a research report and download its PDF and JSON exports.
5. Run **Axial phantom · 02** for an example with all scores below threshold. Compare the two cases from the library.

The upload workflow validates a single uncompressed CT DICOM or supported PNG/JPEG on the server. Inference accepts only the formats in the loaded model manifest. The viewer uses a separate display pipeline. See [Demo guide](docs/DEMO_GUIDE.md) and [Security and privacy](docs/SECURITY.md).

## Model, data and evaluation

Install the optional pinned ML packages with `python -m pip install -r ml/requirements.txt`. For Linux x86-64 CPU-only PyTorch, select its CPU wheel index:

```bash
python -m pip install torch==2.12.1+cpu torchvision==0.27.1+cpu --index-url https://download.pytorch.org/whl/cpu
python -m pip install scikit-learn==1.8.0
```

Set `NEUROTRACE_MANIFEST` to a verified run's `manifest.json` and restart the backend. The training script emits the checkpoint digest and its matching preprocessing and prediction rules. CPU, CUDA and MPS are available subject to the PyTorch installation and manifest. Use `NEUROTRACE_DEVICE=cpu` for CPU-only execution.

Study provenance and access rules before acquiring data. Follow the [dataset card](docs/DATASET_CARD.md), [training commands](docs/TRAINING.md), [evaluation protocol](docs/EVALUATION.md) and [model card](docs/MODEL_CARD.md). The evaluation screen displays imported artifacts tied to the configured model hash. Software checks using synthetic inputs are recorded separately.

Deterministic reports require no external service. Set `NEUROTRACE_LLM_KEY` and `NEUROTRACE_LLM_MODEL` to activate optional OpenAI report ordering. The user opts in per report. Only the slice scope, subtype scores and decision states are sent. The JSON report and PDF always use validated local numbers.

## Project map

```text
frontend/  Next.js App Router, public pages, research workspace, viewer, synthetic fixtures, browser checks
backend/   FastAPI, SQLite case store, preprocessing, inference, Grad-CAM, PDF/JSON reporting, tests
ml/        RSNA inventory and split tooling, candidate training, calibration and evaluation
models/    Example manifest and model integration notes
data/      Instructions for externally acquired datasets
docs/      Research, design, architecture, API, model, data, training, security and verification
scripts/   Cross-platform launcher and original illustration generator
```

```mermaid
flowchart LR
  CT[CT slice] --> V[Validation]
  V --> P[Manifest preprocessing]
  P --> M[ResNet-18 classifier]
  M --> D[Five subtype decisions]
  M --> G[Class-specific Grad-CAM]
  D --> R[Structured report]
  G --> W[CT viewer]
  F[Synthetic fixture] --> W
  F --> R
  R --> E[PDF and JSON]
```

[Project audit](docs/PROJECT_AUDIT.md) · [Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Implementation status](docs/IMPLEMENTATION_STATUS.md) · [Research analysis](docs/RESEARCH_ANALYSIS.md) · [Design reference](docs/DESIGN_REFERENCE.md) · [UI sources](docs/UI_COMPONENT_SOURCES.md) · [Changelog](docs/CHANGELOG.md)

## Interface screenshots

The screenshot index includes before and after landing views, the workspace, and the research report. [Screenshots](docs/screenshots/README.md)

## Verification commands

```bash
python -m pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q
npm run typecheck --prefix frontend
npm run build --prefix frontend
python -m playwright install chromium
python frontend/tests/browser_qa.py --screenshots /tmp/neurotrace-screenshots
```

Run browser checks with both local services running and an empty test workspace. To use system Chromium, pass `--chromium /usr/bin/chromium`. ML-only tests skip if optional packages are absent. [Testing](docs/TESTING.md)

If the workspace displays **Offline**, verify the backend health response on port 8765 and the frontend rewrite origin. If **Classifier unavailable** appears, inspect the manifest and verify the trained checkpoint SHA-256. If a preview expires, start a new upload or review the structured results already saved. DICOM transfer support is limited to uncompressed little-endian classic CT.

## Research references

The architecture was informed by the published ICH framework and its public reference repository. [Publication](https://doi.org/10.1007/978-3-032-06004-4_1) · [Reference repository](https://github.com/Shashwathp/Explainable-ICH-Detection-with-LLM-Agents)

The report and dashboard are for research and education. Clinical deployment, diagnosis and treatment decisions are outside this software prototype's evidence and scope.
