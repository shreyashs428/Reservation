"""Tools the guest concierge can call, shared by the AI agent and the offline helper.

Every tool reads the calendar or the curated places list. None of them can book,
hold or change anything, and none returns another guest's details: only dates
and whether they are free.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

from sqlalchemy.orm import Session

from .attractions import CITY_CENTRE, distance_km, load_attractions
from .config import settings
from .rules import RuleError, today, validate_stay
from .services import taken_nights

MAX_RESULTS = 6


def _day(d: date) -> str:
    return f"{d:%a} {d.day} {d:%b}"  # Sat 19 Dec


def _stay_label(ci: date, co: date) -> str:
    n = (co - ci).days
    return f"{_day(ci)} to {_day(co)} ({n} night{'' if n == 1 else 's'})"


def window() -> tuple[date, date]:
    """First and last allowed check-in dates."""
    t = today()
    return t, t + timedelta(days=settings.advance_days)


# ---------------------------------------------------------------------------
# Executors
# ---------------------------------------------------------------------------


def check_stay(db: Session, check_in: str, check_out: str) -> dict[str, Any]:
    """Whether one stay fits the rules and every night is free."""
    try:
        ci, co = date.fromisoformat(str(check_in)), date.fromisoformat(str(check_out))
    except ValueError:
        return {"ok": False, "error": "Dates must be YYYY-MM-DD."}
    try:
        nights = validate_stay(
            ci, co, today_=today(), max_nights=settings.max_nights, advance_days=settings.advance_days
        )
    except RuleError as e:
        return {"ok": False, "check_in": ci.isoformat(), "check_out": co.isoformat(), "rule_problem": str(e)}
    taken = [n.night.isoformat() for n in taken_nights(db, ci, co)]
    return {
        "ok": not taken,
        "check_in": ci.isoformat(),
        "check_out": co.isoformat(),
        "nights": nights,
        "label": _stay_label(ci, co),
        "taken_nights": taken,
    }


def find_free_stays(
    db: Session,
    from_date: str | None = None,
    to_date: str | None = None,
    nights: int = 2,
    weekends_only: bool = False,
    limit: int = 4,
) -> dict[str, Any]:
    """Free stays of `nights` nights with check-in between from_date and to_date (inclusive)."""
    first, last = window()
    try:
        start = max(first, date.fromisoformat(from_date)) if from_date else first
        end = min(last, date.fromisoformat(to_date)) if to_date else last
    except ValueError:
        return {"error": "Dates must be YYYY-MM-DD."}
    nights = max(1, min(int(nights or 1), settings.max_nights))
    limit = max(1, min(int(limit or 4), MAX_RESULTS))
    taken = {n.night for n in taken_nights(db, start, end + timedelta(days=nights))}
    stays: list[dict[str, Any]] = []
    d = start
    while d <= end and len(stays) < limit:
        # Weekend stays start on Friday or Saturday so they cover Saturday night.
        if not weekends_only or d.weekday() in (4, 5):
            span = [d + timedelta(days=i) for i in range(nights)]
            if not any(n in taken for n in span):
                co = d + timedelta(days=nights)
                stays.append({"check_in": d.isoformat(), "check_out": co.isoformat(), "label": _stay_label(d, co)})
                if weekends_only:
                    d += timedelta(days=(4 - d.weekday()) % 7 or 7)  # jump to next Friday
                    continue
        d += timedelta(days=1)
    return {
        "searched": f"check-in {_day(start)} to {_day(end)}, {nights} night{'' if nights == 1 else 's'}"
        + (", weekends only" if weekends_only else ""),
        "stays": stays,
    }


INTERESTS = {
    "kids": ("kids",), "children": ("kids",), "family": ("kids", "family"),
    "elders": ("elders",), "grandparents": ("elders",), "parents": ("elders",),
    "temple": ("spiritual",), "spiritual": ("spiritual",), "religious": ("spiritual",),
    "heritage": ("heritage",), "history": ("heritage",), "museum": ("heritage",),
    "nature": ("nature",), "lake": ("nature",), "park": ("nature",), "garden": ("nature",),
    "food": ("food",), "eat": ("food",), "restaurant": ("food",), "shopping": ("food",),
    "day trip": ("daytrip",), "daytrip": ("daytrip",), "drive": ("daytrip",),
}


def nearby_places(interest: str = "", limit: int = 4) -> dict[str, Any]:
    """Curated places that match an interest (kids, elders, temples, food, nature, heritage, day trips)."""
    origin = (
        (settings.property_lat, settings.property_lng)
        if settings.property_lat is not None and settings.property_lng is not None
        else CITY_CENTRE
    )
    words = (interest or "").lower()
    wanted: set[str] = set()
    for key, tags in INTERESTS.items():
        if key in words:
            wanted.update(tags)
    places = load_attractions()
    if wanted:
        places = [p for p in places if wanted & ({p["category"]} | set(p.get("good_for", [])))]
    rows = sorted(places, key=lambda p: distance_km(origin, (p["lat"], p["lng"])))
    limit = max(1, min(int(limit or 4), MAX_RESULTS))
    return {
        "distances_from": "the farmhouse" if origin != CITY_CENTRE else "Ahmedabad city centre",
        "places": [
            {
                "name": p["name"],
                "category": p["category"],
                "km": round(distance_km(origin, (p["lat"], p["lng"])), 1),
                "time_needed": p["time_needed"],
                "summary": p["summary"],
            }
            for p in rows[:limit]
        ],
    }


# ---------------------------------------------------------------------------
# Tool definitions for the Messages API (strict schemas: every property required)
# ---------------------------------------------------------------------------

DATE = {"type": "string", "format": "date"}

TOOLS: list[dict[str, Any]] = [
    {
        "name": "check_stay",
        "description": (
            "Check one stay against the booking rules and the live calendar. Use it before you recommend "
            "specific dates. check_out is the morning after the last night. Returns ok, any rule problem "
            "and which nights are already taken."
        ),
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {"check_in": DATE, "check_out": DATE},
            "required": ["check_in", "check_out"],
            "additionalProperties": False,
        },
    },
    {
        "name": "find_free_stays",
        "description": (
            "Search the live calendar for free stays. Give the earliest and latest check-in dates to search "
            "(YYYY-MM-DD, or null for the whole open window), the number of nights (1 or 2), whether to "
            "return only weekend stays (starting Friday or Saturday), and how many stays to return (1 to 6)."
        ),
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {
                "from_date": {"anyOf": [DATE, {"type": "null"}]},
                "to_date": {"anyOf": [DATE, {"type": "null"}]},
                "nights": {"type": "integer"},
                "weekends_only": {"type": "boolean"},
                "limit": {"type": "integer"},
            },
            "required": ["from_date", "to_date", "nights", "weekends_only", "limit"],
            "additionalProperties": False,
        },
    },
    {
        "name": "nearby_places",
        "description": (
            "Look up curated places near the farmhouse for an interest, such as kids, elders, temples, "
            "heritage, nature, food or day trips. An empty interest returns the closest places."
        ),
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {"interest": {"type": "string"}, "limit": {"type": "integer"}},
            "required": ["interest", "limit"],
            "additionalProperties": False,
        },
    },
]


@dataclass
class ToolRun:
    output: dict[str, Any]
    is_error: bool
    step: str  # a short line the guest sees, e.g. "Checked Sat 19 Dec to Mon 21 Dec"


def run_tool(db: Session, name: str, args: dict[str, Any]) -> ToolRun:
    """Run one tool call. Bad input becomes an error result the model can correct."""
    try:
        if name == "check_stay":
            out = check_stay(db, args.get("check_in", ""), args.get("check_out", ""))
            label = out.get("label") or f"{args.get('check_in')} to {args.get('check_out')}"
            return ToolRun(out, "error" in out, f"Checked {label}")
        if name == "find_free_stays":
            out = find_free_stays(
                db,
                args.get("from_date"),
                args.get("to_date"),
                args.get("nights", 2),
                bool(args.get("weekends_only")),
                args.get("limit", 4),
            )
            what = "free weekends" if args.get("weekends_only") else "free dates"
            return ToolRun(out, "error" in out, f"Searched the calendar for {what}")
        if name == "nearby_places":
            out = nearby_places(args.get("interest", ""), args.get("limit", 4))
            interest = (args.get("interest") or "").strip()
            return ToolRun(out, False, f"Looked up places{' for ' + interest if interest else ' nearby'}")
    except (TypeError, ValueError) as e:
        return ToolRun({"error": f"Bad input: {e}"}, True, f"Tried {name}")
    finally:
        db.rollback()  # read-only: don't hold a connection while the model works
    return ToolRun({"error": f"Unknown tool {name}"}, True, f"Tried {name}")
