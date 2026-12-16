"""AI extras in emails (owner "At a glance", guest day plan), tested with a fake Anthropic client.

No network and no API key: every call goes to FakeMessages.
"""

import json
import time
from datetime import date
from types import SimpleNamespace

import anthropic
import pytest

from app import ai_emails
from app.config import settings
from app.email import sender

from .conftest import ADMIN
from .test_assistant import _REQ, FakeMessages, d, fake_response, status_error

GUEST = {
    "name": "Asha Zaveri",
    "email": "asha@example.com",
    "phone": "98765 43210",
    "comments": "We are 6 adults and 2 kids for my mother's 70th birthday: Asha, Ravi, Meena and Kiran.",
}
GLANCE = {
    "headcount": "6 adults, 2 kids",
    "names": ["Asha", "Ravi", "Meena", "Kiran", "Bob"],  # Bob isn't in the comments: must be dropped
    "occasion": "Mother's 70th birthday",
    "flags": ["8 people coming, only 4 named"],
}
PLAN = {
    "days": [
        {"place_ids": ["adalaj-stepwell", "invented-palace", "akshardham-gandhinagar"]},
        {"place_ids": ["sidi-saiyyed-mosque", "jama-masjid", "manek-chowk", "bhadra-fort"]},
        {"place_ids": ["sabarmati-ashram", "adalaj-stepwell"]},  # repeat: dropped
    ]
}


@pytest.fixture
def fake(monkeypatch):
    """Turns the assistant on and swaps the Anthropic client for a fake."""
    from app import assistant

    monkeypatch.setattr(settings, "ai_assistant", "on")
    messages = FakeMessages()
    monkeypatch.setattr(assistant, "get_client", lambda: SimpleNamespace(beta=SimpleNamespace(messages=messages)))
    return messages


def mail_to(to: str):
    return next(m for m in reversed(sender.outbox) if m["To"] == to)


def bodies(msg) -> tuple[str, str]:
    return msg.get_body(preferencelist=("html",)).get_content(), msg.get_body(preferencelist=("plain",)).get_content()


def book(client, ci: int = 10, nights: int = 2, guest: dict = GUEST) -> str:
    r = client.post("/api/bookings", json={**guest, "check_in": d(ci), "check_out": d(ci + nights)})
    assert r.status_code == 201, r.text
    return r.json()["reference"]


def approve(client, ref: str) -> None:
    assert client.post(f"/api/admin/bookings/{ref}/approve", headers=ADMIN).status_code == 200


# ---------- owner request: at a glance ----------


def test_glance_appears_with_valid_json(client, fake):
    fake.queue.append(fake_response(GLANCE))
    book(client)
    html, text = bodies(mail_to(settings.owner_email))
    assert "At a glance" in html and "AT A GLANCE" in text
    for value in ["6 adults, 2 kids", "Asha, Ravi, Meena, Kiran", "Mother&#39;s 70th birthday", "8 people coming, only 4 named"]:
        assert value in html
    assert "Bob" not in html and "Bob" not in text
    # Buttons and links are all still there.
    assert "action=approve" in html and "action=reject" in html and "/admin" in html

    call = fake.calls[0]
    assert call["model"] == settings.ai_model
    assert call["betas"] == ["server-side-fallback-2026-07-01"] and call["fallbacks"] == "default"
    assert call["output_config"]["format"]["schema"] == ai_emails.GLANCE_SCHEMA
    assert call["output_config"]["effort"] == settings.ai_effort
    assert call["system"][0]["cache_control"] == {"type": "ephemeral"}
    assert call["timeout"] <= ai_emails.AI_EMAIL_TIMEOUT
    for banned in ("thinking", "temperature", "tool_choice", "budget_tokens"):
        assert banned not in call
    assert call["messages"][-1]["role"] == "user"  # no prefill


def test_only_first_name_and_comments_are_sent(client, fake):
    fake.queue.append(fake_response(GLANCE))
    ref = book(client)
    fake.queue.append(fake_response(PLAN))
    approve(client, ref)
    assert len(fake.calls) == 2
    payload = json.dumps(fake.calls, default=str)
    for secret in ["asha@example.com", "98765", "43210", "Zaveri", ref]:
        assert secret not in payload
    assert "<guest_first_name>Asha</guest_first_name>" in payload
    assert GUEST["comments"] in payload


def test_glance_skipped_when_ai_is_off(client, fake, monkeypatch):
    monkeypatch.setattr(settings, "ai_assistant", "off")
    book(client)
    html, text = bodies(mail_to(settings.owner_email))
    assert "At a glance" not in html and "AT A GLANCE" not in text
    assert fake.calls == []


def test_glance_skipped_without_comments(client, fake):
    book(client, guest={**GUEST, "comments": ""})
    assert "At a glance" not in bodies(mail_to(settings.owner_email))[0]
    assert fake.calls == []


@pytest.mark.parametrize(
    "outcome",
    [
        status_error(anthropic.InternalServerError, 500),
        status_error(anthropic.RateLimitError, 429),
        status_error(anthropic.AuthenticationError, 401),
        RuntimeError("boom"),
        fake_response(stop_reason="refusal"),
        fake_response(stop_reason="max_tokens", text='{"headcount": '),
        fake_response(text="not json"),
        fake_response({"headcount": None, "names": [], "occasion": None, "flags": []}),  # nothing to show
        fake_response({"names": ["Zoe"], "headcount": None, "occasion": None, "flags": []}),  # invented name only
    ],
)
def test_glance_omitted_on_any_problem_but_email_still_sent(client, fake, outcome):
    fake.queue.append(outcome)
    ref = book(client)
    html, text = bodies(mail_to(settings.owner_email))
    assert ref in html and "action=approve" in text
    assert "At a glance" not in html and "AT A GLANCE" not in text
    assert any(m["To"] == GUEST["email"] for m in sender.outbox)  # the guest's receipt went out too


def test_slow_ai_is_abandoned(client, fake, monkeypatch):
    monkeypatch.setattr(ai_emails, "AI_EMAIL_TIMEOUT", 0.05)

    def slow(**kwargs):
        time.sleep(0.5)
        return fake_response(GLANCE)

    fake.create = slow
    book(client)
    assert "At a glance" not in bodies(mail_to(settings.owner_email))[0]


# ---------- guest confirmed: day plan ----------


def test_day_plan_uses_only_known_places(client, fake):
    fake.queue.append(fake_response(GLANCE))
    ref = book(client, ci=10, nights=2)
    fake.queue.append(fake_response(PLAN))
    approve(client, ref)
    html, text = bodies(mail_to(GUEST["email"]))
    assert "Ideas for your stay" in html and "Suggested by AI" in html and "suggested by AI" in text
    places = {p["id"]: p for p in ai_emails.load_attractions()}
    for pid in ["adalaj-stepwell", "sidi-saiyyed-mosque", "jama-masjid", "manek-chowk", "sabarmati-ashram"]:
        assert places[pid]["name"] in text
    assert places["bhadra-fort"]["name"] not in text  # a fourth place in one day is dropped
    assert "invented" not in html.lower()
    assert text.count(places["adalaj-stepwell"]["name"]) == 1  # no repeats
    assert "https://www.google.com/maps/dir/?api=1&amp;destination=23.1669,72.5802" in html
    assert f"/my-booking?ref={ref}" in html and "Manage your booking" in text
    # The request lists one entry per day of the stay (2 nights: 3 days).
    content = fake.calls[1]["messages"][0]["content"]
    assert content.count("- Day ") == 3 and "arrival day" in content and "departure day" in content
    assert fake.calls[1]["system"][0]["cache_control"] == {"type": "ephemeral"}
    assert "id adalaj-stepwell" in fake.calls[1]["system"][0]["text"]


@pytest.mark.parametrize(
    "outcome",
    [
        status_error(anthropic.APIStatusError, 500),
        anthropic.APITimeoutError(request=_REQ),
        fake_response(stop_reason="refusal"),
        fake_response({"days": [{"place_ids": ["nowhere", "made-up"]}]}),
        fake_response(text="[]"),
    ],
)
def test_confirmation_still_sent_when_day_plan_fails(client, fake, outcome):
    ref = book(client, guest={**GUEST, "comments": ""})
    fake.queue.append(outcome)
    approve(client, ref)
    html, text = bodies(mail_to(GUEST["email"]))
    assert "is confirmed" in html and ref in text
    assert "Ideas for your stay" not in html and "IDEAS FOR YOUR STAY" not in text
    assert f"/my-booking?ref={ref}" in html


def test_day_plan_off_when_ai_is_off(client, fake, monkeypatch):
    ref = book(client, guest={**GUEST, "comments": ""})
    monkeypatch.setattr(settings, "ai_assistant", "off")
    approve(client, ref)
    assert "Ideas for your stay" not in bodies(mail_to(GUEST["email"]))[0]
    assert fake.calls == []


def test_closed_days_are_respected():
    monday, tuesday = date(2026, 12, 21), date(2026, 12, 22)
    data = {"days": [{"place_ids": ["science-city", "lothal", "sabarmati-ashram"]}, {"place_ids": ["science-city"]}]}
    plan = ai_emails._clean_plan(data, [monday, tuesday])
    assert [s["id"] for s in plan[0]["stops"]] == ["lothal", "sabarmati-ashram"]  # Science City: closed on Mondays
    assert [s["id"] for s in plan[1]["stops"]] == ["science-city"]
    assert ai_emails._closed_weekdays({"tip": "The site museum is closed on Fridays."}) == set()
    assert ai_emails._closed_weekdays({"tip": "Closed on Mondays. Book tickets online."}) == {0}


def test_stay_days_and_directions(monkeypatch):
    assert len(ai_emails.stay_days(date(2026, 12, 19), date(2026, 12, 20))) == 2
    assert len(ai_emails.stay_days(date(2026, 12, 19), date(2026, 12, 21))) == 3
    place = {"lat": 23.1, "lng": 72.5}
    monkeypatch.setattr(settings, "property_lat", None)
    assert "origin" not in ai_emails.directions_url(place)
    monkeypatch.setattr(settings, "property_lat", 23.0)
    monkeypatch.setattr(settings, "property_lng", 72.4)
    assert ai_emails.directions_url(place).endswith("destination=23.1,72.5&origin=23.0,72.4")
