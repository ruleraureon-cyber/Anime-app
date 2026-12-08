"""Loads the shared /content files (same source the app bundles) for the navigation whitelist and FAQ context."""
import json
from functools import lru_cache
from pathlib import Path

CONTENT = Path(__file__).resolve().parents[2] / "content"


@lru_cache
def routes() -> dict[str, str]:
    return {r["route"]: r["label"] for r in json.loads((CONTENT / "routes.json").read_text())}


CHANGE_KINDS = ("gentle_restart", "reschedule_today_workout", "set_days_per_week")
SPECIALISTS = ("guide", "fitness", "appearance", "fashion", "nutrition", "lifestyle", "mindset", "progress", "character")
