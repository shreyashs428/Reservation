"""The offline concierge: answers common questions without an AI model.

Used when no Anthropic credentials are set, so the Ask button still works on a
fresh deploy. It understands a few kinds of question (free dates and weekends,
a specific stay, how booking works, places nearby) and uses the same read-only
tools as the AI agent, so its answers about dates come from the live calendar.
"""

from __future__ import annotations

import re
from datetime import date, timedelta

from sqlalchemy.orm import Session

from .assistant import ChatAnswer, check_suggestion
from .concierge_tools import check_stay, find_free_stays, nearby_places, window
from .config import settings
from .rules import today

MONTHS = {
    m: i
    for i, names in enumerate(
        [
            ("jan", "january"), ("feb", "february"), ("mar", "march"), ("apr", "april"), ("may",),
            ("jun", "june"), ("jul", "july"), ("aug", "august"), ("sep", "sept", "september"),
            ("oct", "october"), ("nov", "november"), ("dec", "december"),
        ],
        start=1,
    )
    for m in names
}
MONTH_RE = "|".join(sorted(MONTHS, key=len, reverse=True))
WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]


def _year_for(month: int, day: int, t: date) -> date | None:
    for year in (t.year, t.year + 1):
        try:
            d = date(year, month, day)
        except ValueError:
            return None
        if d >= t:
            return d
    return None


def parse_check_in(text: str, t: date) -> date | None:
    """The first stay date in a message: ISO, '19 dec', 'dec 19', 19/12, today, tomorrow, a weekday."""
    if m := re.search(r"\b(20\d\d)-(\d\d)-(\d\d)\b", text):
        try:
            return date(int(m[1]), int(m[2]), int(m[3]))
        except ValueError:
            return None
    if m := re.search(rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s*(?:of\s+)?({MONTH_RE})\b", text):
        return _year_for(MONTHS[m[2]], int(m[1]), t)
    if m := re.search(rf"\b({MONTH_RE})\s+(\d{{1,2}})(?:st|nd|rd|th)?\b", text):
        return _year_for(MONTHS[m[1]], int(m[2]), t)
    if m := re.search(r"\b(\d{1,2})[/.](\d{1,2})\b", text):  # Indian order: day/month
        return _year_for(int(m[2]), int(m[1]), t)
    if "day after tomorrow" in text:
        return t + timedelta(days=2)
    if "tomorrow" in text:
        return t + timedelta(days=1)
    if re.search(r"\b(today|tonight)\b", text):
        return t
    for i, name in enumerate(WEEKDAYS):
        if re.search(rf"\b(this|next|coming)?\s*{name}\b", text):
            ahead = (i - t.weekday()) % 7
            if re.search(rf"\bnext\s+{name}\b", text) and ahead < 7:
                ahead += 7 if ahead == 0 else 0
            return t + timedelta(days=ahead)
    return None


def parse_nights(text: str) -> int | None:
    if m := re.search(r"\b(\d+|one|two|three)\s*nights?\b", text):
        n = {"one": 1, "two": 2, "three": 3}.get(m[1], None) or int(m[1])
        return n
    return None


def _month_only(text: str) -> int | None:
    for m in re.finditer(rf"\b({MONTH_RE})\b", text):
        # "may" is usually the verb ("may I..."), so only count it as a month after "in".
        if m[1] == "may" and not re.search(r"\bin\s+may\b", text):
            continue
        return MONTHS[m[1]]
    return None


def _list(stays: list[dict]) -> str:
    return "\n".join(f"- {s['label']}" for s in stays)


RULES = (
    "Here's how it works: pick 1 to {max} nights on the calendar, arrive any day from today up to "
    "{days} days ahead, then send the short form with your name, email, phone and a note about who's "
    "coming. The owner approves or declines every request personally and you get an email either way. "
    "Nothing is confirmed until that email arrives, and no payment is taken on this website."
)
HELP = (
    "I can check free dates, find the next free weekends, explain how a stay request works and suggest "
    "places nearby. Try \"Is 19 Dec free for 2 nights?\" or \"Free weekends in January?\""
)


def chat(db: Session, messages: list[dict[str, str]]) -> ChatAnswer:
    text = messages[-1]["content"].lower()
    t = today()
    first, last = window()
    steps: list[str] = []

    def answer(reply: str, stay: dict | None = None) -> ChatAnswer:
        suggestion = None
        if stay:
            suggestion, _ = check_suggestion(db, stay["check_in"], stay["check_out"])
        db.rollback()
        return ChatAnswer(reply, suggestion, steps, None, "basic")

    if re.search(r"\b(hi|hello|hey|namaste|kem cho)\b", text) and len(text) < 25:
        return answer(f"Hello! {HELP}")

    nights = parse_nights(text)
    if nights is not None and nights > settings.max_nights:
        return answer(
            f"One request can cover up to {settings.max_nights} nights. For a longer visit, send one request "
            "and mention the rest in the comments, and the owner will get back to you."
        )
    nights = nights or (2 if "weekend" in text else 1)

    check_in = parse_check_in(text, t)
    if check_in:
        if check_in > last:
            return answer(
                f"Requests open {settings.advance_days} days ahead, so the latest arrival day right now is "
                f"{last:%a} {last.day} {last:%b}. Please check back closer to the date."
            )
        result = check_stay(db, check_in.isoformat(), (check_in + timedelta(days=nights)).isoformat())
        steps.append(f"Checked {result.get('label', check_in.isoformat())}")
        if result.get("ok"):
            return answer(
                f"Good news: {result['label']} is free. Tap \"Use these dates\" to fill in the form, then "
                "send your request for the owner to approve.",
                result,
            )
        found = find_free_stays(
            db, (check_in - timedelta(days=3)).isoformat(), (check_in + timedelta(days=14)).isoformat(), nights, False, 3
        )
        steps.append("Searched the calendar for free dates")
        problem = result.get("rule_problem") or "some of those nights are already taken"
        if found["stays"]:
            return answer(
                f"Sorry, {problem.rstrip('.')}. These nearby dates are free:\n{_list(found['stays'])}",
                found["stays"][0],
            )
        return answer(f"Sorry, {problem.rstrip('.')}, and nothing nearby is free. Try another week?")

    if re.search(r"\b(near|nearby|visit|places?|things to do|sightseeing|kids|children|temple|food|eat|lake|museum|garden|outing|trip)\b", text):
        found = nearby_places(text, 4)
        steps.append("Looked up places nearby")
        lines = "\n".join(f"- {p['name']}: {p['km']} km, {p['time_needed']}" for p in found["places"])
        return answer(
            f"A few ideas (distances from {found['distances_from']}):\n{lines}\nThe Nearby page has a map link for each."
        )

    if re.search(r"\b(how|rule|rules|approve|approval|confirm|request|book|booking|cancel|pay|price|cost|policy)\b", text):
        return answer(RULES.format(max=settings.max_nights, days=settings.advance_days))

    if re.search(r"\b(free|available|availability|vacant|open|when|weekend|dates?)\b", text) or _month_only(text):
        month = _month_only(text)
        start, end = first, last
        if month:
            m_start = _year_for(month, 1, t.replace(day=1)) or first
            start = max(first, m_start)
            nxt = (m_start.replace(day=28) + timedelta(days=4)).replace(day=1)
            end = min(last, nxt - timedelta(days=1))
        weekends = "weekend" in text
        found = find_free_stays(db, start.isoformat(), end.isoformat(), nights, weekends, 4)
        steps.append(f"Searched the calendar for {'free weekends' if weekends else 'free dates'}")
        if found["stays"]:
            return answer(f"These are free right now:\n{_list(found['stays'])}", found["stays"][0])
        return answer("I couldn't find anything free for that. Try other dates or a shorter stay?")

    return answer(HELP)
