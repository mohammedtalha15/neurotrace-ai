"""Index explicitly acquired RSNA data with patient-grouped partitions."""
import argparse
import csv
import hashlib
import hmac
import json
import os
import random
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import pydicom

from backend.app.contracts import LABELS, InputError
from backend.app.imaging import decode

RSNA_LABELS = dict(zip(
    ("epidural", "intraparenchymal", "intraventricular", "subarachnoid", "subdural", "any"),
    (*LABELS, "any_ich_label"), strict=True,
))


def read_labels(path):
    result = defaultdict(dict)
    with path.open(newline="") as file:
        for row in csv.DictReader(file):
            image, label = row["ID"].rsplit("_", 1)
            if label not in RSNA_LABELS or row["Label"] not in {"0", "1"}:
                continue
            label = RSNA_LABELS[label]
            value = int(row["Label"])
            if label in result[image] and result[image][label] != value:
                raise ValueError("Contradictory annotations in the label CSV")
            result[image][label] = value
    return result


def pseudonym(salt, group, value):
    return hmac.new(salt.encode(), f"{group}:{value}".encode(), "sha256").hexdigest()


def assign_splits(rows, seed):
    patients = sorted({row["patient_id_hash"] for row in rows})
    if len(patients) < 3:
        raise ValueError("At least three unique patients are required for internal partitions")
    random.Random(seed).shuffle(patients)
    validation = max(1, round(len(patients) * 0.15))
    testing = validation
    if validation + testing >= len(patients):
        raise ValueError("Insufficient patients for a disjoint split")
    held = dict.fromkeys(patients[:validation], "validation")
    held.update(dict.fromkeys(patients[validation:validation + testing], "test"))
    for row in rows:
        row["split"] = held.get(row["patient_id_hash"], "train")
    assert_disjoint(rows)


def assert_disjoint(rows):
    owners = {}
    for row in rows:
        if row["split"] not in {"train", "validation", "test", "external"}:
            raise ValueError("Unknown partition in dataset manifest")
        for field in ("patient_id_hash", "study_id_hash", "pixel_sha256"):
            value = row.get(field)
            if not value:
                raise ValueError(f"Required grouping field is missing: {field}")
            key = field, value
            previous = owners.setdefault(key, row["split"])
            if previous != row["split"]:
                raise ValueError(f"Partition leakage detected for {field}")


def inventory(root, label_path, salt, source, seed, limit=None, external=False):
    labels = read_labels(label_path)
    skipped = Counter()
    rows = []
    seen = {}
    conflicts = set()
    for path in sorted(root.rglob("*.dcm")):
        if limit is not None and len(rows) >= limit:
            break
        annotation = labels.get(path.stem)
        if not annotation or not set(annotation).intersection(LABELS):
            skipped["missing_labels"] += 1
            continue
        try:
            if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
                skipped["linked_path"] += 1
                continue
            size = path.stat().st_size
            if size > 12 * 1024 * 1024:
                skipped["size"] += 1
                continue
            raw = path.read_bytes()
            scan = decode(raw)
            ds = pydicom.dcmread(path, stop_before_pixels=True)
            patient, study, series = (str(ds.get(key, "")).strip() for key in ("PatientID", "StudyInstanceUID", "SeriesInstanceUID"))
            if not all((patient,study,series)):
                skipped["missing_group_ids"] += 1
                continue
            digest = hashlib.sha256(np.ascontiguousarray(scan.pixels, dtype="<f4").tobytes()).hexdigest()
            vector = tuple(annotation.get(label) for label in LABELS)
            if digest in seen:
                skipped["duplicate_pixels"] += 1
                if seen[digest] != vector:
                    conflicts.add(digest)
                continue
            slice_index = int(ds.get("InstanceNumber", 0))
        except (InputError, AttributeError, ValueError, OSError, TypeError):
            skipped["invalid_input"] += 1
            continue
        seen[digest] = vector
        rows.append({
            "patient_id_hash":pseudonym(salt,"patient",patient), "study_id_hash":pseudonym(salt,"study",study),
            "series_id_hash":pseudonym(salt,"series",series), "slice_index":slice_index,
            "dataset_source":source, "image_path":str(path.relative_to(root)), "pixel_sha256":digest,
            "file_sha256":hashlib.sha256(raw).hexdigest(), **dict(zip(LABELS,vector,strict=True)),
            "any_ich_label":annotation.get("any_ich_label"), "split":"external",
            "quality_flags":scan.flags,
        })
    rows = [row for row in rows if row["pixel_sha256"] not in conflicts]
    if not rows:
        raise ValueError("No eligible labeled slices were found")
    if not external:
        assign_splits(rows, seed)
    skipped["duplicate_conflicts"] = len(conflicts)
    return rows, dict(skipped)


def read_manifest(path):
    rows = [json.loads(line) for line in path.read_text().splitlines() if line.strip()]
    assert_disjoint(rows)
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--images", type=Path, required=True)
    parser.add_argument("--labels", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--source", default="RSNA-ICH-2019")
    parser.add_argument("--seed", type=int, default=327)
    parser.add_argument("--limit", type=int)
    parser.add_argument("--external", action="store_true")
    args=parser.parse_args()
    salt=os.getenv("NEUROTRACE_DATA_SALT")
    if not salt:
        parser.error("Set NEUROTRACE_DATA_SALT to a private stable secret for these partitions")
    rows, skipped=inventory(args.images,args.labels,salt,args.source,args.seed,args.limit,args.external)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open("x") as stream:
        for row in rows:
            stream.write(json.dumps(row, allow_nan=False)+"\n")
    print(json.dumps({"indexed":len(rows),"slices_by_split":dict(Counter(row["split"] for row in rows)),"excluded":skipped}))


if __name__=="__main__":
    main()
