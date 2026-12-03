# API

FastAPI renders interactive OpenAPI at `http://127.0.0.1:8765/docs`. Paths below are under `/api/v1`. Error responses use `{"code":"…","message":"…"}`.

| Method and path | Purpose |
| --- | --- |
| GET `/health`, `/capabilities` | Service reachability and capability readiness. |
| GET `/models`, `/models/resnet18`, `/models/resnet18/evaluation` | Model metadata, artifact readiness and bound evaluation. |
| GET `/demo/cases` | Explicitly selectable demo fixtures. |
| POST `/cases` | Create using `demo_id`, or supply `research_consent:true` for uploads. |
| GET `/cases`, GET/PATCH/DELETE `/cases/{id}` | List, read, rename or remove a case. |
| POST `/cases/{id}/upload` | Stream one file with `Content-Type: application/octet-stream`. |
| GET `/cases/{id}/preview` | Decoded PNG preview. Supply both `center` and `width` to select a DICOM display window. |
| POST `/cases/{id}/analyse` | Start a bounded analysis job. Returns 202 and a job ID. |
| GET `/jobs/{id}`, `/cases/{id}/results` | Current job state and typed completed result. |
| POST `/cases/{id}/explanations?label=IPH` | Generate or select a supported class-specific explanation. |
| GET `/cases/{id}/explanations/{label}` | Source-aligned PNG overlay. |
| POST `/cases/{id}/report` | Render a summary. Accepts optional `assist` and `reviewed` booleans. |
| GET `/cases/{id}/report/pdf`, `/cases/{id}/report/json` | Download generated report data. |

Examples:

```bash
curl http://127.0.0.1:8765/api/v1/capabilities
curl -X POST http://127.0.0.1:8765/api/v1/cases -H 'Content-Type: application/json' -d '{"demo_id":"axial-01"}'
```

The results contract identifies the scope, mode, calibration and model provenance. Individual scores and thresholds may be null. Missing thresholds yield an unable-to-assess overall result. Status 409 indicates a prerequisite or case operation conflict. Status 415 covers unsupported formats, 413 bounds files, 422 reports invalid input and 503 signals missing model readiness.
