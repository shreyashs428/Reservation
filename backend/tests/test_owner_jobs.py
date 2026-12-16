import asyncio
from datetime import datetime, timedelta, timezone

from app import arrival, scheduler
from app.config import settings
from app.db import SessionLocal
from app.email import sender
from app.models import Booking

from .conftest import ADMIN
from .test_api import book, owner_token


def run(now):
    asyncio.run(scheduler.run_due_jobs(now))


def age_booking(ref, hours):
    with SessionLocal() as db:
        b = db.query(Booking).filter_by(reference=ref).one()
        b.created_at = datetime.now(timezone.utc) - timedelta(hours=hours)
        db.commit()


def owner_mails(word):
    return [m for m in sender.outbox if m["To"] == settings.owner_email and word in m["Subject"]]


def test_reminder_sent_once_for_requests_waiting_too_long(client, monkeypatch):
    monkeypatch.setattr(settings, "daily_summary_hour", -1)
    old = book(client, 5).json()["reference"]
    book(client, 10)  # fresh request: no reminder yet
    age_booking(old, settings.reminder_hours + 1)
    now = datetime.now(timezone.utc)
    run(now)
    reminders = owner_mails("Reminder")
    assert len(reminders) == 1
    assert old in reminders[0].get_body(preferencelist=("plain",)).get_content()
    run(now + timedelta(minutes=10))
    assert len(owner_mails("Reminder")) == 1  # never twice for the same request


def test_no_reminder_for_decided_requests(client, monkeypatch):
    monkeypatch.setattr(settings, "daily_summary_hour", -1)
    ref = book(client, 5).json()["reference"]
    client.post(f"/api/admin/bookings/{ref}/approve", headers=ADMIN)
    age_booking(ref, 100)
    run(datetime.now(timezone.utc))
    assert owner_mails("Reminder") == []


def test_daily_summary_once_a_day_and_only_with_news(client, monkeypatch):
    monkeypatch.setattr(settings, "daily_summary_hour", 0)
    now = datetime.now(timezone.utc)
    run(now)
    assert owner_mails("Today at") == []  # nothing to report
    sender.outbox.clear()
    book(client, 3)
    with SessionLocal() as db:  # new day state: allow another pass today for this test
        db.query(scheduler.AppState).delete()
        db.commit()
    run(now)
    summaries = owner_mails("Today at")
    assert len(summaries) == 1 and "1 waiting" in summaries[0]["Subject"]
    run(now + timedelta(minutes=10))
    assert len(owner_mails("Today at")) == 1


def test_confirmation_includes_filled_arrival_guide(client, tmp_path, monkeypatch):
    guide = tmp_path / "guide.json"
    guide.write_text('{"getting_there": "After 12 noon", "house_rules": ["No loud music after 10 pm"], "wifi": "", "emergency": [{"label": "Emergency", "phone": "112"}]}')
    monkeypatch.setattr(arrival, "GUIDE_FILE", guide)
    book(client, 4)
    token = owner_token()
    client.post(f"/api/review/{token}/approve")
    mail = next(m for m in sender.outbox if "confirmed" in m["Subject"])
    text = mail.get_body(preferencelist=("plain",)).get_content()
    html = mail.get_body(preferencelist=("html",)).get_content()
    assert "ARRIVAL GUIDE" in text and "After 12 noon" in text and "No loud music" in text and "112" in text
    assert "Wi-Fi" not in text  # empty fields are hidden
    assert "Arrival guide" in html


def test_missing_arrival_guide_is_harmless(monkeypatch, tmp_path):
    monkeypatch.setattr(arrival, "GUIDE_FILE", tmp_path / "nope.json")
    assert arrival.load_guide() == {"items": [], "house_rules": [], "contacts": []}
