"""The arrival guide sent with confirmations. The owner edits app/data/arrival_guide.json."""

import json
from pathlib import Path

GUIDE_FILE = Path(__file__).parent / "data" / "arrival_guide.json"

TEXT_FIELDS = [
    ("map_link", "Location"),
    ("address", "Address"),
    ("check_in_time", "Check-in"),
    ("check_out_time", "Check-out"),
    ("getting_there", "Getting there"),
    ("at_the_gate", "At the gate"),
    ("wifi", "Wi-Fi"),
    ("notes", "Good to know"),
]


def load_guide() -> dict:
    """Only the filled-in parts: {"items": [(label, value, is_link)], "house_rules": [...], "contacts": [...]}."""
    try:
        raw = json.loads(GUIDE_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"items": [], "house_rules": [], "contacts": []}
    items = [
        (label, str(raw[key]).strip(), key == "map_link")
        for key, label in TEXT_FIELDS
        if str(raw.get(key) or "").strip()
    ]
    rules = [r.strip() for r in raw.get("house_rules") or [] if str(r).strip()]
    contacts = [
        {"label": str(c.get("label", "")).strip(), "phone": str(c.get("phone", "")).strip()}
        for c in (raw.get("contacts") or []) + (raw.get("emergency") or [])
        if isinstance(c, dict) and str(c.get("phone", "")).strip()
    ]
    return {"items": items, "house_rules": rules, "contacts": contacts}
