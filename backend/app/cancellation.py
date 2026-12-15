"""Guest self-service: find a booking by reference + email, and cancel it."""

from datetime import date

from fastapi import BackgroundTasks
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from .email import sender
from .errors import AppError
from .models import Booking, BookedNight, BookingStatus, utcnow

NOT_FOUND_MESSAGE = "We couldn't find a booking with that reference and email. Please check both and try again."


def find_for_guest(db: Session, reference: str, email: str) -> Booking:
    """Both must match. The error never says which one was wrong."""
    ref = (reference or "").strip().upper()
    mail = (email or "").strip().lower()
    booking = None
    if ref and mail:
        booking = db.scalar(
            select(Booking).where(Booking.reference == ref, func.lower(Booking.guest_email) == mail)
        )
    if booking is None:
        raise AppError(404, "NOT_FOUND", NOT_FOUND_MESSAGE)
    return booking


def can_cancel(booking: Booking, today_: date) -> bool:
    """Requests and confirmed stays can be cancelled until check-out day; finished stays cannot."""
    return booking.status in (BookingStatus.PENDING, BookingStatus.APPROVED) and booking.check_out > today_


def ensure_cancellable(booking: Booking, today_: date) -> None:
    if booking.status == BookingStatus.CANCELLED:
        raise AppError(409, "ALREADY_CANCELLED", "This booking is already cancelled.", {"status": booking.status.value})
    if booking.status == BookingStatus.REJECTED:
        raise AppError(
            409,
            "NOT_CANCELLABLE",
            "This request was not confirmed, so there is nothing to cancel.",
            {"status": booking.status.value},
        )
    if not can_cancel(booking, today_):
        raise AppError(
            409,
            "NOT_CANCELLABLE",
            "This stay has already ended, so it can no longer be cancelled.",
            {"status": booking.status.value},
        )


def cancel(db: Session, booking: Booking, reason: str | None, today_: date, background: BackgroundTasks) -> Booking:
    ensure_cancellable(booking, today_)
    was = booking.status
    now = utcnow()
    # Conditional update: if the owner decided (or another tab cancelled) a moment ago, nothing changes here.
    res = db.execute(
        update(Booking)
        .where(Booking.id == booking.id, Booking.status == was)
        .values(status=BookingStatus.CANCELLED, cancelled_at=now, cancel_reason=reason)
    )
    if res.rowcount != 1:
        db.rollback()
        db.refresh(booking)
        ensure_cancellable(booking, today_)  # raises with the up-to-date status
        raise AppError(409, "CONFLICT", "This booking just changed. Please look it up again.")
    db.execute(delete(BookedNight).where(BookedNight.booking_id == booking.id))  # frees the dates
    db.commit()
    db.refresh(booking)

    background.add_task(sender.send_guest_cancelled, booking, was)
    background.add_task(sender.send_owner_cancelled, booking, was)
    return booking
