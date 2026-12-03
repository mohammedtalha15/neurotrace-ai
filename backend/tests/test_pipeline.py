from io import BytesIO
import time
from zipfile import ZipFile

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image
from pydicom.encaps import encapsulate
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import CTImageStorage, ExplicitVRLittleEndian, JPEGBaseline8Bit, generate_uid

from backend.app import reporting
from backend.app.classifier import Classifier, Manifest
from backend.app.contracts import LABELS, Analysis, InputError, decisions
from backend.app.imaging import MAX_BYTES, Preprocessing, decode, tensor_array, window
from backend.app.main import create_app


def dicom(photo="MONOCHROME2", transfer=ExplicitVRLittleEndian, contrast=None):
    meta=FileMetaDataset()
    meta.TransferSyntaxUID=transfer
    meta.MediaStorageSOPClassUID=CTImageStorage
    meta.MediaStorageSOPInstanceUID=generate_uid()
    ds=FileDataset(None,{},file_meta=meta,preamble=b"\0"*128)
    ds.SOPClassUID=CTImageStorage
    ds.SOPInstanceUID=meta.MediaStorageSOPInstanceUID
    ds.Modality="CT"
    ds.Rows=32
    ds.Columns=32
    ds.BitsAllocated=16
    ds.BitsStored=16
    ds.HighBit=15
    ds.PixelRepresentation=1
    ds.SamplesPerPixel=1
    ds.PhotometricInterpretation=photo
    ds.RescaleSlope=2.0
    ds.RescaleIntercept=-1024.0
    ds.RescaleType="HU"
    ds.ImageOrientationPatient=[1,0,0,0,1,0]
    ds.ImagePositionPatient=[0,0,12.5]
    ds.PatientID="SYNTHETIC-IDENTIFIER"
    ds.PixelSpacing=[.7,.8]
    ds.PixelPaddingValue=-32768
    if contrast:
        ds.ContrastBolusAgent=contrast
    image=np.arange(32*32,dtype=np.int16).reshape(32,32)
    image[0,0]=-32768
    ds.PixelData=image.tobytes() if transfer==ExplicitVRLittleEndian else encapsulate([b"synthetic"])
    stream=BytesIO()
    ds.save_as(stream,enforce_file_format=True)
    return stream.getvalue()


def complete(client, demo_id="axial-01"):
    case=client.post("/api/v1/cases",json={"demo_id":demo_id}).json()
    path=f"/api/v1/cases/{case['id']}"
    started=client.post(path+"/analyse")
    assert started.status_code==202
    job=started.json()["job_id"]
    for _ in range(100):
        current=client.get(f"/api/v1/jobs/{job}").json()
        if current["status"] in {"failed","completed"}:
            break
        time.sleep(.02)
    assert current["status"]=="completed", current
    return path,client.get(path+"/results").json()


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path)) as client:
        yield client


def test_dicom_hounsfield_values_padding_orientation_and_shape():
    scan=decode(dicom())
    assert scan.pixels[1,0]==-960
    assert scan.pixels[16,16]==32
    assert scan.padding[0,0]
    assert scan.metadata.slice_position==(0,0,12.5)
    assert scan.metadata.spacing_mm==(.7,.8)
    assert "SYNTHETIC-IDENTIFIER" not in scan.metadata.model_dump_json()
    values=tensor_array(scan,Preprocessing())
    assert values.shape==(3,224,224) and values.dtype==np.float32
    assert np.isfinite(values).all()


def test_monochrome_one_inverts_only_display():
    ordinary=decode(dicom())
    inverse=decode(dicom("MONOCHROME1"))
    np.testing.assert_array_equal(ordinary.pixels,inverse.pixels)
    regular=np.asarray(ordinary.preview(40,80))
    inverted=np.asarray(inverse.preview(40,80))
    assert (regular[1:].astype(int)+inverted[1:]).min()>=254
    assert inverted[0,0]==0


def test_window_formula():
    values=np.array([-2,-1,0,1,2],dtype=np.float32)
    np.testing.assert_allclose(window(values,0.5,3),[0,0,0.5,1,1])
    np.testing.assert_array_equal(window(values,0.5,1),[0,0,0,1,1])
    with pytest.raises(ValueError):
        window(values,0,0)


def test_dicom_rejects_compressed_transfer_and_contrast():
    with pytest.raises(InputError,match="uncompressed"):
        decode(dicom(transfer=JPEGBaseline8Bit))
    with pytest.raises(InputError,match="non-contrast"):
        decode(dicom(contrast="SYNTHETIC"))


def test_raster_has_no_hu_and_rejects_deceptive_bytes():
    buffer=BytesIO()
    Image.fromarray(np.tile(np.arange(64,dtype=np.uint8),(32,1))).save(buffer,format="PNG")
    scan=decode(buffer.getvalue())
    assert scan.metadata.format=="PNG" and not scan.metadata.hu_available
    assert scan.pixels[3,17]==17
    with pytest.raises(InputError):
        decode(b"\x89PNG\r\n\x1a\n"+b"unsafe")
    with pytest.raises(InputError):
        decode(b"\0"*(MAX_BYTES+1))


def test_archive_upload_is_rejected_without_extraction(client, tmp_path):
    case=client.post("/api/v1/cases",json={"research_consent":True}).json()
    stream=BytesIO()
    with ZipFile(stream,"w") as z:
        z.writestr("../../outside.txt",b"not an image")
    response=client.post(f"/api/v1/cases/{case['id']}/upload",content=stream.getvalue(),
                         headers={"content-type":"application/octet-stream"})
    assert response.status_code==415 and response.json()["code"]=="archive_unsupported"
    assert not (tmp_path/"outside.txt").exists()


def test_input_consent_content_type_origin_and_dimensions(client):
    assert client.post("/api/v1/cases",json={}).status_code==422
    assert client.post("/api/v1/cases",json={"demo_id":"axial-01"},headers={"origin":"https://unrelated.example"}).status_code==403
    case=client.post("/api/v1/cases",json={"research_consent":True}).json()
    path=f"/api/v1/cases/{case['id']}/upload"
    assert client.post(path,content=b"data").status_code==415
    with BytesIO() as stream:
        Image.new("L",(4096,2048)).save(stream,format="PNG")
        response=client.post(path,content=stream.getvalue(),headers={"content-type":"application/octet-stream"})
        assert response.json()["code"]=="image_dimensions"


def test_validated_upload_cannot_generate_fixture_predictions(client,tmp_path):
    case=client.post("/api/v1/cases",json={"research_consent":True}).json()
    path=f"/api/v1/cases/{case['id']}"
    uploaded=client.post(path+"/upload",content=dicom(),headers={"content-type":"application/octet-stream"})
    assert uploaded.json()["status"]=="validated"
    assert client.get(path+"/preview?center=40&width=80").headers["content-type"]=="image/png"
    assert client.post(path+"/analyse").json()["code"]=="model_unavailable"
    assert client.get(path+"/results").status_code==409
    data_path=tmp_path/"images"/case["id"]
    assert (data_path/"source.bin").is_file()
    assert client.delete(path).status_code==204
    assert not data_path.exists()


def test_threshold_equality_order_and_multi_positive():
    scores=dict(zip(LABELS,[.08,.5,.76,.12,.05],strict=True))
    rows,overall=decisions(scores,dict.fromkeys(LABELS,.5))
    assert [row.label for row in rows]==list(LABELS)
    assert [row.label for row in rows if row.decision=="above_threshold"]==["IPH","IVH"]
    assert overall=="positive"
    assert decisions(scores,dict.fromkeys(LABELS,.99))[1]=="negative"
    assert decisions(scores,{"IPH":.5})[1]=="unable_to_assess"


@pytest.mark.parametrize("fixture,flag", [("axial-01","positive"),("axial-02","negative")])
def test_demo_uses_only_selected_fixture(client,fixture,flag):
    path,analysis=complete(client,fixture)
    result=Analysis.model_validate(analysis)
    assert result.mode=="demo" and result.overall_status==flag
    assert len(result.subtype_predictions)==5 and result.processing_duration_ms>=0
    assert client.get(path+"/preview").status_code==200
    assert client.get(path+"/explanations/IPH").status_code==(200 if flag=="positive" else 404)
    assert client.patch(path,json={"name":"Renamed"}).json()["name"]=="Renamed"


def test_pdf_json_and_report_fallback(client,monkeypatch):
    path,analysis=complete(client)
    monkeypatch.setenv("NEUROTRACE_LLM_KEY","test")
    monkeypatch.setenv("NEUROTRACE_LLM_MODEL","test")
    def invalid(*args,**kwargs):
        import httpx
        return httpx.Response(200,json={"choices":[{"message":{"content":'{"labels":["IPH","IPH","IVH","SAH","SDH"]}'}}]},
                              request=httpx.Request("POST","https://api.openai.com/v1/chat/completions"))
    monkeypatch.setattr(reporting.httpx,"post",invalid)
    report=client.post(path+"/report",json={"assist":True}).json()
    assert report["generator"]=="Deterministic template"
    assert report["predictions"]==analysis["subtype_predictions"]
    assert "Demonstration data" in report["summary"]
    assert client.get(path+"/report/json").json()==report
    assert client.get(path+"/report/pdf").content.startswith(b"%PDF")
    assert client.delete(path).status_code==204
    assert client.get(path).status_code==404


def manifest_template(path, checksum):
    return Manifest(
        name="Synthetic software test",version="test-only",architecture="resnet18",checkpoint=path.name,
        sha256=checksum,datasets=["synthetic-test"],preprocessing=Preprocessing(size=(64,64)),
        output_order=list(LABELS),thresholds=dict.fromkeys(LABELS,.5),threshold_status="provisional",
        formats=["DICOM"],unit="single_slice",devices=["cpu"],limitations=["Software test fixture"],
    )


def test_missing_and_mismatched_checkpoint(tmp_path):
    classifier=Classifier()
    classifier.manifest_path=tmp_path/"manifest.json"
    model=tmp_path/"fake.pt"
    classifier.configure()
    assert classifier.network is None and "required" in classifier.reason
    classifier.manifest_path.write_text(manifest_template(model,"0"*64).model_dump_json())
    classifier.configure()
    assert classifier.network is None and "missing" in classifier.reason
    model.write_bytes(b"invalid checkpoint")
    classifier.configure()
    assert classifier.network is None and "checksum" in classifier.reason


def test_checksum_matched_invalid_checkpoint_stays_unavailable(tmp_path):
    import hashlib
    pytest.importorskip("torch")
    classifier=Classifier()
    classifier.manifest_path=tmp_path/"manifest.json"
    model=tmp_path/"fake.pt"
    model.write_bytes(b"invalid checkpoint")
    checksum=hashlib.sha256(model.read_bytes()).hexdigest()
    classifier.manifest_path.write_text(manifest_template(model,checksum).model_dump_json())
    classifier.configure()
    assert classifier.network is None and "verified or loaded" in classifier.reason
