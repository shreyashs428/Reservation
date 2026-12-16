from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded

from .rules import RuleError


class AppError(Exception):
    def __init__(self, status: int, code: str, detail: str, extra: dict[str, Any] | None = None):
        self.status = status
        self.code = code
        self.detail = detail
        self.extra = extra or {}


_FIELD_NAMES = {
    "name": "Name",
    "email": "Email",
    "phone": "Phone",
    "comments": "Comments",
    "reason": "Reason",
    "check_in": "Expected arrival",
    "check_out": "Expected departure",
}


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError):
        return JSONResponse(status_code=exc.status, content={"detail": exc.detail, "code": exc.code, **exc.extra})

    @app.exception_handler(RuleError)
    async def _rule_error(_: Request, exc: RuleError):
        return JSONResponse(status_code=422, content={"detail": exc.message, "code": exc.code})

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError):
        fields: dict[str, str] = {}
        for err in exc.errors():
            loc = [str(p) for p in err.get("loc", []) if p not in ("body", "query", "path")]
            key = loc[0] if loc else "request"
            msg = str(err.get("msg", "Invalid value")).removeprefix("Value error, ")
            fields.setdefault(key, msg)
        first_key, first_msg = next(iter(fields.items()), ("request", "Invalid request"))
        label = _FIELD_NAMES.get(first_key, first_key.capitalize())
        return JSONResponse(
            status_code=422,
            content={"detail": f"{label}: {first_msg}", "code": "VALIDATION", "fields": fields},
        )

    @app.exception_handler(RateLimitExceeded)
    async def _rate_limited(_: Request, exc: RateLimitExceeded):
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many requests. Please wait a little and try again.", "code": "RATE_LIMIT"},
        )
