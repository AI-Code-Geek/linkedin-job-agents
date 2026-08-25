"""Read/write data/input/search-preferences.json."""
from __future__ import annotations

import json
from pathlib import Path

from filelock import FileLock

from models import SearchPreferences

PREFS_PATH = Path(__file__).resolve().parents[2] / "data" / "input" / "search-preferences.json"
LOCK_PATH = PREFS_PATH.with_suffix(".json.lock")


def read_preferences() -> SearchPreferences:
    with open(PREFS_PATH, "r", encoding="utf-8") as f:
        raw = json.load(f)
    return SearchPreferences(**raw)


def write_preferences(prefs: SearchPreferences) -> SearchPreferences:
    lock = FileLock(str(LOCK_PATH), timeout=10)
    with lock:
        # Preserve _comment and any other fields the skill relies on but this form doesn't edit.
        try:
            with open(PREFS_PATH, "r", encoding="utf-8") as f:
                existing = json.load(f)
        except FileNotFoundError:
            existing = {}

        merged = {**existing, **prefs.model_dump(exclude_none=False)}

        with open(PREFS_PATH, "w", encoding="utf-8") as f:
            json.dump(merged, f, indent=2, ensure_ascii=False)
            f.write("\n")

        return SearchPreferences(**merged)
