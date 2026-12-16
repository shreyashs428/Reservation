"""Booking rules as pure functions, so they are easy to unit test."""

from collections.abc import Iterator
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from .config import settings


class RuleError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def today() -> date:
    """'Today' at the farm house, not on the server."""
    return datetime.now(ZoneInfo(settings.timezone)).date()


def iter_nights(start: date, end: date) -> Iterator[date]:
    """Nights from start (inclusive) to end (exclusive)."""
    d = start
    while d < end:
        yield d
        d += timedelta(days=1)


def validate_stay(
    check_in: date,
    check_out: date,
    *,
    today_: date,
    max_nights: int,
    advance_days: int,
) -> int:
    """Validate a guest stay and return the number of nights."""
    nights = (check_out - check_in).days
    if nights < 1:
        raise RuleError("MIN_NIGHTS", "Please pick at least one night.")
    if nights > max_nights:
        raise RuleError("MAX_NIGHTS", f"A booking can be at most {max_nights} nights.")
    if check_in < today_:
        raise RuleError("PAST_DATE", "The arrival day can't be in the past.")
    if check_in > today_ + timedelta(days=advance_days):
        raise RuleError("TOO_FAR", f"Bookings open {advance_days} days ahead.")
    return nights


def validate_block(start: date, end: date, *, today_: date) -> int:
    """Owner blocks have no length or advance limit."""
    nights = (end - start).days
    if nights < 1:
        raise RuleError("MIN_NIGHTS", "Please pick at least one night.")
    if start < today_:
        raise RuleError("PAST_DATE", "You can't block dates in the past.")
    if nights > 366:
        raise RuleError("TOO_LONG", "A single block can be at most one year.")
    return nights
