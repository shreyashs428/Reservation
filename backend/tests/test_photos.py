import json
import struct
import zlib

import pytest

from app import photos


def png_bytes(width: int, height: int) -> bytes:
    """A tiny valid PNG of a single grey colour."""

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0)
    raw = b"".join(b"\x00" + b"\x80" * width for _ in range(height))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


@pytest.fixture
def folder(tmp_path, monkeypatch):
    d = tmp_path / "photos"
    d.mkdir()
    monkeypatch.setenv("PHOTOS_DIR", str(d))
    return d


def test_empty_folder_returns_empty_list(client, folder):
    (folder / "README.md").write_text("not a photo")
    r = client.get("/api/photos")
    assert r.status_code == 200
    assert r.json() == []


def test_missing_folder_returns_empty_list(client, tmp_path, monkeypatch):
    monkeypatch.setenv("PHOTOS_DIR", str(tmp_path / "does-not-exist"))
    assert client.get("/api/photos").json() == []


def test_lists_photos_with_dimensions_and_alt(client, folder):
    (folder / "front-verandah.png").write_bytes(png_bytes(4, 3))
    (folder / "IMG_1234.PNG").write_bytes(png_bytes(2, 5))
    (folder / "notes.txt").write_text("ignored")
    (folder / ".hidden.png").write_bytes(png_bytes(1, 1))

    r = client.get("/api/photos")
    assert r.status_code == 200
    items = r.json()
    assert [i["url"].split("?")[0] for i in items] == ["/api/photos/files/front-verandah.png", "/api/photos/files/IMG_1234.PNG"]
    first, second = items
    assert (first["width"], first["height"]) == (4, 3)
    assert (second["width"], second["height"]) == (2, 5)
    assert first["alt"] == "Front verandah"
    assert second["alt"] == "Farmhouse photo 2"
    assert first["caption"] is None


def test_picks_up_new_files_without_restart(client, folder):
    assert client.get("/api/photos").json() == []
    (folder / "a.png").write_bytes(png_bytes(1, 1))
    assert len(client.get("/api/photos").json()) == 1


def test_order_and_captions(client, folder):
    for name in ("a.png", "b.png", "c.png", "d.png"):
        (folder / name).write_bytes(png_bytes(2, 2))
    (folder / "captions.json").write_text(
        json.dumps(
            {
                "c.png": {"caption": "The gate", "alt": "Iron gate", "order": 1},
                "a.png": {"order": 2},
                "d.png": "Just a caption",
            }
        )
    )
    items = client.get("/api/photos").json()
    names = [i["url"].split("?")[0].rsplit("/", 1)[1] for i in items]
    assert names == ["c.png", "a.png", "b.png", "d.png"]
    assert items[0]["caption"] == "The gate"
    assert items[0]["alt"] == "Iron gate"
    assert items[3]["caption"] == "Just a caption"


def test_broken_captions_file_is_ignored(client, folder):
    (folder / "a.png").write_bytes(png_bytes(1, 1))
    (folder / "captions.json").write_text("{ not json")
    items = client.get("/api/photos").json()
    assert len(items) == 1 and items[0]["caption"] is None


def test_serves_file_with_headers(client, folder):
    data = png_bytes(3, 3)
    (folder / "a.png").write_bytes(data)
    url = client.get("/api/photos").json()[0]["url"]
    r = client.get(url)
    assert r.status_code == 200
    assert r.content == data
    assert r.headers["content-type"] == "image/png"
    assert "max-age" in r.headers["cache-control"]
    assert r.headers["x-content-type-options"] == "nosniff"


@pytest.mark.parametrize(
    "path",
    [
        "/api/photos/files/..%2Fsecret.png",
        "/api/photos/files/%2e%2e%2fsecret.png",
        "/api/photos/files/..%5Csecret.png",
        "/api/photos/files/%2Fetc%2Fpasswd",
        "/api/photos/files/%2e%2e",
        "/api/photos/files/..%2F..%2Fapp%2Fmain.py",
        "/api/photos/files/sub%2Finner.png",
        "/api/photos/files/missing.png",
        "/api/photos/files/.hidden.png",
    ],
)
def test_traversal_and_unknown_names_404(client, folder, path):
    (folder.parent / "secret.png").write_bytes(png_bytes(1, 1))
    (folder / "sub").mkdir()
    (folder / "sub" / "inner.png").write_bytes(png_bytes(1, 1))
    (folder / ".hidden.png").write_bytes(png_bytes(1, 1))
    assert client.get(path).status_code == 404


def test_symlink_outside_folder_is_not_served(client, folder):
    secret = folder.parent / "secret.png"
    secret.write_bytes(png_bytes(1, 1))
    (folder / "link.png").symlink_to(secret)
    assert client.get("/api/photos").json() == []
    assert client.get("/api/photos/files/link.png").status_code == 404


@pytest.mark.parametrize("name", ["captions.json", "README.md", "notes.txt", "photo.gif", "photo.svg"])
def test_wrong_extension_404(client, folder, name):
    (folder / name).write_text("x")
    assert client.get(f"/api/photos/files/{name}").status_code == 404


def test_jpeg_and_webp_dimensions():
    import io

    # Minimal JPEG header: SOI, APP1 EXIF (orientation 6 = rotated), SOF0 800x600.
    tiff = b"MM\x00*\x00\x00\x00\x08" + b"\x00\x01" + b"\x01\x12\x00\x03\x00\x00\x00\x01\x00\x06\x00\x00" + b"\x00\x00\x00\x00"
    app1 = b"Exif\x00\x00" + tiff
    jpeg = (
        b"\xff\xd8"
        + b"\xff\xe1" + struct.pack(">H", len(app1) + 2) + app1
        + b"\xff\xc0" + struct.pack(">HBHH", 17, 8, 600, 800) + b"\x03" + b"\x00" * 9
    )
    assert photos.read_dimensions(io.BytesIO(jpeg)) == (600, 800)

    vp8x = b"RIFF" + b"\x00" * 4 + b"WEBP" + b"VP8X" + struct.pack("<I", 10) + b"\x00" * 4
    vp8x += (1279).to_bytes(3, "little") + (719).to_bytes(3, "little")
    assert photos.read_dimensions(io.BytesIO(vp8x)) == (1280, 720)

    assert photos.read_dimensions(io.BytesIO(b"\x00\x00\x00\x1cftypavif" + b"\x00" * 40)) is None
