# Project audit

## Baseline

The working tree was clean at `a99f6ef` on `main`. The two upstream commits establish the research application, then add a more capable workstation, gallery, comparison matrix and report review. The baseline production build and Chromium workflow passed. The Vercel landing page loaded, while its `/api/v1/capabilities` endpoint returned HTTP 404. The same endpoint returned 200 through the local Next.js rewrite with FastAPI running.

## Components and execution flow

| Area | Source of truth |
| --- | --- |
| Public site | Next.js App Router with React and TypeScript. Public routes use `components/public.tsx`, local illustrations and a stylesheet scoped to the public frame. |
| Workspace | The catch-all workspace route selects page components. React state manages viewer controls and case selections. Local storage saves theme and sidebar preferences. Zod validates API responses. |
| Cases and images | FastAPI validates byte count, signatures, dimensional bounds and classic CT metadata. SQLite stores case and report records. A case-scoped directory holds source pixels, PNG previews, and explanation images until expiration or deletion. |
| Processing | The frontend creates a case, uploads binary input or selects an explicit fixture, queues analysis, and polls the job. A bounded worker runs decode, manifest-defined preprocessing, classifier and threshold logic. The viewer has a separate windowing path. |
| Model and research | PyTorch and torchvision implement a candidate ResNet-18 with five logits and fresh initialization. NumPy and pydicom handle image data. scikit-learn supports validation rules, calibration and evaluation. The offline scripts produce a checkpoint, manifest and measured evaluation artifact. |
| Explainability | The model route uses selected-class Grad-CAM from the final residual block. The demo reads separately labeled synthetic overlays. Experimental YOLOv10, clustering and SAM2 adapters have no active workspace routes. |
| Reports | The API builds the saved report from typed analysis data. ReportLab renders PDF and the API exports structured JSON. Optional external assistance suggests a validated subtype order. |
| Visual stack | Inter and Space Grotesk are bundled locally. Lucide, Motion and native controls provide icons, transitions and interactions. The original WebP brain and SVG connectome were already shipped. |

[Architecture](ARCHITECTURE.md) · [API](API.md) · [UI sources](UI_COMPONENT_SOURCES.md)

## Feature audit

| Feature | Status | Evidence |
| --- | --- | --- |
| Public pages and workflow preview | Implemented and verified | Navigation, hero toggle, phantom switcher, educational explorer, pipeline and comparison slider exercised in Chromium. |
| Synthetic case analysis | Demonstration only | Two fixed fixtures produce independent scores. The positive case supplies illustrative IPH and IVH overlays. The 0.50 threshold and fixture scores are scripted. |
| Upload, single-slice viewer and case lifecycle | Implemented and verified | Binary validation and classic DICOM decode in Python tests. Chromium exercised PNG validation, preview, viewer controls, case creation, rename, comparison and deletion. |
| Deterministic reporting | Implemented and verified | The saved report renders in the browser, exports to PDF and JSON, and is available from the report library. |
| External report ordering | Implemented but not verified with a live provider | Invalid-response fallback is tested. Live ordering requires API configuration. |
| ResNet-18 loader and inference pipeline | Implemented and verified with synthetic data | The workflow loads a checksum-matched checkpoint, preprocesses DICOM, and computes five independent sigmoid outputs. |
| Medical training, live medical inference and measured performance | Blocked by missing resources | The tracked data and models folders contain instructions and an example manifest. No appropriate dataset, trained medical checkpoint, or linked evaluation artifact was supplied. |
| Train and evaluate candidate | Implemented and verified with synthetic data | Patient-disjoint inventory, masked loss, validation-frozen decisions, checksum binding and evaluation were exercised with a small CPU software experiment. |
| Model readiness and evaluation screen | Implemented and verified for the unavailable state | The API and frontend show readiness from artifacts. The synthetic experiment verified artifact loading through the API. |
| YOLOv10, clustering and SAM2 | Partially implemented | Optional adapters and coordinate or mask contracts exist. Integration into the research case flow requires vetted artifacts and scope review. |
| Multi-slice series, study-level aggregation | Not implemented | Upload and prediction contracts describe a single slice. |
| Shared research tenancy | Not implemented | The application is designed for a local or otherwise isolated research workspace. Case permissions and identities require a deployment layer. |

[Model card](MODEL_CARD.md) · [Evaluation](EVALUATION.md) · [Status](IMPLEMENTATION_STATUS.md)

## Design and workflow findings

The baseline had useful controls and coherent branding. Its hero framed the brain in a heavy viewer panel, dark surface treatments repeated across the public page, and the subtype section used five near-identical cards. The new public design opens the hero composition, alternates dark and pale editorial sections, and pairs the anatomy list with one responsive schematic. Existing synthetic cases and score panels drive the interactive workstation preview.

The mobile navigation previously put its toggle after the revealed links in keyboard order. It now places the toggle first and restores its focus on Escape. The footer demo link now opens the demo directly. A second upload after successful validation now creates a separate case and preserves the first preview. Case-to-case navigation scopes local viewer and report state to the new case. The in-browser report now presents the saved scores and provenance in a print layout and restores the saved review selection when reopened.

## Deployment, performance and technical debt

- The hosted frontend needs a reachable FastAPI service configured at build time through `NEUROTRACE_API_URL`. Keep the research workspace access-controlled. [Security and privacy](SECURITY.md)
- The frontend already has local variable fonts and relatively compact assets. The hero artwork uses the existing WebP and CSS. Public components and styles now load independently of the workspace brand. There is no configured lint task in the baseline. [Testing](TESTING.md)
- Image previews, reports and cases are served on the same API boundary. The single worker intentionally serializes analysis jobs. DICOM window changes generate a fresh server preview. Measure decode, queue time and image memory with an approved cohort before scaling the design. [Architecture](ARCHITECTURE.md)
- The manuscript named in the brief and accompanying project figures were absent. The accessible publication abstract and reference implementation inform the research direction. Their metrics belong to that research. [Research analysis](RESEARCH_ANALYSIS.md)
