# Candidate baseline model card

| Field | Description |
| --- | --- |
| Product | NeuroTrace AI |
| Intended use | Research software and educational demonstration of CT slice classification |
| Prediction unit | One non-contrast axial or near-axial classic head CT slice |
| Architecture | Candidate torchvision ResNet-18, global pooling, five logits |
| Initialization | Fresh weights via `resnet18(weights=None)` |
| Label order | EDH, IPH, IVH, SAH, SDH |
| Scores | Independent sigmoid after optional label-wise calibration |
| Training objective | Masked binary cross-entropy with logits |
| Decision rule | Any subtype at or above its validation-frozen threshold triggers an overall flag when all rules are available |
| Inference artifact | Trusted state dictionary with exact preprocessing and SHA-256 manifest |
| Released weights | Unavailable |
| Performance | Unavailable |
| Supported devices | CPU and optionally MPS or CUDA, subject to the platform and installed wheels |
| Explainability | Selected-class Grad-CAM with source-coordinate alignment. Faithfulness and localization need separate evaluation. |

The included manifest is an example. It cannot activate inference with the placeholder hash or absent checkpoint. The synthetic fixture threshold is 0.50 and the fixture scores are intentionally scripted. The application records the actual device and checkpoint checksum once a trained model is configured.

The software-only training experiment used generated DICOM and artificial labels. It exercised checkpoint creation, artifact binding and model execution. No medical training run or medical evaluation artifact is available in this checkout. [Testing](TESTING.md) · [Training](TRAINING.md)

Generalizability across acquisition conditions, scanners, demographics and institutions remains unmeasured. Isolated slice results lack the context of the complete examination. Calibration and external evidence are required before interpreting scores as estimates of event probability.
