"""Optional research adapters for externally provisioned localization artifacts.

The HTTP application never imports or loads these adapters automatically.
"""
import hashlib
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

import numpy as np
from PIL import Image


@dataclass(frozen=True)
class Detection:
    label: str
    score: float
    box_xyxy: tuple[int, int, int, int]
    coordinate_space: str
    slice_id: str
    model_version: str


def absolute_box(box, width, height, *, normalized_xywh=False):
    x1, y1, x2, y2 = map(float, box)
    if min(width, height) < 2 or not np.isfinite([x1, y1, x2, y2]).all():
        raise ValueError("Invalid bounding box dimensions")
    if normalized_xywh:
        cx, cy, w, h = x1, y1, x2, y2
        x1, y1, x2, y2 = (cx-w/2)*width, (cy-h/2)*height, (cx+w/2)*width, (cy+h/2)*height
    a, b = max(0, int(np.floor(x1))), max(0, int(np.floor(y1)))
    c, d = min(width, int(np.ceil(x2))), min(height, int(np.ceil(y2)))
    if c-a < 2 or d-b < 2:
        raise ValueError("Bounding box has insufficient area")
    return a,b,c,d


def crop_points(pixels, box, *, clusters=3, seed=327):
    from sklearn.cluster import KMeans

    x1,y1,x2,y2=absolute_box(box,pixels.shape[1],pixels.shape[0])
    crop=pixels[y1:y2,x1:x2]
    step=max(1,int(np.ceil(np.sqrt(crop.size/4096))))
    rows,cols=np.mgrid[0:crop.shape[0]:step,0:crop.shape[1]:step]
    values=crop[rows,cols].astype(np.float32).reshape(-1,1)
    if clusters<2 or len(np.unique(values))<clusters or not np.isfinite(values).all():
        raise ValueError("Crop has insufficient finite intensity variation")
    fit=KMeans(n_clusters=clusters,n_init=5,random_state=seed).fit(values)
    order=fit.cluster_centers_[:,0].argsort()
    points=[]
    for cluster in [order[-1],order[0]]:
        members=np.flatnonzero(fit.labels_==cluster)
        if not members.size:
            raise ValueError("A prompt cluster was empty")
        rr=rows.ravel()[members]
        cc=cols.ravel()[members]
        chosen=np.argmin((rr-np.median(rr))**2+(cc-np.median(cc))**2)
        points.append([int(cc[chosen]+x1),int(rr[chosen]+y1)])
    return np.asarray(points,dtype=np.float32),np.asarray([1,0],dtype=np.int32)


def verified_weight(path:Path, sha256:str):
    if path.is_symlink() or not path.is_file():
        raise ValueError("A trusted local artifact is required")
    with path.open("rb") as stream:
        if hashlib.file_digest(stream,"sha256").hexdigest()!=sha256:
            raise ValueError("The vision artifact checksum did not match")
    return path


class YoloV10Onnx:
    """Adapter for a vetted end-to-end output [1, detections, 6] in XYXY-score-class order."""
    def __init__(self,path,checksum,classes,version,side=640):
        from onnxruntime import InferenceSession
        from .contracts import LABELS

        if side<128 or side>1024 or set(classes.values())!=set(LABELS):
            raise ValueError("The detector requires an explicit mapping to the five acute subtypes")
        self.session=InferenceSession(str(verified_weight(path,checksum)),providers=["CPUExecutionProvider"])
        self.classes=classes
        self.version=version
        self.side=side

    def detect(self, image:Image.Image, slice_id:str, *, threshold=.25):
        if not 0<=threshold<=1:
            raise ValueError("Invalid detection threshold")
        width,height=image.size
        scale=min(self.side/width,self.side/height)
        target=(max(1,round(width*scale)),max(1,round(height*scale)))
        xpad,ypad=(self.side-target[0])//2,(self.side-target[1])//2
        prepared=Image.new("RGB",(self.side,self.side),(114,114,114))
        prepared.paste(image.convert("RGB").resize(target,Image.Resampling.BILINEAR),(xpad,ypad))
        values=np.asarray(prepared,dtype=np.float32).transpose(2,0,1)[None]/255
        output,=self.session.run(None,{self.session.get_inputs()[0].name:values})
        if output.ndim!=3 or output.shape[0]!=1 or output.shape[-1]!=6 or output.shape[1]>1000:
            raise ValueError("Unexpected detector output contract")
        found=[]
        for x1,y1,x2,y2,score,index in output[0]:
            if not np.isfinite([x1,y1,x2,y2,score,index]).all() or not threshold<=score<=1 or index!=int(index):
                continue
            label=self.classes.get(int(index))
            if label is None:
                continue
            sx,sy=target[0]/width,target[1]/height
            try:
                box=absolute_box(((x1-xpad)/sx,(y1-ypad)/sy,(x2-xpad)/sx,(y2-ypad)/sy),width,height)
            except ValueError:
                continue
            found.append(Detection(label,float(score),box,"source_pixels_xyxy",slice_id,self.version))
        return found


class ImagePredictor(Protocol):
    def set_image(self,image:np.ndarray): ...
    def predict(self,*,point_coords,point_labels,box,multimask_output): ...


class Sam2Adapter:
    """Wrap a trusted local SAM2ImagePredictor already initialized by the researcher."""
    def __init__(self,predictor:ImagePredictor,version:str):
        self.predictor=predictor
        self.version=version

    def segment(self, image:Image.Image, box, points, point_labels):
        width,height=image.size
        x1,y1,x2,y2=absolute_box(box,width,height)
        points,point_labels=np.asarray(points),np.asarray(point_labels)
        if (points.ndim!=2 or points.shape[1]!=2 or not 1<=len(points)<=32 or
                point_labels.shape!=(len(points),) or not np.isfinite(points).all() or
                not np.isin(point_labels,[0,1]).all() or
                not ((points[:,0]>=x1)&(points[:,0]<x2)&(points[:,1]>=y1)&(points[:,1]<y2)).all()):
            raise ValueError("Prompt points must use source x-y coordinates inside the validated box")
        self.predictor.set_image(np.asarray(image.convert("RGB")))
        masks,scores,_=self.predictor.predict(point_coords=points,point_labels=point_labels,
                                             box=np.array([x1,y1,x2-1,y2-1]),multimask_output=False)
        if masks.shape!=(1,height,width) or scores.shape!=(1,) or not np.isfinite(scores[0]) or not np.isfinite(masks).all():
            raise ValueError("Segmenter mask does not align with the source image")
        return {"mask":masks[0].astype(bool),"prompt_score":float(scores[0]),"model_version":self.version,
                "interpretation":"Experimental prompt mask; localization requires independent validation."}
