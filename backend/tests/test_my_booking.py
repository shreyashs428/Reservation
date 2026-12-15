from datetime import timedelta

from app.db import SessionLocal
from app.email import sender
from app.models import Booking, BookedNight, BookingStatus
from app.rules import iter_nights, today
from app.services import hash_token, new_token

from .test_api import book, d, owner_token, statuses

OWNER = "chintankatira@gmail.com"
EMAIL = "asha@example.com"


def lookup(client, ref, email=EMAIL):
    return client.post("/api/my-booking", json={"reference": ref, "email": email})


def cancel(client, ref, email=EMAIL, reason=None):
    return client.post("/api/my-booking/cancel", json={"reference": ref, "email": email, "reason": reason})


def text_of(msg) -> str:
    return msg.get_body(preferencelist=("plain",)).get_content()


def insert(status: BookingStatus, ci_offset: int, nights: int = 1, ref: str = "VR-PAST1") -> str:
    """Bookings the public API cannot create (e.g. in the past) go straight into the database."""
    ci = today() + timedelta(days=ci_offset)
    co = ci + timedelta(days=nights)
    with SessionLocal() as db:
        b = Booking(
            reference=ref, guest_name="Asha Patel", guest_email=EMAIL, guest_phone="+919876543210",
            comments="", check_in=ci, check_out=co, nights=nights, status=status,
            review_token_hash=hash_token(new_token()),
        )
        if status in (BookingStatus.PENDING, BookingStatus.APPROVED):
            b.booked_nights = [BookedNight(night=n) for n in iter_nights(ci, co)]
        db.add(b)
        db.commit()
    return ref


def test_lookup_ok_case_insensitive(client):
    ref = book(client, 3, 2).json()["reference"]
    r = lookup(client, f"  {ref.lower()} ", "  ASHA@Example.com ")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["reference"] == ref and body["status"] == "PENDING"
    assert body["nights"] == 2 and body["check_in"] == d(3) and body["check_out"] == d(5)
    assert body["name"] == "Asha Patel" and body["can_cancel"] is True


def test_lookup_wrong_email_or_ref_is_generic_404(client):
    ref = book(client, 3).json()["reference"]
    wrong_email = lookup(client, ref, "someone@example.com")
    wrong_ref = lookup(client, "VR-ZZZZZ")
    assert wrong_email.status_code == 404 and wrong_ref.status_code == 404
    assert wrong_email.json()["detail"] == wrong_ref.json()["detail"]
    assert "reference and email" in wrong_email.json()["detail"]
    assert cancel(client, ref, "someone@example.com").status_code == 404
    assert statuses(client) == {d(3): "pending"}


def test_cancel_pending_frees_nights_and_dates_rebookable(client):
    ref = book(client, 3, 2).json()["reference"]
    sender.outbox.clear()
    r = cancel(client, ref, reason="  Change of plans, sorry!  ")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "CANCELLED" and body["can_cancel"] is False
    assert body["cancel_reason"] == "Change of plans, sorry!" and body["cancelled_at"]
    assert statuses(client) == {}
    assert book(client, 3, 2, email="other@example.com").status_code == 201

    guest = next(m for m in sender.outbox if m["To"] == EMAIL)
    owner = next(m for m in sender.outbox if m["To"] == OWNER)
    assert "cancelled" in guest["Subject"] and ref in guest["Subject"]
    assert "Change of plans" in text_of(guest)
    assert "Request withdrawn" in owner["Subject"]
    assert "Change of plans" in text_of(owner)


def test_cancel_approved_future_stay_warns_owner(client):
    ref = book(client, 5).json()["reference"]
    assert client.post(f"/api/review/{owner_token()}/approve").status_code == 200
    assert lookup(client, ref).json()["can_cancel"] is True
    sender.outbox.clear()
    r = cancel(client, ref)
    assert r.status_code == 200 and r.json()["status"] == "CANCELLED"
    assert statuses(client) == {}
    assert sorted(m["To"] for m in sender.outbox) == [EMAIL, OWNER]
    owner = next(m for m in sender.outbox if m["To"] == OWNER)
    assert "Confirmed stay cancelled" in owner["Subject"]
    assert "free again" in text_of(owner)


def test_cannot_cancel_rejected(client):
    ref = book(client, 3).json()["reference"]
    client.post(f"/api/review/{owner_token()}/reject", json={"reason": "Family is visiting"})
    body = lookup(client, ref).json()
    assert body["status"] == "REJECTED" and body["can_cancel"] is False
    assert body["rejection_reason"] == "Family is visiting"
    sender.outbox.clear()
    r = cancel(client, ref)
    assert r.status_code == 409 and r.json()["code"] == "NOT_CANCELLABLE"
    assert sender.outbox == []


def test_cannot_cancel_past_stay(client):
    ref = insert(BookingStatus.APPROVED, -3, 2)
    body = lookup(client, ref).json()
    assert body["status"] == "APPROVED" and body["can_cancel"] is False
    r = cancel(client, ref)
    assert r.status_code == 409 and r.json()["code"] == "NOT_CANCELLABLE"
    assert lookup(client, ref).json()["status"] == "APPROVED"


def test_current_stay_can_still_be_cancelled_until_checkout(client):
    ref = insert(BookingStatus.APPROVED, -1, 2, ref="VR-NOW01")
    assert lookup(client, ref).json()["can_cancel"] is True


def test_double_cancel_is_409(client):
    ref = book(client, 3).json()["reference"]
    assert cancel(client, ref).status_code == 200
    sender.outbox.clear()
    r = cancel(client, ref)
    assert r.status_code == 409 and r.json()["code"] == "ALREADY_CANCELLED"
    assert "already cancelled" in r.json()["detail"]
    assert sender.outbox == []


def test_owner_cannot_decide_cancelled_booking(client):
    ref = book(client, 3).json()["reference"]
    token = owner_token()
    cancel(client, ref)
    r = client.post(f"/api/review/{token}/approve")
    assert r.status_code == 409 and r.json()["status"] == "CANCELLED"
    assert r.json()["detail"] == "This booking was already cancelled."
    assert client.get(f"/api/review/{token}").json()["status"] == "CANCELLED"


def test_reason_too_long_is_422(client):
    ref = book(client, 3).json()["reference"]
    r = cancel(client, ref, reason="x" * 501)
    assert r.status_code == 422
    assert lookup(client, ref).json()["status"] == "PENDING"


def test_received_email_links_to_my_booking_without_email(client):
    ref = book(client, 3).json()["reference"]
    guest = next(m for m in sender.outbox if m["To"] == EMAIL)
    text = text_of(guest)
    assert f"/my-booking?ref={ref}" in text
    assert "email=" not in text
    html = guest.get_body(preferencelist=("html",)).get_content()
    assert f"/my-booking?ref={ref}" in html
