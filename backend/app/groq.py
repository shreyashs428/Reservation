"""Groq as an AI provider for the guest chat and the polish helpers.

Groq runs open models (Llama by default) on a free tier through an OpenAI-compatible API. This module
calls it directly with httpx, gives the model the same read-only tools as the Claude agent
(concierge_tools.py), and asks for the final answer through one extra function, ``give_answer``.
A plain-text answer is accepted too, because open models sometimes answer without calling it.
"""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx
from sqlalchemy.orm import Session

from . import ai_http
from .concierge_tools import TOOLS, run_tool
from .config import settings
from .errors import AppError

log = logging.getLogger(__name__)

API_URL = "https://api.groq.com/openai/v1/chat/completions"
MAX_OUTPUT_TOKENS = 2048
ANSWER_TOOL = "give_answer"

_STR_OR_NULL = {"anyOf": [{"type": "string"}, {"type": "null"}]}


def _function(name: str, description: str, parameters: dict[str, Any]) -> dict[str, Any]:
    return {"type": "function", "function": {"name": name, "description": description, "parameters": parameters}}


ANSWER_FUNCTION = _function(
    ANSWER_TOOL,
    "Send your final answer to the guest. Call it exactly once, after any lookups. reply is the message to the "
    "guest. suggested_check_in and suggested_check_out (YYYY-MM-DD) are set only when the reply recommends one "
    "specific stay you checked with check_stay; otherwise null. form_comments is an optional short draft for the "
    "request form's comments box, or null.",
    {
        "type": "object",
        "properties": {
            "reply": {"type": "string"},
            "suggested_check_in": _STR_OR_NULL,
            "suggested_check_out": _STR_OR_NULL,
            "form_comments": _STR_OR_NULL,
        },
        "required": ["reply"],
    },
)


def _post(purpose: str, body: dict[str, Any]) -> dict[str, Any]:
    from .assistant import MSG_BUSY, MSG_NOT_CONFIGURED, MSG_UNAVAILABLE

    key = settings.groq_api_key.strip()
    if not key:
        log.error("The AI assistant is set to Groq, but GROQ_API_KEY is empty.")
        raise AppError(503, "AI_NOT_CONFIGURED", MSG_NOT_CONFIGURED)
    body = {"model": settings.groq_model, "max_completion_tokens": MAX_OUTPUT_TOKENS, **body}
    try:
        r = ai_http.post("Groq", purpose, API_URL, body, {"Authorization": f"Bearer {key}"})
    except httpx.HTTPError as e:
        log.error("%s: could not reach the Groq API: %s", purpose, e)
        raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE) from e
    if r.status_code in (401, 403):
        log.error("%s: Groq rejected the API key (HTTP %s): %s", purpose, r.status_code, r.text[:300])
        raise AppError(503, "AI_NOT_CONFIGURED", MSG_NOT_CONFIGURED)
    if r.status_code in (429, 503, 504):
        log.warning("%s: Groq is busy or over its limit (HTTP %s)", purpose, r.status_code)
        raise AppError(503, "AI_BUSY", MSG_BUSY)
    if r.status_code >= 400:  # includes 400 tool_use_failed, when the model wrote a malformed tool call
        log.error("%s: Groq API error HTTP %s: %s", purpose, r.status_code, r.text[:500])
        raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE)
    try:
        return r.json()
    except ValueError as e:
        raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE) from e


def _choice(purpose: str, data: dict[str, Any]) -> dict[str, Any]:
    from .assistant import MSG_CUT_SHORT, MSG_UNAVAILABLE

    choices = data.get("choices") or []
    if not choices or not isinstance(choices[0].get("message"), dict):
        log.error("%s: Groq returned no choices", purpose)
        raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE)
    if choices[0].get("finish_reason") == "length":
        log.warning("%s: Groq hit the output limit", purpose)
        raise AppError(502, "AI_UNAVAILABLE", MSG_CUT_SHORT)
    return choices[0]["message"]


def _args(call: dict[str, Any]) -> dict[str, Any]:
    raw = (call.get("function") or {}).get("arguments") or "{}"
    try:
        value = json.loads(raw) if isinstance(raw, str) else raw
    except json.JSONDecodeError:
        return {}
    return value if isinstance(value, dict) else {}


def chat(db: Session, system: str, messages: list[dict[str, Any]], max_rounds: int) -> tuple[dict[str, Any] | None, list[str]]:
    """Run the tool loop. Returns (answer fields, steps shown to the guest)."""
    from .assistant import MSG_UNAVAILABLE

    instructions = (
        f"{system}\n\n<answer_format>Look things up with the tools first when the answer depends on the calendar "
        f"or places. Then call {ANSWER_TOOL} once with your final answer.</answer_format>"
    )
    convo: list[dict[str, Any]] = [{"role": "system", "content": instructions}]
    convo += [{"role": m["role"], "content": str(m["content"])} for m in messages]
    tools = [_function(t["name"], t["description"], t["input_schema"]) for t in TOOLS] + [ANSWER_FUNCTION]
    steps: list[str] = []
    for _ in range(max_rounds):
        message = _choice("chat", _post("chat", {"messages": convo, "tools": tools, "tool_choice": "auto"}))
        calls = [c for c in message.get("tool_calls") or [] if isinstance(c, dict)]
        answer = next((c for c in calls if (c.get("function") or {}).get("name") == ANSWER_TOOL), None)
        if answer is not None:
            return _args(answer), steps
        if not calls:
            text = (message.get("content") or "").strip()
            if text:
                return {"reply": text}, steps
            raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE)
        convo.append({"role": "assistant", "content": message.get("content") or "", "tool_calls": calls})
        for call in calls:
            name = (call.get("function") or {}).get("name", "")
            run = run_tool(db, name, _args(call))
            steps.append(run.step)
            convo.append({"role": "tool", "tool_call_id": call.get("id", ""), "name": name, "content": json.dumps(run.output)})
    log.warning("chat: Groq still calling tools after %s rounds", max_rounds)
    raise AppError(502, "AI_UNAVAILABLE", MSG_UNAVAILABLE)


def polish(system: str, content: str) -> str:
    """The rewritten note as plain text."""
    instructions = system.replace(
        'Put the rewritten text in the "text" field.', "Reply with the rewritten text only, nothing else."
    ).replace('Put the rewritten note in the "text" field.', "Reply with the rewritten note only, nothing else.")
    message = _choice("polish", _post("polish", {"messages": [
        {"role": "system", "content": instructions},
        {"role": "user", "content": content},
    ]}))
    return str(message.get("content") or "")
