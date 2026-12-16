"""Gemini provider, tested with a fake httpx.post: no network, no API key."""

from datetime import timedelta

import httpx
import pytest

from app import ai_emails, gemini
from app.config import settings
from app.rules import today

CHAT = "/api/assistant/chat"


def d(offset: int) -> str:
    return (today() + timedelta(days=offset)).isoformat()


def call(name: str, args: dict, call_id: str = "c1") -> dict:
    return {"candidates": [{"content": {"role": "model", "parts": [
        {"functionCall": {"name": name, "args": args, "id": call_id}, "thoughtSignature": "sig-abc"}
    ]}, "finishReason": "STOP"}]}


class FakeHttp:
    def __init__(self):
        self.bodies: list[dict] = []
        self.headers: list[dict] = []
        self.queue: list = []

    def __call__(self, url, json=None, headers=None, timeout=None):
        self.bodies.append(json)
        self.headers.append(headers)
        self.url = url
        item = self.queue.pop(0)
        if isinstance(item, Exception):
            raise item
        status, payload = item if isinstance(item, tuple) else (200, item)
        return httpx.Response(status, json=payload, request=httpx.Request("POST", url))


@pytest.fixture
def fake(monkeypatch):
    monkeypatch.setattr(settings, "ai_assistant", "auto")
    monkeypatch.setattr(settings, "ai_provider", "auto")
    monkeypatch.setattr(settings, "anthropic_api_key", "")
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_AUTH_TOKEN", raising=False)
    monkeypatch.setattr(settings, "groq_api_key", "")
    monkeypatch.setattr(settings, "gemini_api_key", "test-gemini-key")
    http = FakeHttp()
    monkeypatch.setattr(gemini.httpx, "post", http)
    return http


def ask(client, text="Is next weekend free?"):
    return client.post(CHAT, json={"messages": [{"role": "user", "content": text}]})


def test_provider_selection(monkeypatch, fake):
    assert settings.provider == "gemini" and settings.chat_mode == "ai"
    assert ai_emails.enabled() is False  # the email extras stay Claude-only
    monkeypatch.setattr(settings, "anthropic_api_key", "sk-test")
    assert settings.provider == "claude"
    monkeypatch.setattr(settings, "ai_provider", "gemini")
    assert settings.provider == "gemini"
    monkeypatch.setattr(settings, "ai_provider", "auto")
    monkeypatch.setattr(settings, "anthropic_api_key", "")
    monkeypatch.setattr(settings, "gemini_api_key", "")
    assert settings.provider is None and settings.chat_mode == "basic"


def test_chat_runs_tools_then_answers(client, fake):
    ci, co = d(5), d(6)
    fake.queue = [
        call("check_stay", {"check_in": ci, "check_out": co}),
        call("give_answer", {"reply": "That night is free!", "suggested_check_in": ci,
                             "suggested_check_out": co, "form_comments": "Family visit"}, "c2"),
    ]
    r = ask(client)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["reply"] == "That night is free!"
    assert body["suggestion"]["check_in"] == ci and body["suggestion"]["nights"] == 1
    assert body["comments"] == "Family visit" and body["mode"] == "ai" and len(body["steps"]) == 1
    assert fake.headers[0]["x-goog-api-key"] == "test-gemini-key"
    assert settings.gemini_model in fake.url
    first, second = fake.bodies
    names = [f["name"] for f in first["tools"][0]["functionDeclarations"]]
    assert names == ["check_stay", "find_free_stays", "nearby_places", "give_answer"]
    assert first["toolConfig"]["functionCallingConfig"]["mode"] == "ANY"
    # The model turn goes back unchanged (thought signature included), followed by the tool result.
    assert second["contents"][1]["parts"][0]["thoughtSignature"] == "sig-abc"
    result = second["contents"][2]["parts"][0]["functionResponse"]
    assert result["id"] == "c1" and result["response"]["result"]["ok"] is True


def test_plain_text_answer_is_used(client, fake):
    fake.queue = [{"candidates": [{"content": {"parts": [{"text": "Hello there"}]}, "finishReason": "STOP"}]}]
    r = ask(client, "Hi")
    assert r.status_code == 200 and r.json()["reply"] == "Hello there" and r.json()["suggestion"] is None


def test_safety_block_gives_polite_reply(client, fake):
    fake.queue = [{"candidates": [{"finishReason": "SAFETY"}]}]
    r = ask(client)
    assert r.status_code == 200 and r.json()["suggestion"] is None and r.json()["reply"]


@pytest.mark.parametrize("status,code,tries", [(401, "AI_NOT_CONFIGURED", 1), (429, "AI_BUSY", 3), (503, "AI_BUSY", 3), (400, "AI_UNAVAILABLE", 1)])
def test_http_errors(client, fake, status, code, tries):
    # Busy answers are retried (AI_RETRIES=2 extra tries). The chat then falls back to the offline helper;
    # the polish helper has no fallback, so it shows the error.
    fake.queue = [(status, {"error": {"message": "x"}})] * tries
    r = ask(client)
    assert r.status_code == 200 and r.json()["mode"] == "basic" and fake.queue == []
    fake.queue = [(status, {"error": {"message": "x"}})] * tries
    r = client.post("/api/assistant/polish-note", json={"note": "Four of us"})
    assert r.status_code in (502, 503) and r.json()["code"] == code and fake.queue == []


def test_busy_then_ok_is_retried(client, fake):
    fake.queue = [(503, {"error": {"message": "overloaded"}}), call("give_answer", {"reply": "Hi!"})]
    r = ask(client)
    assert r.status_code == 200 and r.json()["reply"] == "Hi!" and r.json()["mode"] == "ai"


def test_network_error(client, fake):
    fake.queue = [httpx.ConnectError("down")] * 3
    assert ask(client).json()["mode"] == "basic"


def test_suggestion_outside_rules_is_dropped(client, fake):
    fake.queue = [call("give_answer", {"reply": "Try these", "suggested_check_in": d(200),
                                        "suggested_check_out": d(201), "form_comments": None})]
    body = ask(client).json()
    assert body["suggestion"] is None and "Try these" in body["reply"]


def test_polish_uses_gemini(fake):
    from app import assistant

    fake.queue = [call("give_text", {"text": "We have a family function that weekend."})]
    out = assistant.polish_reason("family function", today() + timedelta(days=3), today() + timedelta(days=4))
    assert out == "We have a family function that weekend."


def test_guest_note_polish_uses_gemini(client, fake):
    fake.queue = [call("give_text", {"text": "We are three adults: Ravi, Neha and Om."})]
    r = client.post("/api/assistant/polish-note", json={"note": "3 adults ravi neha om"})
    assert r.status_code == 200 and r.json()["text"] == "We are three adults: Ravi, Neha and Om."
    body = fake.bodies[0]
    assert "<guest_note>" in body["contents"][0]["parts"][0]["text"]
    assert "give_text function's text" in body["systemInstruction"]["parts"][0]["text"]
