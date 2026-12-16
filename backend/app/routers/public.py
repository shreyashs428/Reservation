from datetime import date, timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..email import sender
from ..errors import AppError
from ..limiter import limiter
from ..models import Booking, BookedNight, BookingStatus
from ..rules import iter_nights, today, validate_stay
from ..attractions import load_attractions
from ..schemas import AttractionOut, AvailabilityOut, BookingCreate, BookingCreated, ConfigOut, NightStatus
from ..services import adjacent_bookings, hash_token, new_reference, new_token, taken_nights

router = APIRouter(tags=["public"])


@router.get("/config", response_model=ConfigOut)
def get_config():
    return ConfigOut(
        property_name=settings.property_name,
        property_city=settings.property_city,
        property_lat=settings.property_lat,
        property_lng=settings.property_lng,
        max_nights=settings.max_nights,
        advance_days=settings.advance_days,
        arrival_time=settings.expected_arrival_time,
        departure_time=settings.expected_departure_time,
        today=today(),
        assistant_enabled=settings.assistant_enabled,
        chat_mode=settings.chat_mode,
    )


@router.get("/attractions", response_model=list[AttractionOut])
def attractions():
    """Curated places to visit near the farmhouse (data in app/data/attractions.json)."""
    return load_attractions()


@router.get("/availability", response_model=AvailabilityOut)
def availability(
    start: date | None = Query(default=None),
    end: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    start = start or today()
    end = end or (start + timedelta(days=settings.advance_days + 7))
    if end <= start:
        raise AppError(422, "BAD_RANGE", "End must be after start.")
    if (end - start).days > 400:
        raise AppError(422, "BAD_RANGE", "Range is too long.")

    rows = db.execute(
        select(BookedNight.night, Booking.status)
        .outerjoin(Booking, Booking.id == BookedNight.booking_id)
        .where(BookedNight.night >= start, BookedNight.night < end)
        .order_by(BookedNight.night)
    ).all()
    nights = [
        # Owner blocks (no booking) look exactly like confirmed bookings to the public.
        NightStatus(date=night, status="pending" if status == BookingStatus.PENDING else "booked")
        for night, status in rows
    ]
    return AvailabilityOut(start=start, end=end, nights=nights)


@router.post("/bookings", response_model=BookingCreated, status_code=201)
@limiter.limit(lambda: settings.booking_rate_limit)
def create_booking(
    request: Request,
    payload: BookingCreate,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
):
    nights = validate_stay(
        payload.check_in,
        payload.check_out,
        today_=today(),
        max_nights=settings.max_nights,
        advance_days=settings.advance_days,
    )

    if payload.website:  # honeypot tripped: pretend it worked, store nothing
        return BookingCreated(
            reference="VR-" + "X" * 5, status="PENDING", nights=nights,
            check_in=payload.check_in, check_out=payload.check_out,
        )

    if taken_nights(db, payload.check_in, payload.check_out):
        raise AppError(409, "DATES_TAKEN", "Those dates were just taken. Please pick others.")

    token = new_token()
    booking = Booking(
        reference=new_reference(db),
        guest_name=payload.name,
        guest_email=str(payload.email).lower(),
        guest_phone=payload.phone,
        comments=payload.comments,
        check_in=payload.check_in,
        check_out=payload.check_out,
        nights=nights,
        status=BookingStatus.PENDING,
        review_token_hash=hash_token(token),
    )
    booking.booked_nights = [BookedNight(night=n) for n in iter_nights(payload.check_in, payload.check_out)]
    db.add(booking)
    try:
        db.commit()
    except IntegrityError:  # someone else grabbed a night between our check and our insert
        db.rollback()
        raise AppError(409, "DATES_TAKEN", "Those dates were just taken. Please pick others.")

    adjacent = adjacent_bookings(db, booking)
    arriving_today = booking.check_in == today()
    # Guest first: the owner email may wait on the optional AI summary.
    background.add_task(sender.send_guest_received, booking)
    background.add_task(sender.send_owner_request, booking, token, adjacent, arriving_today)

    return BookingCreated(
        reference=booking.reference,
        status=booking.status.value,
        nights=booking.nights,
        check_in=booking.check_in,
        check_out=booking.check_out,
    )
