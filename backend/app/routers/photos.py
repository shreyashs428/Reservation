"""Photo gallery: the owner's own photos from the photos folder (see backend/photos/README.md)."""
from fastapi import APIRouter, Request, Response
from fastapi.responses import FileResponse

from .. import photos
from ..errors import AppError
from ..schemas import PhotoOut

router = APIRouter(tags=["photos"])


@router.get("/photos", response_model=list[PhotoOut])
def list_photos(response: Response):
    """Every photo in the folder, in caption order then by filename. The folder is read on each request."""
    response.headers["Cache-Control"] = "no-cache"
    return photos.list_photos()


@router.api_route("/photos/files/{name}", methods=["GET", "HEAD"], include_in_schema=False)
def photo_file(name: str, request: Request):
    photo = photos.find(name)
    if photo is None:
        raise AppError(404, "NOT_FOUND", "Photo not found.")
    # Listing URLs carry ?v=<mtime>, so a replaced file gets a new URL and the old one can be cached for long.
    versioned = request.query_params.get("v") == str(int(photo.mtime))
    return FileResponse(
        photo.path,
        media_type=photos.media_type(name),
        headers={
            "Cache-Control": "public, max-age=31536000, immutable" if versioned else "public, max-age=3600",
            "X-Content-Type-Options": "nosniff",
        },
    )
