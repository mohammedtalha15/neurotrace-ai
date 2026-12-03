# Dataset card

| Source | Research role | Access and limitations |
| --- | --- | --- |
| RSNA ICH Detection 2019 | Candidate five-label slice classifier dataset | Follow current access terms. The AWS listing specifies non-commercial use, prohibits re-identification and restricts redistribution. The competition and mirrors may have their own access flows. |
| BHX v1.1 | Candidate box localization dataset | PhysioNet and AWS list CC BY-SA 4.0. The original manual label CSV includes the five acute classes and Chronic. Treat Chronic separately. |
| CQ500 | Potential external study-level cohort | BHX derives from CQ500. Verify cohort independence, pairing and current terms before study-level evaluations. |
| Segmentation derivatives | Candidate localization research | Verify exact version, annotation provenance, evaluation unit and rights. No derivative benchmark is shipped. |
| NeuroTrace fixtures | Software demonstration and testing | Two original synthetic slices, deterministic labels for UI exercise, and two illustrative overlays. |

[RSNA challenge](https://www.rsna.org/artificial-intelligence/ai-image-challenge/RSNA-Intracranial-Hemorrhage-Detection-Challenge-2019) · [Kaggle challenge data](https://www.kaggle.com/c/rsna-intracranial-hemorrhage-detection/data) · [AWS access and terms](https://registry.opendata.aws/rsna-intracranial-hemorrhage-detection/) · [RSNA dataset publication](https://doi.org/10.1148/ryai.2020190211)

[BHX v1.1 documentation and CSV](https://physionet.org/content/bhx-brain-bounding-box/1.1/) · [BHX on AWS](https://registry.opendata.aws/bhx-brain-bounding-box/) · [CQ500 dataset page](http://headctstudy.qure.ai/dataset)

Keep approved datasets outside the repository. Store the HMAC salt separately from inventories. Inventory rows include pseudonymized patient, study and series identifiers, source, relative image path, image hashes, original instance index, label vector, quality flags and split. Review exact and near-duplicate exclusions, acquisition differences and any patient linkage limitations before research use. The implemented duplicate check covers exact decoded pixel arrays. Patient identity shared across sources requires independent provenance review.
