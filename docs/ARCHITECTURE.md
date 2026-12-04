# Architecture

Next.js serves the public routes and the research workspace. Its same-origin API rewrite forwards `/api/v1` to FastAPI. The browser sends uploads directly as bounded binary requests and polls the case's job for operational state. Images and explanations are fetched with cache disabled.

The public frame applies its own palette and layout rules. The workspace imports a standalone brand component and keeps case interactions in the workspace route bundle. Configure `NEUROTRACE_API_URL` in the Vercel production environment and redeploy to connect to an authorized FastAPI deployment. Vercel builds missing this setting return HTTP 503 for workspace API requests. The local launcher retains its loopback default. The public `/demo` route reads the bundled synthetic cases directly and stays available during an API outage. [Security and privacy](SECURITY.md)

The backend validates a permitted input, writes randomized case-scoped temporary files and records a stable case ID in SQLite. A single queued analysis worker executes typed preprocessing, inference and decision operations. Per-case locks stop conflicting uploads, analysis, explanations, reporting and deletion. An interrupted analysis becomes retryable on backend startup. The service is designed for a single process.

For a real analysis, the manifest identifies the candidate ResNet-18, output order, RGB channel semantics, normalization, trained checkpoint checksum, calibration and thresholds. Inference calls sigmoid once per logit. A class-specific Grad-CAM runs with gradients enabled, captures the final residual block and maps activations back to the source dimensions. The viewer retains independent display controls.

Demo runs resolve a fixed fixture ID into matching original synthetic pixels, fixed scores and optional overlays. The arbitrary image upload path stays in inference mode.

The report builder reads validated analysis data and renders a structured summary. The optional external adapter supplies only a validated ordering suggestion. The response schema constrains labels and rejects duplicates or inconsistent ordering. A deterministic fallback handles errors. The browser renders the saved predictions and provenance in a print layout. Export builders render files from the same saved report and accessible source previews.

The offline ML package produces split inventories, checkpoint state dicts, validation-derived thresholds, optional calibration and independently run evaluation files. These artifacts can be installed through the same manifest consumed by the API.
