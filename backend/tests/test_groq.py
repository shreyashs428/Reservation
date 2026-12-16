"""Groq provider and the provider fallback chain, tested with a fake httpx.post: no network, no API key."""

import json
from datetime import timedelta

import httpx
import pytest

from app import ai_emails, gemini, groq
from app.config import settings
from app.rules import today

CHAT = "/api/assistant/chat"
NOTE = "/api/assistant/polish-note"


def d(offset: int) -> str:
    return (today() + timedelta(days=offset)).isoformat()


def tool_call(name: str, args: dict, call_id: str = "call_1") -> dict:
    return {"choices": [{"finish_reason": "tool_calls", "message": {"role": "assistant", "content": None, "tool_calls": [
        {"id": call_id, "type": "function", "function": {"name": name, "arguments": json.dumps(args)}}
    ]}}]}


def text(content: str) -> dict:
    return {"choices": [{"finish_reason": "stop", "message": {"role": "assistant", "content": content}}]}


def gemini_answer(reply: str) -> dict:
    return {"candidates": [{"content": {"role": "model", "parts": [
        {"functionCall": {"name": "give_answer", "args": {"reply": reply}, "id": "g1"}}
    ]}, "finishReason": "STOP"}]}


class FakeHttp:
    def __init__(self):
        self.calls: list[tuple[str, dict, dict]] = []
        self.queue: list = []

    def __call__(self, url, json=None, headers=None, timeout=None):
        self.calls.append((url, json, headers))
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
    monkeypatch.setattr(settings, "groq_api_key", "test-groq-key")
    monkeypatch.setattr(settings, "gemini_api_key", "")
    http = FakeHttp()
    monkeypatch.setattr(httpx, "post", http)  # both providers call httpx.post through ai_http
    return http


def ask(client, msg="Is next weekend free?"):
    return client.post(CHAT, json={"messages": [{"role": "user", "content": msg}]})


def test_provider_order(monkeypatch, fake):
    assert settings.providers == ["groq"] and settings.chat_mode == "ai"
    assert ai_emails.enabled() is False  # the email extras stay Claude-only
    monkeypatch.setattr(settings, "gemini_api_key", "g-key")
    assert settings.providers == ["groq", "gemini"]
    monkeypatch.setattr(settings, "anthropic_api_key", "sk-test")
    assert settings.providers == ["claude", "groq", "gemini"]
    monkeypatch.setattr(settings, "ai_provider", "gemini")
    assert settings.providers == ["gemini", "claude", "groq"]
    monkeypatch.setattr(settings, "ai_provider", "groq")
    monkeypatch.setattr(settings, "groq_api_key", "")
    assert settings.provider == "groq" and settings.assistant_enabled  # forced, but Claude and Gemini can still answer


def test_groq_runs_tools_then_answers(client, fake):
    ci, co = d(5), d(6)
    fake.queue = [
        tool_call("check_stay", {"check_in": ci, "check_out": co}),
        tool_call("give_answer", {"reply": "That night is free!", "suggested_check_in": ci,
                                  "suggested_check_out": co, "form_comments": "Family visit"}, "call_2"),
    ]
    r = ask(client)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["reply"] == "That night is free!" and body["mode"] == "ai"
    assert body["suggestion"]["check_in"] == ci and body["comments"] == "Family visit" and len(body["steps"]) == 1
    (url, first, headers), (_, second, _) = fake.calls
    assert url == groq.API_URL and headers["Authorization"] == "Bearer test-groq-key"
    assert first["model"] == settings.groq_model and first["messages"][0]["role"] == "system"
    names = [t["function"]["name"] for t in first["tools"]]
    assert names == ["check_stay", "find_free_stays", "nearby_places", "give_answer"]
    assert second["messages"][-2]["tool_calls"][0]["id"] == "call_1"
    result = second["messages"][-1]
    assert result["role"] == "tool" and result["tool_call_id"] == "call_1" and json.loads(result["content"])["ok"] is True


def test_groq_plain_text_answer_is_used(client, fake):
    fake.queue = [text("Hello! How can I help?")]
    r = ask(client, "Hi")
    assert r.status_code == 200 and r.json()["reply"] == "Hello! How can I help?"


def test_groq_busy_falls_back_to_gemini(client, fake, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "g-key")
    fake.queue = [(429, {"error": {"message": "rate limit"}})] * 3 + [gemini_answer("Gemini here")]
    r = ask(client)
    assert r.status_code == 200 and r.json()["reply"] == "Gemini here" and r.json()["mode"] == "ai"
    assert [c[0] for c in fake.calls[:3]] == [groq.API_URL] * 3 and gemini.API_BASE in fake.calls[3][0]


def test_everything_busy_uses_the_offline_helper(client, fake, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "g-key")
    fake.queue = [(503, {"error": {}})] * 6
    r = ask(client, "Any free weekends?")
    assert r.status_code == 200 and r.json()["mode"] == "basic" and fake.queue == []


def test_groq_polish_note(client, fake):
    fake.queue = [text("We are three adults: Ravi, Neha and Om.")]
    r = client.post(NOTE, json={"note": "3 adults ravi neha om"})
    assert r.status_code == 200 and r.json()["text"] == "We are three adults: Ravi, Neha and Om."
    body = fake.calls[0][1]
    assert "tools" not in body and "rewritten note only" in body["messages"][0]["content"]
    assert "<guest_note>" in body["messages"][1]["content"]


def test_groq_polish_falls_back_and_bad_key_is_reported(client, fake, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "g-key")
    fake.queue = [(401, {"error": {}}), {"candidates": [{"content": {"parts": [
        {"functionCall": {"name": "give_text", "args": {"text": "Four of us are coming."}}}]}, "finishReason": "STOP"}]}]
    r = client.post(NOTE, json={"note": "4 of us"})
    assert r.status_code == 200 and r.json()["text"] == "Four of us are coming."
    monkeypatch.setattr(settings, "gemini_api_key", "")
    fake.queue = [(401, {"error": {}})]
    r = client.post(NOTE, json={"note": "4 of us"})
    assert r.status_code == 503 and r.json()["code"] == "AI_NOT_CONFIGURED"


def test_groq_malformed_tool_call_falls_back(client, fake):
    fake.queue = [(400, {"error": {"code": "tool_use_failed"}})]
    r = ask(client, "Any free weekends?")
    assert r.status_code == 200 and r.json()["mode"] == "basic"
