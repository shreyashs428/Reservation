"""AI assistant endpoints: the guest chat, the guest's "polish my note" helper and the owner's "polish my reason" helper.

The chat answers with Claude when credentials are set and with the offline helper
(basic_concierge.py) otherwise; AI_ASSISTANT=off switches it off (503 AI_DISABLED).
The polish endpoints need Claude and answer 503 AI_DISABLED without it.
"""

from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import assistant as ai
from .. import basic_concierge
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


def require_chat() -> None:
    if settings.chat_mode == "off":
        raise AppError(503, "AI_DISABLED", "The assistant is switched off.")


# Route-level dependencies run before body validation, so a disabled assistant always answers 503.
router = APIRouter(tags=["assistant"])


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
    steps: list[str] = []  # what the assistant looked up on the way, e.g. "Checked Sat 19 Dec to Mon 21 Dec"
    comments: str | None = None  # a draft for the comments box of the request form
    mode: Literal["ai", "basic"] = "ai"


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


class NoteIn(BaseModel):
    note: str = Field(min_length=2, max_length=1000)

    @field_validator("note")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Please write a few words first.")
        return v


# ---------- Guest chat ----------


@router.post("/assistant/chat", response_model=ChatOut, dependencies=[Depends(require_chat)])
@limiter.limit(lambda: settings.assistant_rate_limit)
def chat(request: Request, payload: ChatIn, db: Session = Depends(get_db)):
    messages = [{"role": m.role, "content": m.content} for m in payload.messages]
    if settings.chat_mode == "basic":
        answer = basic_concierge.chat(db, messages)
    else:
        answer = ai.chat(db, messages, lang=payload.lang)
    return ChatOut(
        reply=answer.reply, suggestion=answer.suggestion, steps=answer.steps, comments=answer.comments, mode=answer.mode
    )


# ---------- Guest: polish the "Who's coming?" note ----------


@router.post("/assistant/polish-note", response_model=PolishOut, dependencies=[Depends(require_assistant)])
@limiter.limit("5/minute;30/hour")
def polish_note(request: Request, payload: NoteIn):
    return PolishOut(text=ai.polish_note(payload.note))


# ---------- Owner: polish a rejection reason ----------


def _polish(db: Session, booking: Booking, reason: str) -> PolishOut:
    ensure_pending(booking)
    check_in, check_out = booking.check_in, booking.check_out
    db.rollback()  # nothing to write; don't hold a connection while the model works
    return PolishOut(text=ai.polish_reason(reason, check_in, check_out))


@router.post("/review/{token}/polish-reason", response_model=PolishOut, dependencies=[Depends(require_assistant)])
@limiter.limit("60/hour")
def polish_from_review(request: Request, token: str, payload: PolishIn, db: Session = Depends(get_db)):
    booking = find_by_token(db, token)
    if not booking:
        raise AppError(404, "NOT_FOUND", "This review link is not valid.")
    return _polish(db, booking, payload.reason)


@router.post(
    "/admin/bookings/{reference}/polish-reason",
    response_model=PolishOut,
    dependencies=[Depends(require_assistant), Depends(require_admin)],
)
@limiter.limit("60/hour")
def polish_from_admin(request: Request, reference: str, payload: PolishIn, db: Session = Depends(get_db)):
    booking = db.scalar(select(Booking).where(Booking.reference == reference.upper()))
    if not booking:
        raise AppError(404, "NOT_FOUND", "Booking not found.")
    return _polish(db, booking, payload.reason)
