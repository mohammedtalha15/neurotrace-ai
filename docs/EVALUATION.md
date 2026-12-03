# Evaluation protocol

Evaluate after checkpoint selection and rule freezing. The script verifies the locked internal partition and checkpoint provenance before computing metrics.

```bash
python -m ml.evaluation \
  --model runs/resnet18-01/manifest.json \
  --manifest data/rsna-index.jsonl \
  --images /approved/rsna/stage_2_train \
  --split test \
  --bootstrap 200
```

It emits `evaluation-test.json` with slice and group counts, five sets of discrimination and calibration measures, binary confusion matrices, reliability points, learning history and bootstrap intervals. Missing labels and undefined values remain null. Bootstrap sampling resamples patients with replacement and carries their observed slices together. PR-AUC is summarized as average precision. ECE uses ten equal-width score bins.

Use an approved independent cohort with compatible slice annotations and a separately reviewed label mapping. The inventory format requires distinct provenance and consistent pseudonymization for linkage checks. Pass `--split external` and a reviewed external inventory. Set the manifest's `evaluation_artifact` to the adjacent JSON file you want to display. Retrain or tune against the validation partition only. The external cohort should include clinically relevant acquisition diversity, and duplicate detection needs both technical matching and cohort provenance checks.

A CPU software smoke run indexed 16 synthetic DICOM slices, trained for one epoch and emitted a locked-partition evaluation artifact. It verified the artifact pipeline. The test checkpoint and its synthetic metrics are excluded from the distributed project and dashboard.

[CLAIM 2024](https://doi.org/10.1148/ryai.240300) · [DECIDE-AI](https://doi.org/10.1038/s41591-022-01772-9)
