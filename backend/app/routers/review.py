"""The owner's review page. The token in the email link is the only credential."""

from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from .. import decisions
from ..errors import AppError
from ..models import Booking
from ..rules import today
from ..schemas import AdjacentBooking, DecisionOut, RejectIn, ReviewOut
from ..services import adjacent_bookings, find_by_token

router = APIRouter(prefix="/review", tags=["review"])


def _load(token: str, db: Session) -> Booking:
    booking = find_by_token(db, token)
    if not booking:
        raise AppError(404, "NOT_FOUND", "This review link is not valid.")
    return booking


@router.get("/{token}", response_model=ReviewOut)
def get_review(token: str, db: Session = Depends(get_db)):
    b = _load(token, db)
    return ReviewOut(
        reference=b.reference,
        status=b.status.value,
        guest_name=b.guest_name,
        guest_email=b.guest_email,
        guest_phone=b.guest_phone,
        comments=b.comments,
        check_in=b.check_in,
        check_out=b.check_out,
        nights=b.nights,
        rejection_reason=b.rejection_reason,
        created_at=b.created_at,
        decided_at=b.decided_at,
        arriving_today=b.check_in == today(),
        adjacent=[
            AdjacentBooking(reference=a.reference, check_in=a.check_in, check_out=a.check_out, status=a.status.value)
            for a in adjacent_bookings(db, b)
        ],
    )


@router.post("/{token}/approve", response_model=DecisionOut)
def approve(token: str, background: BackgroundTasks, db: Session = Depends(get_db)):
    b = decisions.approve(db, _load(token, db), background)
    return DecisionOut(status=b.status.value)


@router.post("/{token}/reject", response_model=DecisionOut)
def reject(token: str, payload: RejectIn, background: BackgroundTasks, db: Session = Depends(get_db)):
    b = decisions.reject(db, _load(token, db), payload.reason, background)
    return DecisionOut(status=b.status.value)
