"""The agent's tool loop and the offline concierge."""

import json
from types import SimpleNamespace

import pytest

from app import concierge_tools
from app.config import settings

from .test_assistant import CHAT, GUEST, ADMIN, book, chat_json, conversation, d, day, fake  # noqa: F401


def tool_use_response(*calls):
    content = [SimpleNamespace(type="thinking", thinking="", signature="sig")]
    for i, (name, args) in enumerate(calls):
        content.append(SimpleNamespace(type="tool_use", id=f"toolu_{i}", name=name, input=args))
    return SimpleNamespace(content=content, stop_reason="tool_use", stop_details=None, _request_id="req_tool")


# ---------- the agent loop ----------


def test_agent_checks_the_calendar_before_answering(client, fake):
    book(client, 5, 1)  # night d(5) is requested
    fake.queue += [
        tool_use_response(("check_stay", {"check_in": d(5), "check_out": d(7)}),
                          ("find_free_stays", {"from_date": d(5), "to_date": d(12), "nights": 2,
                                               "weekends_only": False, "limit": 3})),
        chat_json("That one is taken, but these are free.", d(6), d(8)),
    ]
    r = client.post(CHAT, json=conversation("Is the 5th free for 2 nights?"))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["suggestion"] == {"check_in": d(6), "check_out": d(8), "nights": 2}
    assert len(body["steps"]) == 2 and body["steps"][0].startswith("Checked ")
    assert body["mode"] == "ai"

    second = fake.calls[1]["messages"]
    assert second[-2]["role"] == "assistant" and second[-2]["content"][0].type == "thinking"  # kept as returned
    results = second[-1]["content"]
    assert [x["tool_use_id"] for x in results] == ["toolu_0", "toolu_1"]  # all results in one message
    first = json.loads(results[0]["content"])
    assert first["ok"] is False and first["taken_nights"] == [d(5)]
    assert "Asha" not in json.dumps(results)  # no guest details in tool output
    stays = json.loads(results[1]["content"])["stays"]
    assert stays and all(s["check_in"] != d(5) for s in stays)


def test_bad_tool_input_comes_back_as_an_error(client, fake):
    fake.queue += [tool_use_response(("check_stay", {"check_in": "soon", "check_out": "later"})), chat_json("Which dates?")]
    r = client.post(CHAT, json=conversation("Free?"))
    assert r.status_code == 200
    result = fake.calls[1]["messages"][-1]["content"][0]
    assert result["is_error"] is True


def test_endless_tool_calls_stop(client, fake):
    fake.queue += [tool_use_response(("nearby_places", {"interest": "kids", "limit": 2}))] * 10
    r = client.post(CHAT, json=conversation("Kids?"))
    assert r.status_code == 200 and r.json()["mode"] == "basic"  # gave up on the AI, answered offline
    assert len(fake.calls) == 6


def test_comments_draft_drops_contact_details(client, fake):
    fake.queue.append(SimpleNamespace(
        content=[SimpleNamespace(type="text", text=json.dumps({
            "reply": "Noted!", "suggested_check_in": None, "suggested_check_out": None,
            "form_comments": "4 people: Neha, Arjun. Call 98765 43210 or neha@example.com",
        }))], stop_reason="end_turn", stop_details=None, _request_id="r"))
    r = client.post(CHAT, json=conversation("We are 4"))
    comments = r.json()["comments"]
    assert comments.startswith("4 people: Neha, Arjun") and "98765" not in comments and "@" not in comments


def test_find_free_stays_respects_the_window_and_weekends(client, db_session=None):
    from app.db import SessionLocal
    with SessionLocal() as db:
        out = concierge_tools.find_free_stays(db, None, None, 5, True, 99)
    assert len(out["stays"]) == concierge_tools.MAX_RESULTS
    for s in out["stays"]:
        assert s["check_in"] >= d(0) and s["check_in"] <= d(settings.advance_days)
        assert concierge_tools.date.fromisoformat(s["check_in"]).weekday() in (4, 5)


# ---------- the offline concierge (no API key) ----------


@pytest.fixture
def basic(monkeypatch):
    monkeypatch.setattr(settings, "ai_assistant", "auto")
    monkeypatch.setattr(settings, "anthropic_api_key", "")
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_AUTH_TOKEN", raising=False)


def test_config_reports_basic_mode(client, basic):
    cfg = client.get("/api/config").json()
    assert cfg["chat_mode"] == "basic" and cfg["assistant_enabled"] is False


def test_basic_free_stay(client, basic):
    target = day(10)
    r = client.post(CHAT, json=conversation(f"Is {target.day} {target:%b} free for 2 nights?"))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["mode"] == "basic"
    assert body["suggestion"] == {"check_in": d(10), "check_out": d(12), "nights": 2}
    assert "free" in body["reply"]


def test_basic_taken_stay_offers_others(client, basic):
    book(client, 10, 1)
    target = day(10)
    body = client.post(CHAT, json=conversation(f"{target:%Y-%m-%d} for one night?")).json()
    assert "taken" in body["reply"]
    assert body["suggestion"] and body["suggestion"]["check_in"] != d(10)


def test_basic_rules_and_limits(client, basic):
    assert "approves or declines" in client.post(CHAT, json=conversation("How does booking work?")).json()["reply"]
    assert "up to 2 nights" in client.post(CHAT, json=conversation("Can we stay 5 nights?")).json()["reply"]
    far = day(settings.advance_days + 20)
    assert "days ahead" in client.post(CHAT, json=conversation(f"{far:%Y-%m-%d}?")).json()["reply"]


def test_basic_weekends_and_places(client, basic):
    body = client.post(CHAT, json=conversation("Any free weekends?")).json()
    assert body["suggestion"] is not None and body["suggestion"]["nights"] == 2
    body = client.post(CHAT, json=conversation("What can kids do nearby?")).json()
    assert "km" in body["reply"] and body["steps"] == ["Looked up places nearby"]


def test_basic_mode_keeps_polish_off(client, basic):
    ref = book(client, 3)
    r = client.post(f"/api/admin/bookings/{ref}/polish-reason", json={"reason": "Family function"}, headers=ADMIN)
    assert r.status_code == 503 and r.json()["code"] == "AI_DISABLED"


def test_basic_mode_keeps_note_polish_off(client, basic):
    r = client.post("/api/assistant/polish-note", json={"note": "Four of us, two kids"})
    assert r.status_code == 503 and r.json()["code"] == "AI_DISABLED"
