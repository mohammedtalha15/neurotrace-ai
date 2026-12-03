# Model artifacts

Install a trusted trained ResNet-18 state dict with its generated `manifest.json`, checksum and preprocessing configuration. Point `NEUROTRACE_MANIFEST` to that manifest and restart the backend. The checkpoint and evaluation filenames are adjacent to the manifest. The manifest's label order is EDH, IPH, IVH, SAH, SDH.

`manifest.example.json` documents the accepted structure. Use the output of `python -m ml.training` to populate real artifacts. Keep credentials, restricted datasets and unlicensed checkpoints outside the repository.

The optional `backend.app.vision` module supplies an ONNX YOLOv10 adapter, crop clustering and a typed SAM2 predictor adapter. These research extensions require verified compatible weights, source permissions and independent localization tests. Local API capability flags are unavailable until the extensions are provisioned and wired.
