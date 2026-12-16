"""Owner-only endpoints, protected by ADMIN_PASSWORD sent in the X-Admin-Key header."""

import secrets

from fastapi import APIRouter, BackgroundTasks, Depends, Header, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import decisions
from ..config import settings
from ..db import get_db
from ..errors import AppError
from ..limiter import limiter
from ..models import Booking, BookedNight, BookingStatus, OwnerBlock
from ..rules import iter_nights, today, validate_block
from ..schemas import AdminBookingOut, BlockIn, BlockOut, DecisionOut, RejectIn
from ..services import adjacent_bookings, taken_nights

router = APIRouter(prefix="/admin", tags=["admin"])


def require_admin(x_admin_key: str = Header(default="")) -> None:
    if not x_admin_key or not secrets.compare_digest(x_admin_key.encode(), settings.admin_password.encode()):
        raise AppError(401, "UNAUTHORIZED", "Wrong owner password.")


@router.post("/login", status_code=204)
@limiter.limit("10/minute")
def login(request: Request, _: None = Depends(require_admin)):
    """Lets the admin page check a password before showing the dashboard."""
    return None


@router.get("/blocks", response_model=list[BlockOut], dependencies=[Depends(require_admin)])
def list_blocks(db: Session = Depends(get_db)):
    return db.scalars(
        select(OwnerBlock).where(OwnerBlock.end_date > today()).order_by(OwnerBlock.start_date)
    ).all()


@router.post("/blocks", response_model=BlockOut, status_code=201, dependencies=[Depends(require_admin)])
def create_block(payload: BlockIn, db: Session = Depends(get_db)):
    validate_block(payload.start_date, payload.end_date, today_=today())

    clashes = taken_nights(db, payload.start_date, payload.end_date)
    if clashes:
        bookings = {n.booking.reference: n.booking for n in clashes if n.booking}
        has_block = any(n.block_id for n in clashes)
        conflicts = [
            {
                "reference": b.reference,
                "guest_name": b.guest_name,
                "check_in": b.check_in.isoformat(),
                "check_out": b.check_out.isoformat(),
                "status": b.status.value,
            }
            for b in bookings.values()
        ]
        if conflicts:
            detail = "Some of these dates already have guest bookings. Reject those first, or pick other dates."
        else:
            detail = "Some of these dates are already blocked."
        raise AppError(409, "CONFLICT", detail, {"conflicts": conflicts, "overlaps_block": has_block})

    block = OwnerBlock(
        start_date=payload.start_date,
        end_date=payload.end_date,
        note=(payload.note or "").strip() or None,
    )
    block.booked_nights = [BookedNight(night=n) for n in iter_nights(payload.start_date, payload.end_date)]
    db.add(block)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(409, "CONFLICT", "Those dates were just taken. Refresh and try again.", {"conflicts": []})
    return block


@router.delete("/blocks/{block_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_block(block_id: int, db: Session = Depends(get_db)):
    block = db.get(OwnerBlock, block_id)
    if not block:
        raise AppError(404, "NOT_FOUND", "Block not found.")
    db.delete(block)
    db.commit()
    return None


@router.get("/bookings", response_model=list[AdminBookingOut], dependencies=[Depends(require_admin)])
def all_bookings(db: Session = Depends(get_db)):
    """Every request the house has had, whatever its status or dates, newest request first."""
    rows = db.scalars(select(Booking).order_by(Booking.created_at.desc(), Booking.id.desc())).all()
    t = today()
    active = (BookingStatus.PENDING, BookingStatus.APPROVED)
    out = []
    for b in rows:
        item = AdminBookingOut.model_validate(b)
        if b.status in active:
            item.arriving_today = b.check_in == t
            item.back_to_back = [a.reference for a in adjacent_bookings(db, b)]
        item.past = b.check_out <= t
        out.append(item)
    return out


def _by_reference(reference: str, db: Session) -> Booking:
    b = db.scalar(select(Booking).where(Booking.reference == reference.upper()))
    if not b:
        raise AppError(404, "NOT_FOUND", "Booking not found.")
    return b


@router.post("/bookings/{reference}/approve", response_model=DecisionOut, dependencies=[Depends(require_admin)])
def approve_booking(reference: str, background: BackgroundTasks, db: Session = Depends(get_db)):
    b = decisions.approve(db, _by_reference(reference, db), background)
    return DecisionOut(status=b.status.value)


@router.post("/bookings/{reference}/reject", response_model=DecisionOut, dependencies=[Depends(require_admin)])
def reject_booking(reference: str, payload: RejectIn, background: BackgroundTasks, db: Session = Depends(get_db)):
    b = decisions.reject(db, _by_reference(reference, db), payload.reason, background)
    return DecisionOut(status=b.status.value)
