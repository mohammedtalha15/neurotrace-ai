# Research analysis

## Evidence reviewed

The Springer abstract credits Shashwath Punneshetty, Dhyey Italiya, Vinti Agarwal, Chandresh Maurya and Amit Agrawal. It describes an explainable multimodal approach using YOLOv10, SAM2, K-means and cooperative language-model agents. Springer requires subscription or purchase for the complete chapter. The ACM endpoint returned HTTP 403. NeuroTrace uses the accessible abstract and repository as architectural references. It carries no reported performance figures from the publication. [Springer abstract](https://link.springer.com/chapter/10.1007/978-3-032-06004-4_1)

The repository was cloned for inspection at HEAD `bde33bdc7647074299577315ff1f5ee99347852f`. The 39 tracked paths include its README, agent orchestrators, prompts and parser, local executor, model initialization, multimodal wrappers, vision entry points, test files, tasks, placeholder SAM2 directory and example output artifacts. The inspected tree contains no model weights, license or `requirements.txt`. Example requests use machine-specific paths. The agent executor accepts dynamically generated Python, and the Gradio detector and clustering scripts enable public sharing. Model initialization and a blank API-key override couple runtime setup to source imports. The detector uses a six-category scheme that includes Chronic. [Reference repository at inspected revision](https://github.com/Shashwathp/Explainable-ICH-Detection-with-LLM-Agents/tree/bde33bdc7647074299577315ff1f5ee99347852f)

The supplied attachment was the development brief. The named `Expanded_IEEE_ICH_Conference_Preprint.docx`, architecture and evaluation screenshots, existing implementation, checkpoint and local medical dataset were absent from the workspace and supplied files. Statements about previously reported experiments, model architectures, manuscript details or validation require evidence from those missing sources. The ResNet-18 is a newly implemented candidate.

## Architectural decisions

- Use five binary logits with independent sigmoid, a fixed label order, unknown-label masking and a single-slice analysis unit.
- Apply DICOM HU rescaling and windows according to the checkpoint manifest. Raster preview is available for safe PNG and JPEG input. Training or scoring those formats requires a manifest that includes them.
- Keep fixture output tied to an explicitly selected synthetic image. Record the mode, model version, thresholds, operational events and limitations in both analysis and reports.
- Keep report creation deterministic. The optional language model can return a validated label permutation. Numerical claims, scope and decision language are rendered by the local template.
- Keep Grad-CAM separate from detector boxes, clustering prompt points and segmentation masks. Normalize and resize it into source image coordinates. The optional vision library defines strict box and mask contracts. [Grad-CAM paper](https://arxiv.org/abs/1610.02391)

## Data and reporting

RSNA is the preferred slice-label source. BHX is a localization option with explicit class reconciliation. The public BHX v1.1 manual-label CSV contains Epidural, Intraparenchymal, Intraventricular, Subarachnoid, Subdural and Chronic. Chronic stays outside the five-label acute classifier. BHX derives from CQ500. CQ500 cannot serve as an independent external set for examinations duplicated in BHX. Publisher license terms and approved cohort linkage govern research use. [RSNA AWS listing](https://registry.opendata.aws/rsna-intracranial-hemorrhage-detection/) · [BHX v1.1](https://physionet.org/content/bhx-brain-bounding-box/1.1/)

The legacy CQ500 site was blocked from this environment. An accessible community repository provides manually segmented selected slices and describes its own annotation uncertainty. It does not establish provenance or permissions for a validated Seg-CQ500 benchmark. No external cohort was acquired or evaluated. [CQ500 community segmentation repository](https://github.com/dont-ask-why/CQ500-segmentation)

CLAIM is relevant to transparent imaging AI research reporting. DECIDE-AI concerns early-stage clinical evaluation in workflow. The public Nature article was available. The CLAIM publisher DOI endpoint returned HTTP 403 during inspection. [CLAIM 2024](https://doi.org/10.1148/ryai.240300) · [DECIDE-AI](https://doi.org/10.1038/s41591-022-01772-9)
