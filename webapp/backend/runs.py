"""Subprocess launcher for `claude -p "/find-jobs"` / `claude -p "/apply-jobs <ids>"`, with an
in-memory status/log registry the frontend polls. Single-user local app — an in-memory dict is
fine; nothing here needs to survive a backend restart (see DEVPLAN.md Phase 3 notes).
"""
from __future__ import annotations

import os
import subprocess
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal, Optional

REPO_ROOT = Path(__file__).resolve().parents[2]
LOG_TAIL_MAX = 200

# Extra flags for the non-interactive `claude` invocation, e.g. an allowlist config. Left empty by
# default rather than defaulting to --dangerously-skip-permissions — see DEVPLAN.md "Command
# execution details": set up a .claude/settings.json allowlist first, then put any extra flags
# this needs here via CLAUDE_RUN_EXTRA_ARGS (space-separated) if the allowlist alone isn't enough.
EXTRA_ARGS = os.environ.get("CLAUDE_RUN_EXTRA_ARGS", "").split()


class Run:
    def __init__(self, run_id: str, kind: Literal["search", "apply"], command: list[str]):
        self.run_id = run_id
        self.kind = kind
        self.command = command
        self.status: Literal["queued", "running", "succeeded", "failed"] = "queued"
        self.started_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        self.ended_at: Optional[str] = None
        self.exit_code: Optional[int] = None
        self.log_tail: list[str] = []
        self._lock = threading.Lock()

    def append_log(self, line: str) -> None:
        with self._lock:
            self.log_tail.append(line)
            if len(self.log_tail) > LOG_TAIL_MAX:
                self.log_tail = self.log_tail[-LOG_TAIL_MAX:]

    def to_dict(self) -> dict:
        with self._lock:
            return {
                "run_id": self.run_id,
                "kind": self.kind,
                "status": self.status,
                "started_at": self.started_at,
                "ended_at": self.ended_at,
                "exit_code": self.exit_code,
                "log_tail": list(self.log_tail),
            }


_RUNS: dict[str, Run] = {}


def _launch(run: Run) -> None:
    run.status = "running"
    try:
        proc = subprocess.Popen(
            run.command,
            cwd=str(REPO_ROOT),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
        assert proc.stdout is not None
        for line in proc.stdout:
            run.append_log(line.rstrip("\n"))
        exit_code = proc.wait()
        run.exit_code = exit_code
        run.status = "succeeded" if exit_code == 0 else "failed"
    except FileNotFoundError as e:
        run.append_log(f"Failed to launch: {e}")
        run.status = "failed"
    finally:
        run.ended_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def start_run(kind: Literal["search", "apply"], prompt: str) -> str:
    run_id = uuid.uuid4().hex[:12]
    command = ["claude", "-p", prompt, *EXTRA_ARGS]
    run = Run(run_id, kind, command)
    _RUNS[run_id] = run
    thread = threading.Thread(target=_launch, args=(run,), daemon=True)
    thread.start()
    return run_id


def get_run(run_id: str) -> Optional[Run]:
    return _RUNS.get(run_id)
