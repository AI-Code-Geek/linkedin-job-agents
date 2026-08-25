# LinkedIn Job Agents

A small team of [Claude Code](https://claude.com/claude-code) agents that automate the repetitive
parts of a job search — searching LinkedIn, scoring results against your resume, tailoring your
resume per job, and filling out applications — while leaving the two decisions that actually need a
human (*is this job worth applying to?* and *is this application ready to send?*) to you.

**The one rule that never bends: no agent, ever, clicks the final "Submit."** Every application is
left ready for you to send yourself.

> This repo ships with placeholder personal data and a fictional sample resume. **Replace them with
> your own before using it for a real job search** — see [Setup](#setup) below.

## How it works

- **Step 1 — Discover (read-only).** `/find-jobs` runs a search agent that reads your saved
  preferences, searches LinkedIn in your own already-logged-in browser, scores every result against
  your resume, and appends only new, qualifying jobs to a shortlist. It never clicks Apply.
- **Step 2 — Review (human checkpoint).** You mark the jobs you actually want as `selected` — from
  the CLI by editing the report, or from the included web UI. Nothing happens to a job you haven't
  marked.
- **Step 3 — Apply (fills, never submits).** `/apply-jobs` runs a submission agent that tailors your
  resume for each selected job, figures out which application portal it is, and either fills LinkedIn
  Easy Apply directly or hands Workday jobs to a dedicated specialist agent. Every application stops
  at the final review page — nothing is ever submitted automatically.

## Architecture

```mermaid
flowchart TD
    subgraph Step1["Step 1 — Discover (read-only)"]
        C1["/find-jobs command"] --> A1["job-search agent"]
        A1 --> S1["linkedin-job-finder skill"]
        S1 --> B1[["Claude in Chrome<br/>(your logged-in browser)"]]
        B1 --> LI[("LinkedIn")]
        S1 --> R[("reports/consolidated-report.json")]
    end

    R --> H{{"Step 2 — Human review<br/>mark jobs 'selected'"}}

    subgraph Step3["Step 3 — Apply (fills, never submits)"]
        H --> C2["/apply-jobs command"]
        C2 --> A2["application-submission agent"]
        A2 --> S2["resume-tailor skill"]
        A2 -->|"LinkedIn Easy Apply"| B2[["Claude in Chrome"]]
        A2 -->|"Workday jobs"| W["workday agent"]
        W --> B2
        A2 --> LOG[("data/applications-log.md")]
        A2 --> R
    end

    subgraph WebUI["Optional review UI — webapp/"]
        FE["Next.js frontend :3005"] --> BE["FastAPI backend :8000"]
        BE --> R
        BE --> PJ[("data/input/*.json")]
        BE -.->|"launches"| C1
        BE -.->|"launches"| C2
    end
```

| Piece | Role |
|---|---|
| **Command** (`/find-jobs`, `/apply-jobs`) | The button you press |
| **Agent** (`job-search`, `application-submission`, `workday`) | A specialist scoped to one job, with no memory outside that run |
| **Skill** (`linkedin-job-finder`, `resume-tailor`) | A reusable procedure any agent can invoke |
| **Claude in Chrome** | Drives your real, already-logged-in browser — no separate credential storage, nothing to keep in sync with LinkedIn's markup |
| **webapp/** | An optional Next.js + FastAPI UI over the same JSON files, for reviewing/selecting jobs and triggering runs without a terminal |

The web UI is a thin layer over the filesystem — it reads and writes the exact same
`reports/consolidated-report.json` and `data/input/*.json` files the Claude Code skills use, and its
own **Agents & Skills** page lists the live roster of agents/skills/commands straight from
`.claude/`, so it's never out of sync with what Claude Code can actually run.

## Repo structure

```
.claude/
  agents/         job-search, application-submission, workday
  commands/       /find-jobs, /apply-jobs
  skills/         linkedin-job-finder, resume-tailor
data/
  input/          profile.json, portal-accounts.json, search-preferences.json
  master-resume-content.json   structured resume data (source of truth for tailoring)
  resume-match-profile.json    matching keywords derived from the master resume
  applications-log.md          append-only log written by the apply step
  tailored/                    per-job DOCX resumes generated at run time
reports/
  consolidated-report.json     the job shortlist — source of truth for the whole pipeline
resume/
  master-resume.pdf            your resume (placeholder sample included)
  tailored/                    per-job DOCX resumes generated at run time
webapp/
  backend/        FastAPI app (jobs, preferences, run launcher, agents roster)
  frontend/       Next.js app (Dashboard, Preferences, Agents & Skills, History)
  start.sh / start.bat   start both servers for local dev
```

## Prerequisites

- [Claude Code](https://claude.com/claude-code) CLI
- The [Claude in Chrome](https://claude.com/claude-code) browser extension, signed into your
  LinkedIn account in that browser
- Node.js 18+ and Python 3.10+ (only needed for the optional `webapp/` review UI)

## Setup

1. Clone this repo and open it in Claude Code.
2. Replace the placeholder personal data with your own:
   - `data/input/profile.json` — your name, contact info, and application answers
   - `data/input/portal-accounts.json` — the email/password Claude should use to sign into ATS
     portals (Workday, Greenhouse, etc.); plaintext by design, keep this file local
   - `resume/master-resume.pdf` — your real resume
   - `data/master-resume-content.json` — the structured transcription of your resume (tell Claude
     to regenerate this from your new PDF)
3. Adjust `data/input/search-preferences.json` — target titles, locations, workplace type, date
   range, salary floor, excluded companies/keywords.

## Running it

### From Claude Code

```
/find-jobs        # Step 1 — search LinkedIn, score results, update the shortlist
```

Review `reports/consolidated-report.json` (or the web UI below) and mark the jobs you want as
`selected`, then:

```
/apply-jobs        # Step 3 — tailor resumes and fill applications, stopping short of Submit
```

### From the web UI (optional)

```
webapp\start.bat     # Windows
./webapp/start.sh    # macOS / Linux / git-bash
```

This creates the Python virtual environment and installs frontend dependencies on first run, then
starts both servers. Open **http://localhost:3005**.

- **Dashboard** — filter/select/reject jobs, trigger a new search or an apply run
- **Preferences** — edit `search-preferences.json` from a form
- **Agents & Skills** — live roster of every agent/skill/command, read straight from `.claude/`
- **History** — parsed view of `data/applications-log.md`

Triggering a run from the web UI shells out to `claude -p "/find-jobs"` / `claude -p "/apply-jobs"`
in non-interactive mode, which needs its tool calls pre-approved (a `.claude/settings.json`
allowlist, or `--dangerously-skip-permissions` if you'd rather move fast) since there's no one at
the keyboard to approve them.

## Safety

- The discovery agent (`/find-jobs`) is strictly read-only — it never clicks Apply, Save, or
  anything else on your LinkedIn account.
- The submission agent (`/apply-jobs`) and its Workday specialist stop at the final review/submit
  page on every portal. Nothing is ever submitted automatically.
- Resume tailoring only reorders and re-emphasizes bullets already in
  `data/master-resume-content.json` — it never invents a skill, employer, or metric.
- `data/input/portal-accounts.json` stores portal credentials in plaintext by design, for a
  single local user. Don't commit your real values, and use a secrets manager instead if that's not
  acceptable for your setup.
