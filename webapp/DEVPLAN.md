# Job Agent Web App — Development Plan

A local-first Next.js + Python app that replaces manual JSON editing as the Step 2 review UI: browse
and filter jobs found by `/find-jobs`, mark them `selected`/`rejected`, hit **Apply**, and watch
`/apply-jobs` run against the same Chrome browser Claude Code already automates. It reads and writes
the same files the Claude Code skills already use — there is no separate database and no second
source of truth.

## Goals

- Replace hand-editing `reports/consolidated-report.json` with a filterable, sortable UI.
- Let the user edit `data/input/search-preferences.json` (target titles, locations, workplace type,
  date window, excluded companies/keywords, `max_results`) from a form instead of raw JSON.
- Trigger `/find-jobs` and `/apply-jobs` from the browser and show live progress instead of running
  them from a terminal.
- Never take an action Claude Code's skills themselves wouldn't: the app must never submit an
  application itself — it only launches the Claude Code command that fills-and-stops, exactly like
  running it from the CLI.
- Surface *what automation exists*, not just its output: an **Agents & Skills** panel (styled after
  the agent-roster UIs in tools like Google's Agentspace/Gemini "Gems" — a grid of cards, one per
  agent/skill/command, not a settings form) so the user can see the pipeline's building blocks —
  `job-search`, `application-submission`, `workday` agents; `linkedin-job-finder`, `resume-tailor`
  skills; `/find-jobs`, `/apply-jobs` commands — without opening `.claude/` in an editor.

## Non-goals (v1)

- No multi-user accounts/auth — this is a single local user's personal tool, run on `localhost`.
- No database — `reports/consolidated-report.json` stays the source of truth; the backend reads and
  writes that file directly (with file locking, see below), it does not mirror it into SQL/etc.
- No re-implementation of browser automation in the web app — Chrome automation stays inside Claude
  Code (`claude-in-chrome`); the web app only *launches* Claude Code commands and displays results.

## Architecture

```
┌─────────────────────┐      HTTP (REST + polling)      ┌──────────────────────────┐
│  Next.js frontend    │ ───────────────────────────────▶│  Python backend (FastAPI)│
│  (Bootstrap 5, TS)   │◀───────────────────────────────  │                          │
└─────────────────────┘                                   └──────────┬───────────────┘
                                                                        │ reads/writes
                                                                        ▼
                                                        data/input/*.json, reports/*.json,
                                                        data/applications-log.md
                                                                        │
                                                                        │ subprocess (headless)
                                                                        ▼
                                                        `claude -p "/find-jobs"` /
                                                        `claude -p "/apply-jobs <ids>"`
                                                                        │ drives
                                                                        ▼
                                                        Chrome (claude-in-chrome extension,
                                                        the user's already-logged-in LinkedIn session)
```

The backend is a thin layer over the filesystem plus a process launcher. It does not talk to
LinkedIn, Chrome, or an LLM directly — Claude Code does that, exactly as it does today from
`/find-jobs` and `/apply-jobs`. This keeps one implementation of "how to search/apply on LinkedIn"
(the skills), instead of duplicating that logic in Python.

## Tech stack

- **Frontend:** Next.js (App Router, TypeScript), Bootstrap 5 (matches the mockups in
  `webapp/mockups/`) rather than a utility-CSS framework, so the mockups can evolve directly into
  real components without a redesign.
- **Backend:** Python, FastAPI + `uvicorn`. Pydantic models mirror the JSON schemas below so
  responses are typed and validated on read/write.
- **Process execution:** `subprocess.Popen` launching the `claude` CLI in non-interactive/print mode
  (`claude -p "<prompt or slash command>"`), run from the repo root so relative paths
  (`data/...`, `reports/...`) resolve the same way they do in an interactive session.
- **No new persistent datastore** — see Non-goals.

## Data layer (already built — this app only consumes it)

- `reports/consolidated-report.json` — the job list. Schema: `{ schema_version, last_updated, jobs:
  [{ id, link, title, company, location, workplace_type, apply_type, apply_portal, salary_range,
  match_tier, match_notes, date_found, date_posted, status, status_notes, date_applied }] }`.
  `status` ∈ `new | selected | applied | blocked | rejected`. The web app is what sets `selected`
  and `rejected`; `/find-jobs` only ever appends `new` rows; `/apply-jobs` only ever transitions
  `selected → applied|blocked`.
- `data/input/search-preferences.json` — search filters (`target_titles`, `locations`,
  `workplace_type`, `date_posted_days`, `experience_level`, `easy_apply_only`,
  `excluded_companies`, `excluded_keywords`, `min_salary`, `max_results`).
- `data/input/profile.json` — contact info / application answers (read-only in v1 — edit by hand;
  it's rarely-changing personal data, lower priority for a form).
- `data/applications-log.md` — append-only audit trail from `/apply-jobs`; the web app's History
  view (Phase 3) parses and displays it, never writes it (the skill owns that file).
- `.claude/agents/*.md`, `.claude/skills/*/SKILL.md`, `.claude/commands/*.md` — YAML frontmatter
  (`name`/`description`) already maintained for Claude Code itself. The Agents & Skills panel reads
  these directly rather than hardcoding a duplicate roster in the frontend, so a new/edited
  agent-skill-command shows up automatically the next time the page loads.

**Concurrency note:** both Claude Code (via the skills) and the FastAPI backend can write
`reports/consolidated-report.json`. The backend must read-modify-write with a file lock (e.g.
`filelock`) and re-read before writing to avoid clobbering a concurrent skill-driven update — most
importantly, never write while an `/apply-jobs` run triggered by this same app is in flight.

## Backend API (FastAPI)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/jobs` | List jobs; query params: `status`, `match_tier`, `workplace_type`, `company`, `q` (title/company text search) |
| PATCH | `/api/jobs/{id}` | Update one job's `status` (only `new→selected`, `new→rejected`, `selected→new` allowed from the UI — never set `applied`/`blocked` here, those are skill-owned) |
| GET | `/api/preferences` | Read `search-preferences.json` |
| PUT | `/api/preferences` | Write `search-preferences.json` (validated against the schema) |
| POST | `/api/runs/search` | Launch `claude -p "/find-jobs"`; returns `{ run_id }` |
| POST | `/api/runs/apply` | Launch `claude -p "/apply-jobs"` for all currently-`selected` jobs; returns `{ run_id }` |
| GET | `/api/runs/{run_id}` | Poll status: `queued\|running\|succeeded\|failed`, plus tail of captured stdout |
| GET | `/api/applications-log` | Parsed rows from `data/applications-log.md`, newest first |
| GET | `/api/agents` | Roster parsed from `.claude/agents/*.md`, `.claude/skills/*/SKILL.md`, `.claude/commands/*.md`: `{ kind: agent\|skill\|command, name, description, runnable_as?: search\|apply }` — `runnable_as` is set only on the two commands the UI can trigger, so their cards get a **Run** button wired to the existing `/api/runs/*` endpoints instead of duplicating those routes |

Each triggered run is tracked in an in-memory dict (fine for a single-user local app; a
`data/runs/{run_id}.json` file if the backend needs to survive restarts) with the subprocess's PID,
start/end time, exit code, and a rolling buffer of its stdout/stderr for the polling UI to show
"Claude is filling out the Workday form for Koch..." style progress. Polling every 2-3s is enough
for v1; an SSE/WebSocket log stream is a nice Phase-4 upgrade, not required to ship.

## Frontend pages (see `webapp/mockups/` for visual reference)

- **`/` — Dashboard** (`mockups/dashboard.html`): filter sidebar (status, match tier, workplace
  type, company/keyword search) + a job table/card list with per-row **Select**/**Reject** buttons,
  a status badge, and an **Apply Selected (N)** button that POSTs `/api/runs/apply` and shows a
  progress banner while it runs. A **Run New Search** button POSTs `/api/runs/search`.
- **`/preferences`** (`mockups/preferences.html`): form mirroring `search-preferences.json` —
  chip-input for `target_titles`/`locations`/`excluded_companies`/`excluded_keywords`, checkboxes
  for `workplace_type`/`experience_level`, a number input for `date_posted_days` and `max_results`,
  a toggle for `easy_apply_only`. Save PUTs `/api/preferences`; a secondary button runs the search
  immediately after saving.
- **`/history`** (Phase 3, no mockup yet): read-only table from `/api/applications-log`, filterable
  by status/date, each row linking back to its job on the dashboard.
- **`/agents` — Agents & Skills** (new, no mockup — build straight from this spec): a card grid
  (styled after Google Agentspace/Gemini "Gems" agent-roster UIs) fed by `GET /api/agents`, grouped
  into three sections — **Agents** (`job-search`, `application-submission`, `workday`), **Skills**
  (`linkedin-job-finder`, `resume-tailor`), **Commands** (`/find-jobs`, `/apply-jobs`). Each card
  shows name, a kind badge, and its description straight from the frontmatter; the two command
  cards additionally get a **Run** button (same action as "Run New Search" / "Apply Selected" on the
  dashboard — one shared handler, not a second implementation). Linked from the navbar next to
  Preferences/History so the pipeline's building blocks are visible without opening `.claude/`.

## Command execution details (the part that needs validating on your machine)

`/api/runs/search` and `/api/runs/apply` shell out to the `claude` CLI in **non-interactive mode**
so there's no human at the keyboard to approve tool calls. Two things to confirm before Phase 2:

1. **Permission mode.** Non-interactive runs need the relevant tools (browser automation, file
   writes under `data/`/`reports/`) pre-approved — either an allowlist in
   `.claude/settings.json` (preferred — keeps this scoped to exactly what these two skills need) or
   `--dangerously-skip-permissions` (broader, faster to set up, less safe). Use the
   `update-config`/`fewer-permission-prompts` skills to build the allowlist rather than reaching for
   skip-permissions by default.
2. **Chrome session.** `/apply-jobs` needs a real Chrome window with the `claude-in-chrome`
   extension already connected and LinkedIn already logged in — the backend runs on the same
   machine as that Chrome instance (this is a local app, not a hosted service), and the existing
   "LinkedIn isn't logged in" guardrail in both skills is what surfaces a stale session back through
   the run's log output to the UI. Don't try to make this multi-machine in v1.

## Repo layout (new, this app only)

```
webapp/
  DEVPLAN.md            (this file)
  mockups/
    dashboard.html
    preferences.html
  backend/               (Phase 1+)
    main.py               FastAPI app, routes above
    jobs_store.py          read/write reports/consolidated-report.json with file locking
    runs.py                subprocess launcher + status tracking
    agents_store.py        parse .claude/agents, .claude/skills, .claude/commands frontmatter
    models.py              Pydantic schemas mirroring the JSON files
  frontend/               (Phase 1+)
    (standard Next.js App Router project — app/, components/, etc.)
```

## Milestones

1. **Phase 0 — Data layer** ✅ done: `reports/consolidated-report.json`,
   `data/input/search-preferences.json`, `data/resume-match-profile.json`, skills updated to
   read/write JSON.
2. **Phase 1 — Read-only dashboard.** FastAPI `GET /api/jobs` + `GET /api/preferences` +
   `GET /api/agents`; Next.js dashboard renders real data with working filters, and the Agents &
   Skills page renders the real `.claude/` roster. No mutations yet.
3. **Phase 2 — Review actions.** `PATCH /api/jobs/{id}` (select/reject), preferences form with
   `PUT /api/preferences`.
4. **Phase 3 — Command triggers.** `POST /api/runs/search` and `/api/runs/apply` with polling-based
   progress; History page.
5. **Phase 4 — Polish.** SSE log streaming, job detail view, basic error/empty states, packaging
   (a single `run.sh`/`run.ps1` that starts both servers for local use).

## Open questions for you

- FastAPI confirmed as the Python framework, or do you already have a preferred one (Flask/Django)?
- Should `/preferences` also expose `data/input/profile.json` editing in v1, or stay hands-off on
  personal/EEO data for now (edit that file by hand)?
- Where should this run — just `localhost` for now, or do you eventually want it reachable from
  another device on your network (changes the auth answer above)?
