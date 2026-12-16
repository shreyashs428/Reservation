"""HTTP calls to the REST-based AI providers (Groq, Gemini), with retries when they are busy.

A provider that answers 429 (rate limit) or 5xx (busy or briefly down), or can't be reached, gets
AI_RETRIES more tries with a short, growing wait. Each provider then maps the final response to an
AppError, and assistant.py moves on to the next configured provider.
"""

from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from .config import settings

log = logging.getLogger(__name__)

TIMEOUT = 30.0
RETRY_STATUSES = {429, 500, 502, 503, 504}
MAX_WAIT = 4.0

sleep = time.sleep  # tests replace this so retries don't slow them down


def _wait(attempt: int, response: httpx.Response | None) -> float:
    if response is not None:
        try:
            return min(float(response.headers.get("retry-after", "")), MAX_WAIT)
        except ValueError:
            pass
    return min(0.8 * 2**attempt, MAX_WAIT)


def post(name: str, purpose: str, url: str, body: dict[str, Any], headers: dict[str, str]) -> httpx.Response:
    """POST with retries. Returns the last response, or raises the last httpx error."""
    tries = max(0, settings.ai_retries) + 1
    for attempt in range(tries):
        last = attempt == tries - 1
        try:
            r = httpx.post(url, json=body, headers=headers, timeout=TIMEOUT)
        except httpx.HTTPError as e:
            if last:
                raise
            log.warning("%s %s: could not reach the API (%s), trying again", name, purpose, e)
            sleep(_wait(attempt, None))
            continue
        if r.status_code not in RETRY_STATUSES or last:
            return r
        log.warning("%s %s: HTTP %s, trying again", name, purpose, r.status_code)
        sleep(_wait(attempt, r))
    raise AssertionError("unreachable")
