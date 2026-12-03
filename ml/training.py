"""Train a five-output candidate baseline. Select thresholds on validation only."""
import argparse
import hashlib
import json
import math
import platform
import random
from pathlib import Path

import numpy as np
import torch
import torchvision
from pydantic import Field, FiniteFloat
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_curve
from torch import nn
from torch.utils.data import DataLoader, Dataset

from backend.app.classifier import Manifest, build_network
from backend.app.contracts import LABELS, Contract
from backend.app.imaging import MAX_BYTES, Preprocessing, decode, tensor_array
from ml.datasets import read_manifest


class TrainingConfig(Contract):
    seed: int = 327
    epochs: int = Field(default=20, gt=0)
    batch_size: int = Field(default=16, gt=0)
    learning_rate: FiniteFloat = Field(default=.0003, gt=0)
    weight_decay: FiniteFloat = Field(default=.01, ge=0)
    patience: int = Field(default=5, gt=0)
    calibrate: bool = True
    formats: list[str] = ["DICOM"]
    preprocessing: Preprocessing = Preprocessing()


class Slices(Dataset):
    def __init__(self, rows, root, preprocessing, formats, cache=None):
        self.rows = rows
        self.root = root.resolve()
        self.preprocessing = preprocessing
        self.formats = formats
        self.cache = cache
        self.preprocessing_hash = hashlib.sha256(preprocessing.model_dump_json().encode()).hexdigest()[:16]
        if cache:
            cache.mkdir(parents=True, exist_ok=True)

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, index):
        row = self.rows[index]
        source = (self.root / row["image_path"]).resolve()
        if not source.is_relative_to(self.root) or source.stat().st_size > MAX_BYTES:
            raise ValueError("Manifest source points outside the allowed image root or size bounds")
        raw = source.read_bytes()
        checksum = hashlib.sha256(raw).hexdigest()
        if checksum != row["file_sha256"]:
            raise ValueError("Source content differs from the dataset inventory")
        scan = decode(raw)
        if scan.metadata.format not in self.formats:
            raise ValueError("Image format differs from the configured training formats")
        file = self.cache / f"{checksum}-{self.preprocessing_hash}.npy" if self.cache else None
        if file and file.is_file():
            pixels = np.load(file, allow_pickle=False)
        else:
            pixels = tensor_array(scan, self.preprocessing)
            if file:
                with file.open("wb") as stream:
                    np.save(stream, pixels, allow_pickle=False)
        vector = [row.get(label) for label in LABELS]
        if any(value not in {None,0,1} for value in vector):
            raise ValueError("Labels must be 0, 1 or null")
        labels = [float("nan") if value is None else value for value in vector]
        return torch.from_numpy(pixels), torch.tensor(labels, dtype=torch.float32)


def masked_bce(logits, targets):
    known = torch.isfinite(targets)
    clean = torch.nan_to_num(targets, nan=0.0)
    elementwise = nn.functional.binary_cross_entropy_with_logits(logits, clean, reduction="none")
    return (elementwise * known).sum() / known.sum().clamp_min(1), int(known.sum())


def choose_device(requested):
    if requested != "auto":
        return requested
    if torch.cuda.is_available():
        return "cuda"
    if torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def forward_batches(network, batches, device, optimizer=None):
    loss_sum, count = 0.0, 0
    all_logits, all_targets = [], []
    network.train(optimizer is not None)
    for images, targets in batches:
        images, targets = images.to(device), targets.to(device)
        with torch.set_grad_enabled(optimizer is not None):
            logits = network(images)
            loss, known = masked_bce(logits, targets)
            if known and optimizer is not None:
                optimizer.zero_grad(set_to_none=True)
                loss.backward()
                optimizer.step()
        loss_sum += float(loss.detach()) * known
        count += known
        if optimizer is None:
            all_logits.append(logits.detach().cpu().numpy())
            all_targets.append(targets.detach().cpu().numpy())
    if not count:
        raise ValueError("Partition contains no observed subtype labels")
    return loss_sum / count, np.concatenate(all_logits) if all_logits else None, np.concatenate(all_targets) if all_targets else None


def fit_rules(logits, targets, calibrate):
    params = {}
    if calibrate:
        for i,label in enumerate(LABELS):
            known = np.isfinite(targets[:, i])
            truth = targets[known, i]
            if np.unique(truth).size < 2:
                params.clear()
                break
            fit=LogisticRegression(random_state=0).fit(logits[known,i,None],truth)
            params[label]=(float(fit.coef_[0,0]),float(fit.intercept_[0]))
    scores=apply_calibration(logits,params)
    thresholds = {}
    for i,label in enumerate(LABELS):
        known=np.isfinite(targets[:,i])
        truth=targets[known,i]
        if np.unique(truth).size < 2:
            thresholds[label]=None
            continue
        fpr,tpr,points=roc_curve(truth,scores[known,i],drop_intermediate=False)
        eligible=np.isfinite(points)
        finite=points[eligible]
        thresholds[label]=float(finite[np.argmax((tpr-fpr)[eligible])])
    return params,thresholds


def apply_calibration(logits, params):
    if params:
        coefficients = np.asarray([params[label] for label in LABELS], dtype=np.float32)
        logits = logits * coefficients[:, 0] + coefficients[:, 1]
    return torch.sigmoid(torch.from_numpy(logits)).numpy()


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, allow_nan=False)+"\n")


def train(rows, root, cfg, out, device, cache=None, run_version="baseline-v1"):
    if any(row["split"]=="external" for row in rows):
        raise ValueError("External evaluation rows cannot enter a training run")
    random.seed(cfg.seed)
    np.random.seed(cfg.seed)
    torch.manual_seed(cfg.seed)
    if device=="cuda":
        torch.cuda.manual_seed_all(cfg.seed)
        torch.backends.cudnn.benchmark=False
        torch.backends.cudnn.deterministic=True
    torch.use_deterministic_algorithms(True)
    train_rows=[row for row in rows if row["split"]=="train"]
    valid_rows=[row for row in rows if row["split"]=="validation"]
    if not train_rows or not valid_rows:
        raise ValueError("Training and validation partitions both require images")
    dataset = lambda members: Slices(members,root,cfg.preprocessing,cfg.formats,cache)
    batches=DataLoader(dataset(train_rows),batch_size=cfg.batch_size,shuffle=True,
                       generator=torch.Generator().manual_seed(cfg.seed))
    validation=DataLoader(dataset(valid_rows),batch_size=cfg.batch_size,shuffle=False)
    network=build_network().to(device)
    optimizer=torch.optim.AdamW(network.parameters(),lr=cfg.learning_rate,weight_decay=cfg.weight_decay)
    out.mkdir(parents=True, exist_ok=False)
    best=float("inf")
    best_epoch=0
    history=[]
    checkpoint=out/"classifier.pt"
    for epoch in range(1,cfg.epochs+1):
        train_loss,_,_=forward_batches(network,batches,device,optimizer)
        val_loss,_,_=forward_batches(network,validation,device)
        if not math.isfinite(train_loss + val_loss):
            raise ValueError("Training produced a non-finite loss")
        history.append({"epoch":epoch,"train_loss":train_loss,"val_loss":val_loss})
        print(f"Epoch {epoch}: train {train_loss:.5f}, validation {val_loss:.5f}")
        if val_loss < best:
            best=val_loss
            best_epoch=epoch
            torch.save({k:v.detach().cpu() for k,v in network.state_dict().items()},checkpoint)
        if epoch-best_epoch>=cfg.patience:
            break
    network.load_state_dict(torch.load(checkpoint,map_location="cpu",weights_only=True),strict=True)
    _,val_logits,val_targets=forward_batches(network,validation,device)
    params,thresholds=fit_rules(val_logits,val_targets,cfg.calibrate)
    with checkpoint.open("rb") as stream:
        checksum=hashlib.file_digest(stream,"sha256").hexdigest()
    manifest=Manifest(
        name="NeuroTrace candidate baseline", version=run_version, architecture="resnet18", checkpoint=checkpoint.name,
        sha256=checksum, datasets=sorted({row["dataset_source"] for row in train_rows}), preprocessing=cfg.preprocessing,
        output_order=list(LABELS), thresholds=thresholds,
        threshold_status="validation_frozen" if any(v is not None for v in thresholds.values()) else "missing",
        calibration="platt" if params else "none", calibration_params=params, formats=cfg.formats,
        unit="single_slice", devices=["cpu","cuda","mps"],
        limitations=["Candidate single-slice model. Generalizability and clinical utility require independent study."],
        evaluation_artifact="evaluation-test.json",
    )
    write_json(out/"manifest.json",manifest.model_dump(mode="json"))
    write_json(out/"training-config.json",cfg.model_dump(mode="json"))
    write_json(out/"history.json",history)
    write_json(out/"thresholds.json",{"split":"validation","method":"Youden J","values":thresholds})
    write_json(out/"calibration.json",{"split":"validation","method":manifest.calibration,"parameters":params})
    write_json(out/"label-order.json",list(LABELS))
    write_json(out/"environment.json",{"python":platform.python_version(),"torch":torch.__version__,
                                      "torchvision":torchvision.__version__,"numpy":np.__version__,"device":device,"best_epoch":best_epoch})
    (out/"data-splits.jsonl").write_text("".join(json.dumps(row)+"\n" for row in rows))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest",type=Path,required=True)
    parser.add_argument("--images",type=Path,required=True)
    parser.add_argument("--config",type=Path,default=Path("ml/configs/baseline.json"))
    parser.add_argument("--out",type=Path,required=True)
    parser.add_argument("--device",choices=["auto","cpu","cuda","mps"],default="auto")
    parser.add_argument("--cache",type=Path)
    parser.add_argument("--version",default="baseline-v1")
    args=parser.parse_args()
    train(read_manifest(args.manifest),args.images,TrainingConfig.model_validate_json(args.config.read_text()),
          args.out,choose_device(args.device),args.cache,args.version)


if __name__=="__main__":
    main()
