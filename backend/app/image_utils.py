"""Image upload validation, MIME verification, resizing, and compression."""

from __future__ import annotations

import io
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

from .errors import AppError, ERROR_IMAGE_TOO_LARGE, ERROR_INVALID_IMAGE

ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}

ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP"}


@dataclass(frozen=True)
class ProcessedImage:
    bytes_data: bytes
    mime_type: str
    width: int
    height: int
    original_bytes: int
    resized: bool


def validate_and_prepare_image(
    raw_bytes: bytes,
    declared_content_type: str | None,
    max_bytes: int,
    max_dimension: int = 1536,
    jpeg_quality: int = 85,
) -> ProcessedImage:
    """Validate uploaded bytes as a safe image and resize/compress if needed."""
    if not raw_bytes:
        raise AppError(
            ERROR_INVALID_IMAGE,
            "Please upload a non-empty image file (PNG, JPEG, or WebP).",
            status_code=400,
        )

    if len(raw_bytes) > max_bytes:
        limit_mb = max_bytes // (1024 * 1024)
        raise AppError(
            ERROR_IMAGE_TOO_LARGE,
            f"Image exceeds the {limit_mb} MB upload limit. Please compress or crop it and try again.",
            status_code=413,
        )

    normalized_mime = (declared_content_type or "").split(";")[0].strip().lower()
    if normalized_mime and normalized_mime not in ALLOWED_MIME_TYPES:
        raise AppError(
            ERROR_INVALID_IMAGE,
            "Unsupported file type. Upload a PNG, JPEG, or WebP diagram image.",
            status_code=400,
        )

    # Verify actual image bytes (do not trust file extension or Content-Type header).
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            if img_format not in ALLOWED_PIL_FORMATS:
                raise AppError(
                    ERROR_INVALID_IMAGE,
                    "Unsupported image format. Upload a PNG, JPEG, or WebP image.",
                    status_code=400,
                )
            img.verify()
    except AppError:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise AppError(
            ERROR_INVALID_IMAGE,
            "The uploaded file could not be read as a valid image.",
            status_code=400,
        ) from exc

    # Re-open to apply EXIF orientation, resize, and re-encode cleanly.
    with Image.open(io.BytesIO(raw_bytes)) as img:
        img = ImageOps.exif_transpose(img)
        orig_w, orig_h = img.size
        resized = False

        if max(orig_w, orig_h) > max_dimension:
            img.thumbnail((max_dimension, max_dimension), Image.Resampling.LANCZOS)
            resized = True

        # Choose output format: preserve PNG when small/transparent, otherwise JPEG.
        has_alpha = img.mode in ("RGBA", "LA") or (
            img.mode == "P" and "transparency" in img.info
        )

        buffer = io.BytesIO()
        if img_format == "PNG" and not resized and len(raw_bytes) <= 2 * 1024 * 1024:
            img.save(buffer, format="PNG", optimize=True)
            out_mime = "image/png"
        elif has_alpha:
            # Flatten onto white background so pencil/ink sketches stay legible.
            rgba = img.convert("RGBA")
            white_bg = Image.new("RGB", rgba.size, (255, 255, 255))
            white_bg.paste(rgba, mask=rgba.split()[3])
            white_bg.save(buffer, format="JPEG", quality=jpeg_quality, optimize=True)
            out_mime = "image/jpeg"
            resized = resized or (len(buffer.getvalue()) < len(raw_bytes))
        else:
            rgb = img.convert("RGB")
            rgb.save(buffer, format="JPEG", quality=jpeg_quality, optimize=True)
            out_mime = "image/jpeg"

        final_w, final_h = img.size
        return ProcessedImage(
            bytes_data=buffer.getvalue(),
            mime_type=out_mime,
            width=final_w,
            height=final_h,
            original_bytes=len(raw_bytes),
            resized=resized,
        )
