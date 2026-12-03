# Reproducible training

Acquire permitted non-contrast CT and the long-format RSNA labels separately. Release data locally only within the permissions granted by the source. The indexer supports a development subset with `--limit`. A small subset is suitable for pipeline verification.

From the project root, with the optional ML packages installed:

```bash
export NEUROTRACE_DATA_SALT='replace-with-a-private-stable-research-secret'
python -m ml.datasets \
  --images /approved/rsna/stage_2_train \
  --labels /approved/rsna/stage_2_train.csv \
  --out data/rsna-index.jsonl
python -m ml.training \
  --manifest data/rsna-index.jsonl \
  --images /approved/rsna/stage_2_train \
  --config ml/configs/baseline.json \
  --out runs/resnet18-01 \
  --device cpu
```

On PowerShell, set `$env:NEUROTRACE_DATA_SALT = 'replace-with-a-private-stable-research-secret'` and run each command on one line or use PowerShell line continuations. Use `--device auto` to choose CUDA, MPS or CPU. Use a CUDA wheel matching the installed driver. Deterministic kernels may be device-dependent. Record environment and driver details for reproducibility.

The candidate configuration uses seeded patient grouping, approximately 70/15/15 train/validation/test partitions, AdamW, early stopping by validation BCE, and frozen validation thresholds via Youden J. Platt calibration is fit on validation logits when all five labels have both outcomes. Unknown annotations are masked. The verifier checks patient, study and exact decoded image hash separation. No spatial augmentation is applied by default. The run includes history, environment, observed labels, thresholds, calibration, split inventory, best weights and the deployable manifest.

Optional `--cache /restricted/cache` stores preprocessed arrays keyed by source checksum and preprocessing identity. Treat this cache as sensitive image data. Never use the internal test set to tune model parameters, calibration or thresholds.
