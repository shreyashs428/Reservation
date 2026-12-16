"""Google Gemini as a second AI provider for the guest chat and the owner's polish helper.

It is used when GEMINI_API_KEY is set and no Claude or Groq key is (or when AI_PROVIDER=gemini), and as a
fallback when an earlier provider is busy.
It calls the Gemini REST API directly with httpx, gives the model the same read-only tools as the
Claude agent (concierge_tools.py), and asks for the final answer through one extra function,
``give_answer``, so the reply always arrives as structured fields.
"""

from __future__ import annotations

import logging
from typing import Any

import httpx
from sqlalchemy.orm import Session

from . import ai_http
from .concierge_tools import TOOLS, run_tool
from .config import settings
from .errors import AppError

log = logging.getLogger(__name__)

API_BASE = "https://generativelanguage.googleapis.com/v1beta"
TIMEOUT = 30.0
MAX_OUTPUT_TOKENS = 4096
ANSWER_TOOL = "give_answer"
POLISH_TOOL = "give_text"

_STR_OR_NULL = {"anyOf": [{"type": "string"}, {"type": "null"}]}


def _declaration(tool: dict[str, Any]) -> dict[str, Any]:
    return {"name": tool["name"], "description": tool["description"], "parametersJsonSchema": tool["input_schema"]}


ANSWER_DECLARATION = {
    "name": ANSWER_TOOL,
    "description": (
        "Send your final answer to the guest. Call it exactly once, after any lookups. reply is the message "
        "to the guest. suggested_check_in and suggested_check_out (YYYY-MM-DD) are set only when the reply "
        "recommends one specific stay you checked with check_stay; otherwise null. form_comments is an "
        "optional short draft for the request form's comments box, or null."
    ),
    "parametersJsonSchema": {
        "type": "object",
        "properties": {
            "reply": {"type": "string"},
            "suggested_check_in": _STR_OR_NULL,
            "suggested_check_out": _STR_OR_NULL,
            "form_comments": _STR_OR_NULL,
        },
        "required": ["reply", "suggested_check_in", "suggested_check_out", "form_comments"],
    },
}

POLISH_DECLARATION = {
    "name": POLISH_TOOL,
    "description": "Return the rewritten note.",
    "parametersJsonSchema": {"type": "object", "properties": {"text": {"type": "string"}}, "required": ["text"]},
}


class Declined(Exception):
    """The model or Google's safety filters declined to answer."""


def _post(purpose: str, body: dict[str, Any]) -> dict[str, Any]:
    from .assistant import MSG_BUSY, MSG_NOT_CONFIGURED, MSG_UNAVAILABLE

    key = settings.gemini_api_key.strip()
    if not key:
        log.error("The AI assistant is set to Gemini, but GEMINI_API_KEY is empty.")
        raise AppError(503, "AI_NOT_CONFIGURED", MSG_NOT_CONFIGURED)
    url = f"{API_BASE}/models/{settings.gemini_model}:generateContent"
    try:
        r = ai_http.post("Gemini", purpose, url, body, {"x-goog-api-key": key})
    except httpx.HTTPError as e:
        log.error("%s: could not reach the Gemini API: %s", purpose, e)
        raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE) from e
    if r.status_code in (401, 403):
        log.error("%s: Gemini rejected the API key (HTTP %s): %s", purpose, r.status_code, r.text[:300])
        raise AppError(503, "AI_NOT_CONFIGURED", MSG_NOT_CONFIGURED)
    if r.status_code in (429, 503, 504):
        log.warning("%s: Gemini is busy or over its quota (HTTP %s)", purpose, r.status_code)
        raise AppError(503, "AI_BUSY", MSG_BUSY)
    if r.status_code >= 400:
        log.error("%s: Gemini API error HTTP %s: %s", purpose, r.status_code, r.text[:500])
        raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE)
    try:
        return r.json()
    except ValueError as e:
        raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE) from e


def _candidate(purpose: str, data: dict[str, Any]) -> dict[str, Any]:
    from .assistant import MSG_CUT_SHORT, MSG_UNAVAILABLE

    if (data.get("promptFeedback") or {}).get("blockReason"):
        log.info("%s: Gemini blocked the prompt (%s)", purpose, data["promptFeedback"]["blockReason"])
        raise Declined()
    candidates = data.get("candidates") or []
    if not candidates:
        log.error("%s: Gemini returned no candidates", purpose)
        raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE)
    cand = candidates[0]
    reason = cand.get("finishReason")
    if reason in {"SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"}:
        log.info("%s: Gemini declined (finishReason=%s)", purpose, reason)
        raise Declined()
    if reason == "MAX_TOKENS":
        log.warning("%s: Gemini hit the output limit", purpose)
        raise AppError(502, "AI_UNAVAILABLE", MSG_CUT_SHORT)
    return cand


def _calls(content: dict[str, Any]) -> list[dict[str, Any]]:
    return [p["functionCall"] for p in content.get("parts") or [] if isinstance(p, dict) and p.get("functionCall")]


def _text(content: dict[str, Any]) -> str:
    return "".join(p.get("text", "") for p in content.get("parts") or [] if isinstance(p, dict) and not p.get("thought"))


def _contents(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {"role": "model" if m["role"] == "assistant" else "user", "parts": [{"text": str(m["content"])}]}
        for m in messages
    ]


def chat(db: Session, system: str, messages: list[dict[str, Any]], max_rounds: int) -> tuple[dict[str, Any] | None, list[str]]:
    """Run the tool loop. Returns (answer fields or None when declined, steps shown to the guest)."""
    from .assistant import MSG_UNAVAILABLE

    instructions = (
        f"{system}\n\n<answer_format>Look things up with the tools first when the answer depends on the calendar "
        f"or places. Then call {ANSWER_TOOL} once with your final answer; never answer in plain text.</answer_format>"
    )
    body: dict[str, Any] = {
        "systemInstruction": {"parts": [{"text": instructions}]},
        "contents": _contents(messages),
        "tools": [{"functionDeclarations": [_declaration(t) for t in TOOLS] + [ANSWER_DECLARATION]}],
        "toolConfig": {"functionCallingConfig": {"mode": "ANY"}},
        "generationConfig": {"maxOutputTokens": MAX_OUTPUT_TOKENS},
    }
    steps: list[str] = []
    for _ in range(max_rounds):
        try:
            cand = _candidate("chat", _post("chat", body))
        except Declined:
            return None, steps
        content = cand.get("content") or {}
        calls = _calls(content)
        answer = next((c for c in calls if c.get("name") == ANSWER_TOOL), None)
        if answer is not None:
            return dict(answer.get("args") or {}), steps
        if not calls:
            text = _text(content).strip()
            if text:  # a plain-text answer despite the instructions: still usable
                return {"reply": text}, steps
            raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE)
        # Keep the model turn exactly as returned (thought signatures included), then answer every call.
        body["contents"].append({"role": "model", "parts": content.get("parts") or []})
        replies = []
        for call in calls:
            run = run_tool(db, call.get("name", ""), dict(call.get("args") or {}))
            steps.append(run.step)
            response: dict[str, Any] = {"name": call.get("name", ""), "response": {"result": run.output}}
            if call.get("id"):
                response["id"] = call["id"]
            replies.append({"functionResponse": response})
        body["contents"].append({"role": "user", "parts": replies})
    log.warning("chat: Gemini still calling tools after %s rounds", max_rounds)
    raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE)


def polish(system: str, content: str) -> str | None:
    """The rewritten note, or None when declined."""
    body = {
        "systemInstruction": {"parts": [{"text": system.replace('"text" field', f"{POLISH_TOOL} function's text")}]},
        "contents": [{"role": "user", "parts": [{"text": content}]}],
        "tools": [{"functionDeclarations": [POLISH_DECLARATION]}],
        "toolConfig": {"functionCallingConfig": {"mode": "ANY"}},
        "generationConfig": {"maxOutputTokens": 1024},
    }
    try:
        cand = _candidate("polish", _post("polish", body))
    except Declined:
        return None
    content_ = cand.get("content") or {}
    call = next((c for c in _calls(content_) if c.get("name") == POLISH_TOOL), None)
    if call is not None:
        return str((call.get("args") or {}).get("text") or "")
    return _text(content_)

