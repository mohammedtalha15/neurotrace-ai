from dataclasses import dataclass
from io import BytesIO
from typing import Literal

import numpy as np
import pydicom
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import Field, FiniteFloat
from pydicom.uid import CTImageStorage, ExplicitVRLittleEndian, ImplicitVRLittleEndian

from .contracts import Contract, InputError, InputMetadata

MAX_BYTES = 12 * 1024 * 1024
MAX_PIXELS = 2048 * 2048
SYNTAXES = {ExplicitVRLittleEndian, ImplicitVRLittleEndian}
IMAGE_FORMATS = {"PNG", "JPEG"}


@dataclass
class Scan:
    pixels: np.ndarray
    metadata: InputMetadata
    flags: list[str]
    padding: np.ndarray | None = None

    def preview(self, center=40.0, width=80.0):
        if self.metadata.hu_available:
            values = window(self.pixels, center, width)
            if self.metadata.photometric == "MONOCHROME1":
                values = 1 - values
            if self.padding is not None:
                values[self.padding] = 0
            return Image.fromarray(np.rint(values * 255).astype(np.uint8))
        return Image.fromarray(self.pixels)


class Window(Contract):
    center: FiniteFloat = Field(ge=-2048, le=4096)
    width: FiniteFloat = Field(ge=1, le=8192)


class Preprocessing(Contract):
    version: str = "single-slice-v1"
    size: tuple[int, int] = (224, 224)
    windows: tuple[Window, Window, Window] = (
        Window(center=40, width=80), Window(center=80, width=200), Window(center=40, width=380)
    )
    mean: tuple[FiniteFloat, FiniteFloat, FiniteFloat] = (0.485, 0.456, 0.406)
    std: tuple[FiniteFloat, FiniteFloat, FiniteFloat] = (0.229, 0.224, 0.225)
    raster: Literal["gray_replicate"] = "gray_replicate"
    resize: Literal["bilinear_stretch"] = "bilinear_stretch"


def window(pixels, center, width):
    if width < 1:
        raise ValueError("Window width must be at least 1")
    midpoint = center - 0.5
    if width == 1:
        return (pixels > midpoint).astype(np.float32)
    return np.clip((pixels - midpoint) / (width - 1) + 0.5, 0, 1).astype(np.float32)


def dimensions(width, height):
    if width < 16 or height < 16 or width * height > MAX_PIXELS:
        raise InputError("image_dimensions", "Use an image at least 16 × 16 pixels and no larger than 4.19 megapixels.")


def numeric_tuple(ds, key, count):
    value = ds.get(key)
    try:
        result = tuple(float(v) for v in value)
        if len(result) == count and np.isfinite(result).all():
            return result
    except (ValueError, TypeError):
        pass
    return None


def decode_dicom(data):
    try:
        ds = pydicom.dcmread(BytesIO(data))
        if ds.file_meta.TransferSyntaxUID not in SYNTAXES:
            raise InputError("transfer_syntax", "Use an uncompressed little-endian DICOM slice.")
        if ds.get("Modality") != "CT" or ds.get("SOPClassUID") != CTImageStorage:
            raise InputError("unsupported_modality", "Only classic CT Image Storage slices are supported.")
        if int(ds.get("NumberOfFrames", 1)) != 1 or int(ds.get("SamplesPerPixel", 1)) != 1:
            raise InputError("single_slice_required", "Select one monochrome CT slice.")
        if "LOCALIZER" in ds.get("ImageType", []) or ds.get("ContrastBolusAgent"):
            raise InputError("unsupported_acquisition", "Select an axial source slice from a non-contrast CT acquisition.")
        orientation = numeric_tuple(ds, "ImageOrientationPatient", 6)
        if orientation and (abs(orientation[2]) > 0.30 or abs(orientation[5]) > 0.30):
            raise InputError("unsupported_plane", "Select an axial or near-axial CT slice.")
        if str(ds.get("BurnedInAnnotation", "")).upper() == "YES":
            raise InputError("burned_in_annotation", "Use a permitted input with burned-in identifiers removed.")
        width, height = int(ds.Columns), int(ds.Rows)
        dimensions(width, height)
        photo = str(ds.PhotometricInterpretation)
        bits, allocated, representation = int(ds.BitsStored), int(ds.BitsAllocated), int(ds.PixelRepresentation)
        if photo not in {"MONOCHROME1", "MONOCHROME2"} or not 8 <= bits <= allocated <= 16 or representation not in {0, 1}:
            raise InputError("pixel_encoding", "Unsupported DICOM grayscale encoding.")
        slope, intercept = float(ds.RescaleSlope), float(ds.RescaleIntercept)
        if not np.isfinite([slope, intercept]).all() or not 0 < slope <= 10000 or abs(intercept) > 100000:
            raise InputError("invalid_hu", "The DICOM must contain valid CT rescale metadata.")
        if str(ds.get("RescaleType", "HU")).upper() != "HU" or "ModalityLUTSequence" in ds:
            raise InputError("invalid_hu", "This pipeline requires a linear Hounsfield-unit rescale.")
        raw = ds.pixel_array
        if raw.shape != (height, width):
            raise InputError("pixel_encoding", "Decoded dimensions differ from the DICOM metadata.")
        padding = None
        if "PixelPaddingValue" in ds:
            a = int(ds.PixelPaddingValue)
            b = int(ds.get("PixelPaddingRangeLimit", a))
            padding = (raw >= min(a, b)) & (raw <= max(a, b))
        pixels = raw.astype(np.float32) * slope + intercept
        image = pixels[~padding] if padding is not None else pixels
        if image.size < 64 or np.ptp(image) == 0:
            raise InputError("empty_image", "The slice contains insufficient variation for analysis.")
        flags = ["Verify non-contrast acquisition and de-identification from the source study."]
        if orientation is None:
            flags.append("Slice orientation unavailable.")
        return Scan(pixels, InputMetadata(
            format="DICOM", width=width, height=height, bytes=len(data), hu_available=True,
            photometric=photo, slice_position=numeric_tuple(ds, "ImagePositionPatient", 3),
            spacing_mm=numeric_tuple(ds, "PixelSpacing", 2), orientation=orientation,
        ), flags, padding)
    except InputError:
        raise
    except (AttributeError, ValueError, KeyError, TypeError, OverflowError, OSError, RuntimeError) as exc:
        raise InputError("invalid_dicom", "The DICOM could not be decoded with supported CT settings.") from exc


def decode(data):
    if not data or len(data) > MAX_BYTES:
        raise InputError("upload_size", "Select an image no larger than 12 MiB.", 413)
    if data[:4] in {b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"}:
        raise InputError("archive_unsupported", "Archives are unsupported. Select a single slice.", 415)
    if data[128:132] == b"DICM":
        return decode_dicom(data)
    if not (data.startswith(b"\x89PNG\r\n\x1a\n") or data.startswith(b"\xff\xd8\xff")):
        raise InputError("unsupported_format", "Select a single DICOM, PNG, or JPEG image.", 415)
    try:
        with Image.open(BytesIO(data), formats=sorted(IMAGE_FORMATS)) as source:
            image_format = source.format
            dimensions(*source.size)
            if getattr(source, "n_frames", 1) != 1:
                raise InputError("single_slice_required", "Animated images are unsupported.")
            source.verify()
        with Image.open(BytesIO(data), formats=sorted(IMAGE_FORMATS)) as source:
            displayed = ImageOps.exif_transpose(source).convert("L")
            pixels = np.asarray(displayed).copy()
        flags = ["Exported image. Raw Hounsfield units and orientation are unavailable."]
        if np.ptp(pixels) == 0:
            flags.append("Insufficient intensity variation for inference.")
        return Scan(pixels, InputMetadata(
            format=image_format, width=displayed.width, height=displayed.height, bytes=len(data)
        ), flags)
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, SyntaxError) as exc:
        raise InputError("invalid_image", "The image bytes could not be decoded.") from exc


def tensor_array(scan: Scan, config: Preprocessing):
    if scan.metadata.hu_available:
        channels = [window(scan.pixels, w.center, w.width) for w in config.windows]
        if scan.padding is not None:
            for channel in channels:
                channel[scan.padding] = 0
    else:
        channels = [scan.pixels.astype(np.float32) / 255] * 3
    resized = np.stack([
        np.asarray(Image.fromarray(channel).resize(config.size[::-1], Image.Resampling.BILINEAR))
        for channel in channels
    ])
    mean = np.asarray(config.mean, dtype=np.float32)[:, None, None]
    std = np.asarray(config.std, dtype=np.float32)[:, None, None]
    return np.ascontiguousarray((resized - mean) / std, dtype=np.float32)
