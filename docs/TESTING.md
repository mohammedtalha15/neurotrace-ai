# Testing

## Run the checks

Start both services in an isolated test workspace, using the local commands in the [README](../README.md).

```bash
python -m pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q
npm run build --prefix frontend
npm run typecheck --prefix frontend
npm audit --prefix frontend
python -m playwright install chromium
python frontend/tests/browser_qa.py --screenshots /tmp/neurotrace-screenshots
```

Use `--base` for a nondefault frontend URL or `--chromium` for an installed browser. Install the optional ML wheels for the full Python suite. The browser script requires the default unavailable classifier state and deletes the cases it creates. Run it with separate storage so existing research cases cannot affect assertions. The repository has no lint command.

## What the suite covers

- Python checks cover DICOM pixel conversion, transfer syntax, input validation, preview eligibility, thresholds, fixed fixture mapping, PDF/JSON generation, checkpoint checks, patient-disjoint inventory and synthetic Grad-CAM.
- Chromium checks cover public navigation, the anatomy explorer, the preview and comparison slider, workspace search, synthetic cases, image controls, reports and exports, upload validation, replacement intake, theming and case management.
- The image matrix covers 20 rendered states at 1920 × 1080, 1440 × 900, 1280 × 800, 1024 × 768, 768 × 1024 and 390 × 844. It checks document overflow and broken loaded images. [Selected screenshots](screenshots/README.md)

## Software-only model verification

A private CPU test generated 16 synthetic DICOM slices with artificial labels, indexed and split them, trained for one epoch, wrote a checksum-matched artifact, loaded it through the API and produced five scores and an IPH Grad-CAM on synthetic input. The temporary data, weights and artifact stay outside the project and convey no medical performance. [Training](TRAINING.md) · [Evaluation](EVALUATION.md)
