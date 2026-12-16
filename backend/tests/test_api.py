import re
from datetime import timedelta

from app.email import sender
from app.rules import today

from .conftest import ADMIN


def d(offset: int) -> str:
    return (today() + timedelta(days=offset)).isoformat()


def book(client, ci: int, nights: int = 1, **over):
    body = {
        "name": "Asha Patel",
        "email": "asha@example.com",
        "phone": "98765 43210",
        "comments": "4 people: Asha, Ravi, Meera, Dev",
        "check_in": d(ci),
        "check_out": d(ci + nights),
    }
    body.update(over)
    return client.post("/api/bookings", json=body)


def owner_token() -> str:
    owner_mail = next(m for m in sender.outbox if m["To"] == "chintankatira@gmail.com")
    text = owner_mail.get_body(preferencelist=("plain",)).get_content()
    return re.search(r"/review/([A-Za-z0-9_\-]+)\?action=approve", text).group(1)


def statuses(client):
    r = client.get("/api/availability")
    return {n["date"]: n["status"] for n in r.json()["nights"]}


def test_config(client):
    r = client.get("/api/config").json()
    assert r["max_nights"] == 2 and r["advance_days"] == 90
    assert r["property_city"] == "Ahmedabad"
    assert r["assistant_enabled"] is False


def test_attractions_are_valid_and_near_ahmedabad(client):
    places = client.get("/api/attractions").json()
    assert len(places) >= 20
    assert len({p["id"] for p in places}) == len(places)
    categories = {"heritage", "spiritual", "nature", "family", "food", "daytrip"}
    for p in places:
        # Everything listed is in Gujarat, within a long day trip of Ahmedabad.
        assert 20.0 < p["lat"] < 24.8 and 68.0 < p["lng"] < 74.6, p["id"]
        assert abs(p["lat"] - 23.0225) < 2.5 and abs(p["lng"] - 72.5714) < 2.5, p["id"]
        assert p["category"] in categories, p["id"]
        assert set(p["good_for"]) <= {"kids", "elders"}, p["id"]
        assert p["name"] and p["area"] and p["summary"] and p["time_needed"], p["id"]
        # No prices or clock times: these change and are not verified.
        text = " ".join(filter(None, [p["summary"], p["tip"], p["best_time"]]))
        assert not re.search(r"₹|\bRs\b|\d\s?(am|pm)\b", text, re.I), p["id"]
    # Every category has something in it.
    assert {p["category"] for p in places} == categories


def test_create_booking_holds_nights_and_sends_two_emails(client):
    r = book(client, 3, 2)
    assert r.status_code == 201, r.text
    assert r.json()["reference"].startswith("VR-")
    assert statuses(client) == {d(3): "pending", d(4): "pending"}
    assert sorted(m["To"] for m in sender.outbox) == ["asha@example.com", "chintankatira@gmail.com"]


def test_phone_normalised_and_validated(client):
    assert book(client, 3, phone="+91 98765-43210").status_code == 201
    r = book(client, 10, phone="12345")
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION"
    assert "phone" in r.json()["fields"]


def test_rule_errors(client):
    assert book(client, 3, 3).json()["code"] == "MAX_NIGHTS"
    assert book(client, 91, 1).json()["code"] == "TOO_FAR"
    assert book(client, -1, 1).json()["code"] == "PAST_DATE"


def test_overlap_refused_back_to_back_allowed(client):
    assert book(client, 5, 2).status_code == 201
    r = book(client, 6, 1, email="other@example.com", phone="9123456789")
    assert r.status_code == 409 and r.json()["code"] == "DATES_TAKEN"
    assert book(client, 7, 1, email="other@example.com", phone="9123456789").status_code == 201


def test_back_to_back_same_guest_warns_owner(client):
    book(client, 5, 2)
    sender.outbox.clear()
    assert book(client, 7, 2).status_code == 201
    owner_mail = next(m for m in sender.outbox if m["To"] == "chintankatira@gmail.com")
    assert "back-to-back" in owner_mail["Subject"].lower()
    review = client.get(f"/api/review/{owner_token()}").json()
    assert len(review["adjacent"]) == 1


def test_same_day_flagged(client):
    book(client, 0, 1)
    owner_mail = next(m for m in sender.outbox if m["To"] == "chintankatira@gmail.com")
    assert "Arriving today" in owner_mail["Subject"]


def test_honeypot_stores_nothing(client):
    r = book(client, 3, 1, website="http://spam")
    assert r.status_code == 201
    assert statuses(client) == {}
    assert sender.outbox == []


def test_approve_flow(client):
    book(client, 3, 2)
    token = owner_token()
    r = client.get(f"/api/review/{token}")
    assert r.status_code == 200 and r.json()["status"] == "PENDING"
    sender.outbox.clear()
    assert client.post(f"/api/review/{token}/approve").json()["status"] == "APPROVED"
    assert statuses(client) == {d(3): "booked", d(4): "booked"}
    assert sender.outbox[0]["To"] == "asha@example.com"
    assert "confirmed" in sender.outbox[0]["Subject"]
    r = client.post(f"/api/review/{token}/approve")
    assert r.status_code == 409 and r.json()["status"] == "APPROVED"


def test_reject_flow_requires_reason_and_frees_dates(client):
    book(client, 3, 2)
    token = owner_token()
    assert client.post(f"/api/review/{token}/reject", json={"reason": ""}).status_code == 422
    sender.outbox.clear()
    r = client.post(f"/api/review/{token}/reject", json={"reason": "Family is using the house that weekend"})
    assert r.json()["status"] == "REJECTED"
    assert statuses(client) == {}
    body = sender.outbox[0].get_body(preferencelist=("plain",)).get_content()
    assert "Family is using the house that weekend" in body
    assert client.post(f"/api/review/{token}/approve").status_code == 409


def test_unknown_token(client):
    assert client.get("/api/review/nope").status_code == 404


def test_admin_requires_key(client):
    assert client.get("/api/admin/blocks").status_code == 401
    assert client.get("/api/admin/blocks", headers={"X-Admin-Key": "wrong"}).status_code == 401
    assert client.post("/api/admin/login", headers=ADMIN).status_code == 204


def test_admin_block_lifecycle(client):
    r = client.post("/api/admin/blocks", headers=ADMIN, json={"start_date": d(120), "end_date": d(130), "note": "Diwali"})
    assert r.status_code == 201, r.text
    block_id = r.json()["id"]
    s = client.get("/api/availability", params={"start": d(0), "end": d(200)}).json()["nights"]
    assert len(s) == 10 and all(n["status"] == "booked" for n in s)
    # guests can't book into a block
    assert client.get("/api/admin/blocks", headers=ADMIN).json()[0]["note"] == "Diwali"
    assert client.delete(f"/api/admin/blocks/{block_id}", headers=ADMIN).status_code == 204
    assert client.get("/api/availability", params={"start": d(0), "end": d(200)}).json()["nights"] == []


def test_block_over_booking_lists_conflicts(client):
    book(client, 5, 2)
    r = client.post("/api/admin/blocks", headers=ADMIN, json={"start_date": d(4), "end_date": d(8)})
    assert r.status_code == 409
    assert r.json()["conflicts"][0]["guest_name"] == "Asha Patel"


def test_guest_cannot_book_blocked_night(client):
    client.post("/api/admin/blocks", headers=ADMIN, json={"start_date": d(5), "end_date": d(6)})
    assert book(client, 5, 1).status_code == 409


def test_admin_upcoming_bookings(client):
    book(client, 5, 1)
    rows = client.get("/api/admin/bookings", headers=ADMIN).json()
    assert rows[0]["status"] == "PENDING" and rows[0]["guest_name"] == "Asha Patel"


def test_admin_approve_from_owner_area(client):
    ref = book(client, 5, 2).json()["reference"]
    token = owner_token()
    assert client.post(f"/api/admin/bookings/{ref}/approve").status_code == 401
    sender.outbox.clear()
    r = client.post(f"/api/admin/bookings/{ref}/approve", headers=ADMIN)
    assert r.status_code == 200 and r.json()["status"] == "APPROVED"
    assert statuses(client) == {d(5): "booked", d(6): "booked"}
    assert "confirmed" in sender.outbox[0]["Subject"]
    # the email link now reports the decision instead of acting again
    assert client.post(f"/api/review/{token}/approve").status_code == 409
    assert client.post(f"/api/admin/bookings/{ref}/approve", headers=ADMIN).status_code == 409


def test_admin_reject_from_owner_area(client):
    ref = book(client, 5, 2).json()["reference"]
    assert client.post(f"/api/admin/bookings/{ref}/reject", headers=ADMIN, json={"reason": "no"}).status_code == 422
    sender.outbox.clear()
    r = client.post(f"/api/admin/bookings/{ref}/reject", headers=ADMIN, json={"reason": "House under repair"})
    assert r.json()["status"] == "REJECTED"
    assert statuses(client) == {}
    assert "House under repair" in sender.outbox[0].get_body(preferencelist=("plain",)).get_content()


def test_admin_unknown_reference(client):
    assert client.post("/api/admin/bookings/VR-NOPE1/approve", headers=ADMIN).status_code == 404


def test_admin_list_flags_back_to_back_and_today(client):
    first = book(client, 0, 1).json()["reference"]
    second = book(client, 1, 2).json()["reference"]
    rows = {r["reference"]: r for r in client.get("/api/admin/bookings", headers=ADMIN).json()}
    assert rows[first]["arriving_today"] is True
    assert rows[first]["back_to_back"] == [second]


def _set(reference, **fields):
    """Change a stored booking directly, for states the API can't reach (like a stay in the past)."""
    from sqlalchemy import select

    from app.db import SessionLocal
    from app.models import Booking

    with SessionLocal() as db:
        b = db.scalar(select(Booking).where(Booking.reference == reference))
        for k, v in fields.items():
            setattr(b, k, v)
        db.commit()


def test_admin_list_shows_every_request_newest_first(client):
    from datetime import datetime, timezone

    from app.models import BookingStatus

    pending = book(client, 20, 1).json()["reference"]
    approved = book(client, 10, 1).json()["reference"]
    rejected = book(client, 30, 1).json()["reference"]
    cancelled = book(client, 40, 1).json()["reference"]
    past = book(client, 50, 1).json()["reference"]
    assert client.post(f"/api/admin/bookings/{approved}/approve", headers=ADMIN).status_code == 200
    r = client.post(f"/api/admin/bookings/{rejected}/reject", headers=ADMIN, json={"reason": "House under repair"})
    assert r.status_code == 200
    _set(cancelled, status=BookingStatus.CANCELLED)
    # A stay that already happened, approved long ago.
    _set(past, status=BookingStatus.APPROVED, check_in=today() - timedelta(days=9), check_out=today() - timedelta(days=8))
    # Spread the request times so the order is certain.
    for i, ref in enumerate([pending, approved, rejected, cancelled, past]):
        _set(ref, created_at=datetime(2026, 12, 1, 10, i, tzinfo=timezone.utc))

    rows = client.get("/api/admin/bookings", headers=ADMIN).json()
    assert [r["reference"] for r in rows] == [past, cancelled, rejected, approved, pending]
    by_ref = {r["reference"]: r for r in rows}
    assert by_ref[rejected]["status"] == "REJECTED"
    assert by_ref[rejected]["rejection_reason"] == "House under repair"
    assert by_ref[rejected]["decided_at"]
    assert by_ref[cancelled]["status"] == "CANCELLED"
    assert by_ref[past]["past"] is True and by_ref[past]["status"] == "APPROVED"
    assert by_ref[pending]["past"] is False and by_ref[pending]["created_at"]
    assert by_ref[rejected]["back_to_back"] == [] and by_ref[rejected]["arriving_today"] is False


def test_admin_list_needs_the_owner_password(client):
    book(client, 5, 1)
    assert client.get("/api/admin/bookings").status_code == 401


def test_blank_name_is_rejected(client):
    r = book(client, 5, name="     ")
    assert r.status_code == 422
    assert "name" in r.json()["fields"]


def test_name_and_comments_are_trimmed(client):
    r = book(client, 6, name="  Asha Patel  ", comments="  Two adults.  ")
    assert r.status_code == 201
    ref = r.json()["reference"]
    rows = client.get("/api/admin/bookings", headers=ADMIN).json()
    row = next(b for b in rows if b["reference"] == ref)
    assert row["guest_name"] == "Asha Patel"
    assert row["comments"] == "Two adults."


def test_decision_cannot_be_changed_after_approval(client):
    ref = book(client, 7).json()["reference"]
    assert client.post(f"/api/admin/bookings/{ref}/approve", headers=ADMIN).status_code == 200
    r = client.post(f"/api/admin/bookings/{ref}/reject", headers=ADMIN, json={"reason": "Changed my mind"})
    assert r.status_code == 409
    assert r.json()["code"] == "ALREADY_DECIDED"


def test_departure_day_is_open_for_next_arrival_after_approval(client):
    ref = book(client, 10, 2).json()["reference"]
    assert client.post(f"/api/admin/bookings/{ref}/approve", headers=ADMIN).status_code == 200
    other = {"email": "next@example.com", "phone": "9123456780"}
    # arrive on the day the approved stay leaves
    assert book(client, 12, 1, **other).status_code == 201
    # leave on the day the approved stay arrives
    assert book(client, 9, 1, email="before@example.com", phone="9123456781").status_code == 201
    nights = {n["date"] for n in client.get("/api/availability", params={"start": d(0), "end": d(30)}).json()["nights"]}
    assert d(10) in nights and d(11) in nights and d(12) in nights and d(9) in nights


def test_block_edges_allow_arrival_and_departure(client):
    client.post("/api/admin/blocks", headers=ADMIN, json={"start_date": d(20), "end_date": d(22)})
    # leave on the block's first day, arrive on the day it ends
    assert book(client, 19, 1).status_code == 201
    assert book(client, 22, 1, email="b@example.com", phone="9123456782").status_code == 201
    # a stay running into the block is refused
    assert book(client, 21, 1, email="c@example.com", phone="9123456783").status_code == 409


def test_config_and_emails_show_expected_times_without_check_in_words(client):
    cfg = client.get("/api/config").json()
    assert cfg["arrival_time"] == "12:00 PM" and cfg["departure_time"] == "11:00 AM"
    sender.outbox.clear()
    assert book(client, 6, 1).status_code == 201
    for m in sender.outbox:
        text = m.get_body(preferencelist=("plain",)).get_content()
        html = m.get_body(preferencelist=("html",)).get_content()
        assert "Expected arrival" in text and "12:00 PM" in text and "11:00 AM" in text
        for body in (text, html, m["Subject"]):
            assert "check-in" not in body.lower() and "check-out" not in body.lower()
