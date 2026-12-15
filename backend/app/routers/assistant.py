"""AI assistant endpoints: the guest chat and the owner's "polish my reason" helper.

Every endpoint answers 503 AI_DISABLED until the assistant is enabled (see config.py).
"""

from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import assistant as ai
from ..config import settings
from ..db import get_db
from ..decisions import ensure_pending
from ..errors import AppError
from ..limiter import limiter
from ..models import Booking
from ..services import find_by_token
from .admin import require_admin


def require_assistant() -> None:
    if not settings.assistant_enabled:
        raise AppError(503, "AI_DISABLED", "The assistant is switched off.")


# The router-level dependency runs before body validation, so a disabled assistant always answers 503.
router = APIRouter(tags=["assistant"], dependencies=[Depends(require_assistant)])


# ---------- Models ----------


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1500)

    @field_validator("content")
    @classmethod
    def _not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Messages can't be empty.")
        return v


class ChatIn(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=16)
    # The language the guest is using the website in; the reply follows it.
    lang: Literal["en", "hi", "gu"] = "en"

    @field_validator("messages")
    @classmethod
    def _turns(cls, v: list[ChatMessage]) -> list[ChatMessage]:
        if v[0].role != "user" or v[-1].role != "user":
            raise ValueError("The conversation must start and end with a guest message.")
        if any(a.role == b.role for a, b in zip(v, v[1:])):
            raise ValueError("Guest and assistant messages must take turns.")
        return v


class Suggestion(BaseModel):
    check_in: date
    check_out: date
    nights: int


class ChatOut(BaseModel):
    reply: str
    suggestion: Suggestion | None = None


class PolishIn(BaseModel):
    reason: str = Field(min_length=2, max_length=500)

    @field_validator("reason")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Please write a short note first.")
        return v


class PolishOut(BaseModel):
    text: str


# ---------- Guest chat ----------


@router.post("/assistant/chat", response_model=ChatOut)
@limiter.limit(lambda: settings.assistant_rate_limit)
def chat(request: Request, payload: ChatIn, db: Session = Depends(get_db)):
    answer = ai.chat(db, [{"role": m.role, "content": m.content} for m in payload.messages], lang=payload.lang)
    return ChatOut(reply=answer.reply, suggestion=answer.suggestion)


# ---------- Owner: polish a rejection reason ----------


def _polish(db: Session, booking: Booking, reason: str) -> PolishOut:
    ensure_pending(booking)
    check_in, check_out = booking.check_in, booking.check_out
    db.rollback()  # nothing to write; don't hold a connection while the model works
    return PolishOut(text=ai.polish_reason(reason, check_in, check_out))


@router.post("/review/{token}/polish-reason", response_model=PolishOut)
@limiter.limit("60/hour")
def polish_from_review(request: Request, token: str, payload: PolishIn, db: Session = Depends(get_db)):
    booking = find_by_token(db, token)
    if not booking:
        raise AppError(404, "NOT_FOUND", "This review link is not valid.")
    return _polish(db, booking, payload.reason)


@router.post(
    "/admin/bookings/{reference}/polish-reason",
    response_model=PolishOut,
    dependencies=[Depends(require_admin)],
)
@limiter.limit("60/hour")
def polish_from_admin(request: Request, reference: str, payload: PolishIn, db: Session = Depends(get_db)):
    booking = db.scalar(select(Booking).where(Booking.reference == reference.upper()))
    if not booking:
        raise AppError(404, "NOT_FOUND", "Booking not found.")
    return _polish(db, booking, payload.reason)
