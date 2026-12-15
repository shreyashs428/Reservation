import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from sqlalchemy import inspect, text
from fastapi.staticfiles import StaticFiles

from . import models  # noqa: F401  (registers tables)
from .config import settings
from .db import Base, engine
from .errors import register_error_handlers
from .limiter import limiter
from .routers import admin, assistant, my_booking, photos, public, review
from .scheduler import run_forever

logging.basicConfig(level=logging.INFO)

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"


def _add_missing_columns() -> None:
    """Tiny migration step: create_all() does not add new columns to existing tables."""
    cols = {c["name"] for c in inspect(engine).get_columns("bookings")}
    if "reminded_at" not in cols:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE bookings ADD COLUMN reminded_at TIMESTAMP"))
    if "cancelled_at" not in cols:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE bookings ADD COLUMN cancelled_at TIMESTAMP"))
    if "cancel_reason" not in cols:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE bookings ADD COLUMN cancel_reason TEXT"))


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    _add_missing_columns()
    if settings.admin_password == "change-me":
        logging.getLogger("vrindavan").warning("ADMIN_PASSWORD is the default 'change-me'. Set it before going live.")
    job = asyncio.create_task(run_forever()) if settings.scheduler_enabled else None
    yield
    if job:
        job.cancel()


app = FastAPI(
    title=f"{settings.property_name} booking API",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
    lifespan=lifespan,
)
app.state.limiter = limiter
register_error_handlers(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (public.router, review.router, admin.router, assistant.router, my_booking.router, photos.router):
    app.include_router(r, prefix="/api")


@app.get("/api/health")
def health():
    return {"ok": True}


# ---- Serve the built React app (production). In development, Vite serves it instead. ----
if (STATIC_DIR / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str, request: Request):
        if full_path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "Not found", "code": "NOT_FOUND"})
        candidate = (STATIC_DIR / full_path).resolve()
        if full_path and candidate.is_file() and STATIC_DIR in candidate.parents:
            return FileResponse(candidate)
        return HTMLResponse(_index_html())


def _index_html() -> str:
    html = (STATIC_DIR / "index.html").read_text(encoding="utf-8")
    return html.replace("__SITE_URL__", settings.public_base_url.rstrip("/"))
