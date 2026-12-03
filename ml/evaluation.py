"""Evaluate a frozen checkpoint and decision rule on one locked slice partition."""
import argparse
import json
from pathlib import Path

import numpy as np
from sklearn.metrics import average_precision_score, precision_recall_curve, roc_auc_score, roc_curve
from torch.utils.data import DataLoader

from backend.app.classifier import Classifier
from backend.app.contracts import LABELS
from ml.datasets import assert_disjoint, read_manifest
from ml.training import Slices, apply_calibration, forward_batches, write_json


def ratio(a,b):
    return float(a/b) if b else None


def metrics(y,p,threshold,curves=True):
    positive=int(y.sum())
    negative=int(y.size-positive)
    result=dict.fromkeys(("sensitivity","specificity","precision","f1","accuracy","roc_auc","pr_auc","brier","ece","confusion"))
    result.update(positive=positive,negative=negative,roc=[],pr=[],reliability=[])
    if y.size:
        result["brier"]=float(np.square(y-p).mean())
        bins=np.minimum((p*10).astype(int),9)
        delta=0
        for i in range(10):
            mask=bins==i
            if mask.any():
                pred,obs=p[mask].mean(),y[mask].mean()
                delta+=mask.mean()*abs(pred-obs)
                if curves:
                    result["reliability"].append([float(pred),float(obs)])
        result["ece"]=float(delta)
    if positive and negative:
        result["roc_auc"]=float(roc_auc_score(y,p))
        result["pr_auc"]=float(average_precision_score(y,p))
        if curves:
            fpr,tpr,_=roc_curve(y,p)
            precision,recall,_=precision_recall_curve(y,p)
            result["roc"]=[[float(a),float(b)] for a,b in zip(fpr,tpr,strict=True)]
            result["pr"]=[[float(a),float(b)] for a,b in zip(recall,precision,strict=True)]
    if threshold is not None and y.size:
        flag=p>=threshold
        tp=int((flag & (y==1)).sum())
        fp=int((flag & (y==0)).sum())
        tn=negative-fp
        fn=positive-tp
        result.update(sensitivity=ratio(tp,positive),specificity=ratio(tn,negative),
                      precision=ratio(tp,tp+fp),f1=ratio(2*tp,2*tp+fp+fn),
                      accuracy=ratio(tp+tn,y.size),confusion=[tn,fp,fn,tp])
    return result


def patient_intervals(y,p,patients,threshold,iterations,seed):
    groups=np.unique(patients)
    if groups.size<2:
        return {}
    by_group=[np.flatnonzero(patients==group) for group in groups]
    rng=np.random.default_rng(seed)
    samples={key:[] for key in ("roc_auc","pr_auc","brier","ece","sensitivity","specificity","precision","f1","accuracy")}
    for _ in range(iterations):
        choices=rng.integers(groups.size,size=groups.size)
        take=np.concatenate([by_group[i] for i in choices])
        measure=metrics(y[take],p[take],threshold,curves=False)
        for key, values in samples.items():
            if measure[key] is not None:
                values.append(measure[key])
    return {key:np.quantile(values,[.025,.975]).tolist() if len(values)>=max(2,iterations//2) else None
            for key,values in samples.items()}


def partition_counts(rows):
    return {"patients":len({row["patient_id_hash"] for row in rows}),
            "studies":len({row["study_id_hash"] for row in rows}),"slices":len(rows)}


def evaluate(model_path, inventory, images, split, iterations, seed):
    lock_path=model_path.parent/"data-splits.jsonl"
    locked=read_manifest(lock_path)
    supplied=read_manifest(inventory)
    if split=="test" and supplied!=locked:
        raise ValueError("Internal evaluation inventory differs from the frozen training inventory")
    if split=="external":
        if any(row["split"]!="external" for row in supplied):
            raise ValueError("External inventory must contain only external rows")
        assert_disjoint(locked+supplied)
        training_sources={row["dataset_source"] for row in locked}
        if training_sources.intersection(row["dataset_source"] for row in supplied):
            raise ValueError("External source must have separately documented cohort provenance")
    testing=[row for row in supplied if row["split"]==split]
    if not testing:
        raise ValueError("The requested partition is empty")
    model=Classifier()
    model.manifest_path=model_path
    model.configure()
    if model.network is None:
        raise ValueError(model.reason)
    spec=model.manifest
    dataset=Slices(testing,images,spec.preprocessing,spec.formats)
    _,logits,actual=forward_batches(model.network,DataLoader(dataset,batch_size=16),model.device)
    scores=apply_calibration(logits,spec.calibration_params)
    patients=np.asarray([row["patient_id_hash"] for row in testing])
    classes={}
    for i,label in enumerate(LABELS):
        valid=np.isfinite(actual[:,i])
        y,p=actual[valid,i],scores[valid,i]
        threshold=spec.thresholds.get(label)
        classes[label]=metrics(y,p,threshold)
        classes[label]["intervals"]=patient_intervals(y,p,patients[valid],threshold,iterations,seed+i)
    history_path=model_path.parent/"history.json"
    history=json.loads(history_path.read_text()) if history_path.is_file() else []
    return {"schema_version":1,"checkpoint_sha256":spec.sha256,"analysis_unit":"single_slice",
            "split":split,"sources":sorted({row["dataset_source"] for row in testing}),
            **partition_counts(testing),"classes":classes,"history":history,
            "partitions":{name:partition_counts([row for row in locked if row["split"]==name])
                          for name in ("train","validation","test")}}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model",type=Path,required=True)
    parser.add_argument("--manifest",type=Path,required=True)
    parser.add_argument("--images",type=Path,required=True)
    parser.add_argument("--split",choices=["test","external"],default="test")
    parser.add_argument("--bootstrap",type=int,default=200)
    parser.add_argument("--seed",type=int,default=327)
    parser.add_argument("--out",type=Path)
    args=parser.parse_args()
    if args.bootstrap<0:
        parser.error("--bootstrap must be nonnegative")
    data=evaluate(args.model,args.manifest,args.images,args.split,args.bootstrap,args.seed)
    out=args.out or args.model.parent/f"evaluation-{args.split}.json"
    if out.exists():
        raise FileExistsError("Choose a new output path to preserve the existing evaluation")
    write_json(out,data)
    print(f"Saved {args.split} evaluation artifact to {out.name}")


if __name__=="__main__":
    main()
