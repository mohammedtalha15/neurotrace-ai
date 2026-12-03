import hashlib

import numpy as np
import pytest
from PIL import Image

from backend.app.classifier import Classifier, build_network, render_heatmap
from backend.app.imaging import decode
from backend.app.vision import Sam2Adapter, absolute_box, crop_points
from ml.datasets import assign_splits, assert_disjoint
from backend.tests.test_pipeline import dicom, manifest_template


def test_patient_inventory_disjoint_and_duplicate_leakage():
    rows=[{"patient_id_hash":str(i//2),"study_id_hash":str(i//2),"pixel_sha256":str(i)} for i in range(20)]
    assign_splits(rows,327)
    assert {row["split"] for row in rows}=={"train","validation","test"}
    assert_disjoint(rows)
    rows[0]["split"]="external"
    with pytest.raises(ValueError,match="leakage"):
        assert_disjoint(rows)


def test_bounding_boxes_and_row_column_conversion():
    pytest.importorskip("sklearn")
    assert absolute_box([.5,.5,.5,.5],100,80,normalized_xywh=True)==(25,20,75,60)
    with pytest.raises(ValueError):
        absolute_box([30,30,10,20],100,100)
    image=np.zeros((60,90),dtype=float)
    image[22:29,40:49]=100
    image[30:37,55:62]=25
    points,labels=crop_points(image,(35,18,70,42))
    pos_x,pos_y=points[0].astype(int)
    assert (labels==[1,0]).all()
    assert image[pos_y,pos_x]==100 and pos_x!=pos_y


def test_segmenter_checks_alignment_and_prompt_coordinates():
    class MockPredictor:
        def set_image(self,pixels):
            self.shape=pixels.shape
        def predict(self,**_kwargs):
            return np.zeros((1,30,44)),np.array([.4]),None
    segmenter=Sam2Adapter(MockPredictor(),"synthetic-test")
    image=Image.new("L",(44,30))
    assert segmenter.segment(image,(4,3,23,24),[[10,7]],[1])["mask"].shape==(30,44)
    with pytest.raises(ValueError,match="source x-y"):
        segmenter.segment(image,(4,3,23,24),[[24,7]],[1])
    with pytest.raises(ValueError,match="align"):
        segmenter.segment(Image.new("L",(48,30)),(4,3,23,24),[[10,7]],[1])


def test_heatmap_alignment():
    heatmap=np.zeros((9,6),dtype=np.float32)
    heatmap[2,4]=1
    result=np.asarray(render_heatmap(heatmap,120,180))
    assert result.shape==(180,120,4)
    y,x=np.unravel_index(result[...,3].argmax(),result.shape[:2])
    assert 40<=y<60 and 80<=x<100


def test_masked_loss_and_independent_sigmoid():
    torch=pytest.importorskip("torch")
    pytest.importorskip("sklearn")
    from ml.training import masked_bce
    logits=torch.tensor([[0.,2.,2.,-2.,-2.]],requires_grad=True)
    labels=torch.tensor([[float("nan"),1.,1.,0.,0.]])
    loss,known=masked_bce(logits,labels)
    loss.backward()
    assert known==4 and logits.grad[0,0]==0
    assert (torch.sigmoid(logits)[0,1:3]>.5).all()
    assert torch.sigmoid(logits).sum()>1


def test_checkpoint_inference_and_gradcam_on_synthetic_weights(tmp_path):
    torch=pytest.importorskip("torch")
    torch.set_num_threads(2)
    torch.manual_seed(327)
    network=build_network()
    with torch.no_grad():
        network.fc.weight[1].fill_(.1)
    checkpoint=tmp_path/"test.pt"
    torch.save(network.state_dict(),checkpoint)
    with checkpoint.open("rb") as stream:
        checksum=hashlib.file_digest(stream,"sha256").hexdigest()
    model=Classifier()
    model.manifest_path=tmp_path/"manifest.json"
    model.manifest_path.write_text(manifest_template(checkpoint,checksum).model_dump_json())
    model.configure()
    scan=decode(dicom())
    scores=model.predict(model.prepare(scan))
    assert list(scores)==["EDH","IPH","IVH","SAH","SDH"]
    explanation=model.explain(scan,"IPH")
    assert explanation.size==(32,32)
    assert np.asarray(explanation)[...,3].max()>0
    with torch.no_grad():
        model.network.fc.weight[1].zero_()
    from backend.app.contracts import InputError
    with pytest.raises(InputError,match="no usable"):
        model.explain(scan,"IPH")


def test_evaluation_missing_class_and_patient_interval():
    pytest.importorskip("sklearn")
    pytest.importorskip("torch")
    from ml.evaluation import metrics,patient_intervals
    values=metrics(np.array([1,1]),np.array([.8,.4]),.5)
    assert values["roc_auc"] is None and values["specificity"] is None
    assert values["confusion"]==[0,0,1,1]
    interval=patient_intervals(np.array([0,0,1,1]),np.array([.1,.2,.7,.8]),np.array(["a","a","b","b"]),.5,40,327)
    assert interval["accuracy"]==[1,1]
