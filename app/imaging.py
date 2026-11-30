"""Photo intake: decode, auto-rotate, strip metadata, resize, and measure basic quality."""
from __future__ import annotations

import io
from dataclasses import dataclass

from PIL import Image, ImageFilter, ImageOps, ImageStat, UnidentifiedImageError

Image.MAX_IMAGE_PIXELS = 40_000_000  # refuse decompression bombs


class BadImage(ValueError):
    pass


@dataclass
class Processed:
    jpeg: bytes
    image: Image.Image   # RGB, already resized; handed to the model
    quality: dict


def process(raw: bytes, max_side: int) -> Processed:
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise BadImage("That file isn't an image we can read. Use a JPG, PNG or HEIC exported as JPG.")
    img = ImageOps.exif_transpose(img).convert("RGB")
    img.thumbnail((max_side, max_side))
    if min(img.size) < 200:
        raise BadImage("That photo is too small. Use the camera or a photo at least 200 px across.")

    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=88, optimize=True)  # no exif= argument, so GPS and device data are dropped
    return Processed(jpeg=buf.getvalue(), image=img, quality=measure(img))


def measure(img: Image.Image) -> dict:
    """Cheap server-side backstop to the app's on-device check. Thresholds are starting points; tune on real data."""
    gray = img.convert("L")
    small = gray.copy()
    small.thumbnail((512, 512))
    brightness = ImageStat.Stat(gray).mean[0]
    sharpness = ImageStat.Stat(small.filter(ImageFilter.FIND_EDGES)).var[0]
    warnings = []
    if brightness < 60:
        warnings.append("too_dark")
    elif brightness > 215:
        warnings.append("too_bright")
    if sharpness < 40:
        warnings.append("blurry")
    return {"brightness": round(brightness, 1), "sharpness": round(sharpness, 1), "warnings": warnings}
