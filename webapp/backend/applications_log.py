"""Parse data/applications-log.md's markdown table. Read-only — the application-submission agent
owns writing this file.
"""
from __future__ import annotations

from pathlib import Path

from models import ApplicationLogRow

LOG_PATH = Path(__file__).resolve().parents[2] / "data" / "applications-log.md"

COLUMNS = ["date", "job_title", "company", "portal", "job_link", "status", "notes"]


def read_log() -> list[ApplicationLogRow]:
    if not LOG_PATH.exists():
        return []

    lines = LOG_PATH.read_text(encoding="utf-8").splitlines()
    rows: list[ApplicationLogRow] = []

    for line in lines:
        stripped = line.strip()
        if not stripped.startswith("|") or not stripped.endswith("|"):
            continue
        cells = [c.strip() for c in stripped.strip("|").split("|")]
        if not cells or cells[0].lower() == "date":
            continue  # header row
        if set("".join(cells)) <= {"-"}:
            continue  # separator row
        if len(cells) < len(COLUMNS):
            cells += [""] * (len(COLUMNS) - len(cells))
        row = dict(zip(COLUMNS, cells))
        rows.append(ApplicationLogRow(**row))

    rows.reverse()  # newest first (log is append-only, oldest-first on disk)
    return rows
