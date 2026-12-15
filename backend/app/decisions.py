"""Approve / reject logic shared by the email review page and the owner area."""

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from .email import sender
from .errors import AppError
from .models import Booking, BookingStatus, utcnow


def ensure_pending(booking: Booking) -> None:
    if booking.status != BookingStatus.PENDING:
        raise AppError(
            409,
            "ALREADY_DECIDED",
            f"This booking was already {booking.status.value.lower()}.",
            {"status": booking.status.value},
        )


def approve(db: Session, booking: Booking, background: BackgroundTasks) -> Booking:
    ensure_pending(booking)
    booking.status = BookingStatus.APPROVED
    booking.decided_at = utcnow()
    db.commit()
    background.add_task(sender.send_guest_confirmed, booking)
    return booking


def reject(db: Session, booking: Booking, reason: str, background: BackgroundTasks) -> Booking:
    ensure_pending(booking)
    booking.status = BookingStatus.REJECTED
    booking.rejection_reason = reason
    booking.decided_at = utcnow()
    booking.booked_nights.clear()  # frees the dates
    db.commit()
    background.add_task(sender.send_guest_rejected, booking)
    return booking
