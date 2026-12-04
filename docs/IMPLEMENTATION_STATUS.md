# Implementation status

| Capability | Status | Evidence or prerequisite |
| --- | --- | --- |
| Public site and workspace | Implemented and tested | Next.js production build, keyboard and viewport checks, public and workspace navigation. |
| Demo workflow | Implemented and tested | Two fixture cases, positive and negative rule states, viewer overlays, trace, PDF/JSON export, rename, compare and delete. |
| Single-slice validation and viewer | Implemented and tested | PNG/JPEG validation and uncompressed classic CT DICOM checks. Viewer display controls remain independent of model preprocessing. |
| Candidate single-slice classifier | Implemented and software tested. Requires checkpoint. | Verified loader, independent sigmoid, fixed output order, threshold and calibration handling. Synthetic smoke tests cover software integration. |
| Grad-CAM | Implemented and software tested. Requires checkpoint. | Alignment, gradients and unavailable activation paths exercised with synthetic weights. Clinical faithfulness unmeasured. |
| Dataset engineering and training | Implemented and software tested. Requires dataset. | Pseudonymized patient-disjoint inventory, masked training, frozen validation rules and reproducible run artifacts. One synthetic CPU smoke run. |
| Evaluation | Implemented and software tested. Requires dataset and checkpoint. | Metrics, curves, missing-value handling, patient bootstrap and artifact import. No medical evaluation supplied. |
| Deterministic reporting | Implemented and tested | Structured report validation, PDF and JSON downloads, and numeric consistency. |
| Optional LLM report ordering | Requires API configuration | Strict schema and local fallback tested with a rejected response fixture. Live provider use needs an enabled account and model. |
| YOLOv10, clustering and SAM2 | Experimental adapter layer | Coordinate and mask contract tests. Requires vetted detector and segmenter artifacts, licensing review and API/UI integration. |
| Multi-slice preview and study-level scoring | Planned | Series sorting, validated study-level aggregation and threshold selection require additional data and evaluation. |
| Clinical workflow and pre-event risk research | Outside current implementation | Separate protocols and evidence are required. |

## Verification on 2026-12-04

- The baseline at `a99f6ef` passed the Next.js production build and the original Chromium workflow. The updated frontend passed production build, TypeScript checking, and npm audit.
- The Python suite passed all 21 backend and ML tests. Starlette emitted one deprecation warning about its test client.
- Chromium exercised the complete demonstration and upload workflow on the updated production build, with 120 captures across 20 route states at six viewport sizes. The local development server also hydrated the workspace and connected to its API. [Testing](TESTING.md) · [Screenshots](screenshots/README.md)
- A fresh software-only CPU run trained one epoch on 16 synthetic DICOM slices and exercised evaluation artifact loading, inference and IPH Grad-CAM through the FastAPI service. The default workspace kept classifier readiness unavailable. [Testing](TESTING.md)
- The live Vercel landing page responded while `/api/v1/capabilities` returned 404. The authenticated development preview runs against a separate local API and test store. [Project audit](PROJECT_AUDIT.md)

## Environment and prior verification

Python 3.12.14, Node.js 24.22.3, Next.js 16.5.0, React 19.2.7, FastAPI 0.141.1, Pydantic 2.13.4, Uvicorn 0.52.1, NumPy 2.3.5, Pillow 13.0.0, pydicom 3.0.1, ReportLab 4.4.4, pytest 9.0.2, scikit-learn 1.8.0, PyTorch 2.12.1+cpu, torchvision 0.27.1+cpu and Playwright 1.62.0. Frontend dependencies are resolved in `frontend/package-lock.json`. The example manifest contains a placeholder SHA-256. No medical checkpoint hash or performance artifact is supplied.

The uploaded brief referred to a manuscript and reference screenshots. These materials were absent. See [Research analysis](RESEARCH_ANALYSIS.md) for inspected sources and access limits.

### Prior verification

- The backend and ML suite passed all 21 tests. Starlette emitted one dependency deprecation warning about its test client.
- The Next.js production build and TypeScript check succeeded. The frontend npm audit reported zero known vulnerabilities for its resolved dependency graph.
- Chromium completed the public navigation and demo flow through reports, PDF/JSON downloads, comparison and deletion. Additional browser checks covered upload validation, missing-model behavior, responsive navigation, keyboard shortcuts and theme selection.
- The viewport sweep captured 68 images across 17 route states at 1440 × 900, 1920 × 1080, 1024 × 768 and 390 × 844. The route sheets were visually reviewed. The upload path accepted an 11,776,356-byte synthetic PNG through the frontend.
- The isolated CPU training smoke run wrote a checksum-verified checkpoint and a matching evaluation artifact. An isolated API instance loaded both, ran the real software inference path on synthetic DICOM and served the matching artifact. The evaluation UI rendered the synthetic artifact in a browser test. The shipped workspace keeps medical model and evaluation readiness unavailable.

[Interface screenshots](screenshots/README.md)
