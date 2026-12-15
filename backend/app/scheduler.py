"""Background jobs for the owner: reminders about waiting requests and a morning summary.

`run_due_jobs` does one pass and is safe to call repeatedly (state lives in the database),
so it works with one server process. The loop in `run_forever` calls it every few minutes.
"""

import asyncio
import logging
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .db import SessionLocal
from .email import sender
from .models import AppState, Booking, BookingStatus, OwnerBlock

log = logging.getLogger("vrindavan.scheduler")

CHECK_EVERY_SECONDS = 600
SUMMARY_KEY = "last_daily_summary"


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


async def send_due_reminders(db: Session, now: datetime) -> int:
    """Email the owner once about requests that have waited longer than `reminder_hours`."""
    cutoff = now - timedelta(hours=settings.reminder_hours)
    waiting = [
        b
        for b in db.scalars(
            select(Booking)
            .where(Booking.status == BookingStatus.PENDING, Booking.reminded_at.is_(None))
            .order_by(Booking.created_at)
        )
        if _aware(b.created_at) <= cutoff
    ]
    if not waiting:
        return 0
    await sender.send_owner_reminder(waiting, now)
    for b in waiting:
        b.reminded_at = now
    db.commit()
    return len(waiting)


async def send_daily_summary(db: Session, now: datetime) -> bool:
    """Once a day, after `daily_summary_hour` local time, email what needs attention. Skipped when there is nothing to say."""
    if settings.daily_summary_hour < 0:
        return False
    local = now.astimezone(ZoneInfo(settings.timezone))
    if local.hour < settings.daily_summary_hour:
        return False
    today = local.date()
    state = db.get(AppState, SUMMARY_KEY)
    if state and state.value == today.isoformat():
        return False

    pending = list(db.scalars(select(Booking).where(Booking.status == BookingStatus.PENDING).order_by(Booking.check_in)))
    week_end = today + timedelta(days=7)
    upcoming = list(
        db.scalars(
            select(Booking)
            .where(Booking.status == BookingStatus.APPROVED, Booking.check_in >= today, Booking.check_in < week_end)
            .order_by(Booking.check_in)
        )
    )
    departing = list(
        db.scalars(select(Booking).where(Booking.status == BookingStatus.APPROVED, Booking.check_out == today))
    )
    blocks = list(
        db.scalars(select(OwnerBlock).where(OwnerBlock.start_date < week_end, OwnerBlock.end_date > today).order_by(OwnerBlock.start_date))
    )

    if pending or upcoming or departing:
        await sender.send_owner_daily_summary(today, pending, upcoming, departing, blocks)
        sent = True
    else:
        sent = False
    if state:
        state.value = today.isoformat()
    else:
        db.add(AppState(key=SUMMARY_KEY, value=today.isoformat()))
    db.commit()
    return sent


async def run_due_jobs(now: datetime | None = None) -> None:
    now = now or datetime.now(timezone.utc)
    with SessionLocal() as db:
        try:
            await send_due_reminders(db, now)
            await send_daily_summary(db, now)
        except Exception:  # a failed pass must never stop the loop
            db.rollback()
            log.exception("Scheduled owner jobs failed")


async def run_forever() -> None:
    while True:
        await run_due_jobs()
        await asyncio.sleep(CHECK_EVERY_SECONDS)
