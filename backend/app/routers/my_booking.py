"""Guest self-service: look up a booking with reference + email, and cancel it.

The reference and email together are the credential. Both endpoints are rate limited, and a miss
never says whether the reference or the email was wrong.
"""

from fastapi import APIRouter, BackgroundTasks, Depends, Request
from sqlalchemy.orm import Session

from .. import cancellation
from ..db import get_db
from ..limiter import limiter
from ..models import Booking
from ..rules import today
from ..schemas import MyBookingCancelIn, MyBookingLookupIn, MyBookingOut

router = APIRouter(prefix="/my-booking", tags=["my_booking"])

RATE = "10/minute"


def _out(b: Booking) -> MyBookingOut:
    return MyBookingOut(
        reference=b.reference,
        status=b.status.value,
        name=b.guest_name,
        check_in=b.check_in,
        check_out=b.check_out,
        nights=b.nights,
        comments=b.comments or "",
        created_at=b.created_at,
        decided_at=b.decided_at,
        rejection_reason=b.rejection_reason,
        cancelled_at=b.cancelled_at,
        cancel_reason=b.cancel_reason,
        can_cancel=cancellation.can_cancel(b, today()),
    )


@router.post("", response_model=MyBookingOut)
@limiter.limit(RATE)
def lookup(request: Request, payload: MyBookingLookupIn, db: Session = Depends(get_db)):
    return _out(cancellation.find_for_guest(db, payload.reference, payload.email))


@router.post("/cancel", response_model=MyBookingOut)
@limiter.limit(RATE)
def cancel(request: Request, payload: MyBookingCancelIn, background: BackgroundTasks, db: Session = Depends(get_db)):
    booking = cancellation.find_for_guest(db, payload.reference, payload.email)
    return _out(cancellation.cancel(db, booking, payload.reason, today(), background))
