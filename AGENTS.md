# NeuroTrace AI

NeuroTrace is a research and education prototype for single-slice non-contrast head CT. Start with [the project audit](docs/PROJECT_AUDIT.md), [implementation status](docs/IMPLEMENTATION_STATUS.md), and [architecture](docs/ARCHITECTURE.md).

## Work locally

- Use Node.js 22 or later and Python 3.12. Install frontend dependencies with `npm ci --prefix frontend` and Python dependencies with `python -m pip install -r backend/requirements-dev.txt` inside a virtual environment.
- Run `python scripts/dev.py` from the repository root. The frontend defaults to port 3000 and FastAPI to 8765. The launcher loads `.env`. Independent processes need their own environment variables.
- Follow `frontend/AGENTS.md` for the installed Next.js version. Run the production build and browser checks for route, interaction, or CSS changes. Use an isolated `NEUROTRACE_STORAGE` and synthetic samples. [Testing](docs/TESTING.md)

## Architecture and conventions

- Keep Next.js routes under `frontend/app`, the workspace under `/workspace`, and typed frontend requests under `frontend/lib/api.ts`. API requests use the same-origin `/api/v1` rewrite.
- Keep the FastAPI service single-process for its local SQLite store, case locks, and bounded analysis worker. Validate input and preserve consistent case state before updating results or reports.
- Use shared CSS tokens. Public pages use editorial spacing and original, labeled imagery. Workspace pages use stable panels, visible focus, text with status colors, and an unobstructed preview. Preserve both workspace themes and reduced-motion behavior.
- Use explicit demo fixture IDs. The arbitrary upload path must require the actual model, supported file format, and verified manifest before producing scores or Grad-CAM.
- Preserve independent EDH, IPH, IVH, SAH, and SDH scores, the single-slice scope, and model provenance. Keep windowing for display separate from manifest-defined model inputs.
- Keep checkpoints, medical data, SQLite stores, and secrets out of Git. Document the exact source and scope of any model or evaluation output. Use the included synthetic slices for screenshots.
- Keep external report assistance opt-in and constrained to subtype ordering. Protect the local research workspace with authentication and authorization before any shared deployment. [Security and privacy](docs/SECURITY.md)
