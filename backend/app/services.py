"""Shared database helpers."""

import hashlib
import secrets
from datetime import date

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .models import Booking, BookedNight, BookingStatus

_REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def new_token() -> str:
    return secrets.token_urlsafe(32)


def new_reference(db: Session) -> str:
    while True:
        ref = "VR-" + "".join(secrets.choice(_REF_ALPHABET) for _ in range(5))
        if not db.scalar(select(Booking.id).where(Booking.reference == ref)):
            return ref


def taken_nights(db: Session, start: date, end: date) -> list[BookedNight]:
    return list(
        db.scalars(select(BookedNight).where(BookedNight.night >= start, BookedNight.night < end).order_by(BookedNight.night))
    )


def adjacent_bookings(db: Session, booking: Booking) -> list[Booking]:
    """Active bookings by the same guest (email or phone) that touch this booking's dates."""
    return list(
        db.scalars(
            select(Booking)
            .where(
                Booking.id != booking.id,
                Booking.status.in_([BookingStatus.PENDING, BookingStatus.APPROVED]),
                or_(Booking.guest_email == booking.guest_email, Booking.guest_phone == booking.guest_phone),
                or_(Booking.check_out == booking.check_in, Booking.check_in == booking.check_out),
            )
            .order_by(Booking.check_in)
        )
    )


def find_by_token(db: Session, token: str) -> Booking | None:
    if not token or len(token) > 100:
        return None
    return db.scalar(select(Booking).where(Booking.review_token_hash == hash_token(token)))
