"""Owner-supplied photo gallery.

The owner drops image files into a folder (default backend/photos, override
with the PHOTOS_DIR environment variable) and, optionally, a captions.json
next to them. The folder is read on every request, so new photos appear
without restarting the server. Image dimensions are read from the file
header (no Pillow) and cached by (name, size, mtime).
"""
from __future__ import annotations

import json
import logging
import os
import re
import struct
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO
from urllib.parse import quote

log = logging.getLogger("vrindavan.photos")

DEFAULT_DIR = Path(__file__).resolve().parent.parent / "photos"
CAPTIONS_FILE = "captions.json"

MEDIA_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".avif": "image/avif",
}


def photos_dir() -> Path:
    raw = os.environ.get("PHOTOS_DIR", "").strip()
    return Path(raw).expanduser() if raw else DEFAULT_DIR


def media_type(name: str) -> str | None:
    return MEDIA_TYPES.get(Path(name).suffix.lower())


@dataclass(frozen=True)
class PhotoFile:
    name: str
    path: Path
    size: int
    mtime: float


def _is_allowed_name(name: str) -> bool:
    return (
        bool(name)
        and not name.startswith(".")
        and "/" not in name
        and "\\" not in name
        and "\x00" not in name
        and media_type(name) is not None
    )


def scan(folder: Path | None = None) -> dict[str, PhotoFile]:
    """Image files directly inside the folder, keyed by exact filename."""
    folder = folder or photos_dir()
    out: dict[str, PhotoFile] = {}
    try:
        root = folder.resolve(strict=True)
        entries = list(os.scandir(root))
    except (FileNotFoundError, NotADirectoryError, PermissionError):
        return out
    for entry in entries:
        if not _is_allowed_name(entry.name):
            continue
        try:
            path = Path(entry.path).resolve(strict=True)
            if path.parent != root or not path.is_file():
                continue  # symlink pointing outside the folder, or not a file
            st = path.stat()
        except OSError:
            continue
        out[entry.name] = PhotoFile(entry.name, path, st.st_size, st.st_mtime)
    return out


def find(name: str) -> PhotoFile | None:
    """The photo with exactly this filename, or None. Never resolves paths from user input."""
    if not _is_allowed_name(name):
        return None
    return scan().get(name)


# ---------------------------------------------------------------- captions


def load_captions(folder: Path | None = None) -> dict[str, dict]:
    path = (folder or photos_dir()) / CAPTIONS_FILE
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}
    except (OSError, ValueError) as exc:
        log.warning("Ignoring %s: %s", path, exc)
        return {}
    if not isinstance(data, dict):
        log.warning("Ignoring %s: expected an object of filename -> details", path)
        return {}
    out: dict[str, dict] = {}
    for key, value in data.items():
        if isinstance(value, str):
            value = {"caption": value}
        if isinstance(value, dict):
            out[str(key)] = value
    return out


def _text(value) -> str | None:
    if isinstance(value, str) and value.strip():
        return value.strip()
    return None


def _order(value) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        try:
            return float(value.strip())
        except ValueError:
            return None
    return None


_CAMERA_NAME = re.compile(r"^(img|dsc|dscn|dscf|pxl|mvimg|photo|image|pic|screenshot|whatsapp image)?[\s\d_.:-]*$", re.I)


def alt_from_filename(name: str, index: int) -> str:
    """'01_front-verandah.jpg' -> 'Front verandah'. Camera names fall back to a generic label."""
    stem = Path(name).stem
    text = re.sub(r"[_\-.+]+", " ", stem)
    text = re.sub(r"^\s*\d+\s+", "", text)  # leading order number
    text = re.sub(r"\s+", " ", text).strip()
    if not text or _CAMERA_NAME.match(text) or not re.search(r"[A-Za-z]", text):
        return f"Farmhouse photo {index}"
    return text[0].upper() + text[1:]


# ---------------------------------------------------------------- dimensions

_dims_cache: dict[tuple[str, int, float], tuple[int, int] | None] = {}


def dimensions(photo: PhotoFile) -> tuple[int, int] | None:
    key = (str(photo.path), photo.size, photo.mtime)
    if key not in _dims_cache:
        try:
            with photo.path.open("rb") as fh:
                dims = read_dimensions(fh)
        except (OSError, struct.error, ValueError, IndexError):
            dims = None
        if len(_dims_cache) > 2000:
            _dims_cache.clear()
        _dims_cache[key] = dims
    return _dims_cache[key]


def read_dimensions(fh: BinaryIO) -> tuple[int, int] | None:
    """(width, height) as displayed, from a JPEG/PNG/WebP header. None if unknown (e.g. AVIF)."""
    head = fh.read(32)
    if head.startswith(b"\x89PNG\r\n\x1a\n") and head[12:16] == b"IHDR":
        w, h = struct.unpack(">II", head[16:24])
        return _valid(w, h)
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        head += fh.read(32)
        return _webp(head)
    if head[:2] == b"\xff\xd8":
        fh.seek(2)
        return _jpeg(fh)
    return None


def _valid(w: int, h: int) -> tuple[int, int] | None:
    return (w, h) if 0 < w < 100_000 and 0 < h < 100_000 else None


def _webp(b: bytes) -> tuple[int, int] | None:
    chunk = b[12:16]
    if chunk == b"VP8X":
        w = int.from_bytes(b[24:27], "little") + 1
        h = int.from_bytes(b[27:30], "little") + 1
        return _valid(w, h)
    if chunk == b"VP8L" and b[20] == 0x2F:
        bits = int.from_bytes(b[21:25], "little")
        return _valid((bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1)
    if chunk == b"VP8 " and b[23:26] == b"\x9d\x01\x2a":
        w, h = struct.unpack("<HH", b[26:30])
        return _valid(w & 0x3FFF, h & 0x3FFF)
    return None


_SOF = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}


def _jpeg(fh: BinaryIO) -> tuple[int, int] | None:
    orientation = 1
    for _ in range(500):
        byte = fh.read(1)
        if not byte:
            return None
        if byte != b"\xff":
            continue
        marker = fh.read(1)
        while marker == b"\xff":
            marker = fh.read(1)
        if not marker:
            return None
        m = marker[0]
        if m in (0xD8, 0x01) or 0xD0 <= m <= 0xD7:
            continue
        if m in (0xD9, 0xDA):
            return None
        length = struct.unpack(">H", fh.read(2))[0]
        if length < 2:
            return None
        if m in _SOF:
            seg = fh.read(5)
            h, w = struct.unpack(">HH", seg[1:5])
            # Browsers apply EXIF orientation, so report the displayed size.
            return _valid(h, w) if orientation in (5, 6, 7, 8) else _valid(w, h)
        if m == 0xE1 and orientation == 1:
            seg = fh.read(length - 2)
            orientation = _exif_orientation(seg) or 1
            continue
        fh.seek(length - 2, os.SEEK_CUR)
    return None


def _exif_orientation(seg: bytes) -> int | None:
    if not seg.startswith(b"Exif\x00\x00"):
        return None
    t = seg[6:]
    if t[:2] == b"II":
        e = "<"
    elif t[:2] == b"MM":
        e = ">"
    else:
        return None
    ifd = struct.unpack(e + "I", t[4:8])[0]
    count = struct.unpack(e + "H", t[ifd : ifd + 2])[0]
    for i in range(count):
        off = ifd + 2 + i * 12
        tag = struct.unpack(e + "H", t[off : off + 2])[0]
        if tag == 0x0112:
            return struct.unpack(e + "H", t[off + 8 : off + 10])[0]
    return None


# ---------------------------------------------------------------- listing


def list_photos() -> list[dict]:
    folder = photos_dir()
    files = scan(folder)
    if not files:
        return []
    captions = load_captions(folder)

    def sort_key(name: str):
        order = _order(captions.get(name, {}).get("order"))
        return (order is None, order if order is not None else 0.0, name.casefold(), name)

    out = []
    for i, name in enumerate(sorted(files, key=sort_key), start=1):
        photo = files[name]
        meta = captions.get(name, {})
        dims = dimensions(photo)
        out.append(
            {
                "url": f"/api/photos/files/{quote(name)}?v={int(photo.mtime)}",
                "width": dims[0] if dims else None,
                "height": dims[1] if dims else None,
                "caption": _text(meta.get("caption")),
                "alt": _text(meta.get("alt")) or alt_from_filename(name, i),
            }
        )
    return out
