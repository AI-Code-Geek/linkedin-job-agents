"""Read/write reports/consolidated-report.json with file locking.

Both Claude Code (via the job-search / application-submission skills) and this backend can write
this file, so every write here re-reads the current contents under a lock immediately before
writing, instead of trusting an in-memory copy that might be stale.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from filelock import FileLock

from models import Job, JobsReport

REPORT_PATH = Path(__file__).resolve().parents[2] / "reports" / "consolidated-report.json"
LOCK_PATH = REPORT_PATH.with_suffix(".json.lock")

# Only these UI-initiated transitions are allowed; applied/blocked are skill-owned.
ALLOWED_TRANSITIONS = {
    ("new", "selected"),
    ("new", "rejected"),
    ("selected", "new"),
    ("selected", "rejected"),
    ("rejected", "new"),
}


def _read_raw() -> dict:
    with open(REPORT_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def read_report() -> JobsReport:
    raw = _read_raw()
    return JobsReport(**raw)


def list_jobs(
    status: Optional[list[str]] = None,
    match_tier: Optional[list[str]] = None,
    workplace_type: Optional[list[str]] = None,
    company: Optional[str] = None,
    q: Optional[str] = None,
) -> list[Job]:
    jobs = read_report().jobs

    if status:
        jobs = [j for j in jobs if j.status in status]
    if match_tier:
        jobs = [j for j in jobs if j.match_tier in match_tier]
    if workplace_type:
        jobs = [j for j in jobs if j.workplace_type in workplace_type]
    if company:
        needle = company.lower()
        jobs = [j for j in jobs if needle in j.company.lower()]
    if q:
        needle = q.lower()
        jobs = [
            j for j in jobs
            if needle in j.title.lower() or needle in j.company.lower()
        ]
    return jobs


class InvalidTransition(Exception):
    pass


class JobNotFound(Exception):
    pass


def update_job_status(job_id: str, new_status: str) -> Job:
    lock = FileLock(str(LOCK_PATH), timeout=10)
    with lock:
        raw = _read_raw()
        target = None
        for job in raw["jobs"]:
            if job["id"] == job_id:
                target = job
                break
        if target is None:
            raise JobNotFound(job_id)

        current = target.get("status", "new")
        if (current, new_status) not in ALLOWED_TRANSITIONS and current != new_status:
            raise InvalidTransition(f"{current} -> {new_status}")

        target["status"] = new_status
        raw["last_updated"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        with open(REPORT_PATH, "w", encoding="utf-8") as f:
            json.dump(raw, f, indent=2, ensure_ascii=False)
            f.write("\n")

        return Job(**target)


def selected_jobs() -> list[Job]:
    return [j for j in read_report().jobs if j.status == "selected"]
