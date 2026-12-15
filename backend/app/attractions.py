"""Curated nearby places. One JSON file feeds the Nearby page and the AI assistant."""

import json
import math
from functools import lru_cache
from pathlib import Path

DATA_FILE = Path(__file__).parent / "data" / "attractions.json"

CITY_CENTRE = (23.0225, 72.5714)  # Ahmedabad, used until the farmhouse pin is configured


@lru_cache
def load_attractions() -> list[dict]:
    return json.loads(DATA_FILE.read_text(encoding="utf-8"))


def distance_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Straight-line (haversine) distance; road distance is usually 20-40% longer."""
    lat1, lng1, lat2, lng2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))
