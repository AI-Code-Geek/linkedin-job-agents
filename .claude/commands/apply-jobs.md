---
description: Step 3 — apply (autofill + save, never auto-submit) to the jobs you selected in the reviewed report.
---

Run Step 3 of the job-search workflow by launching the `application-submission` agent (via the
Agent tool, `subagent_type: "application-submission"`) — it's the portal-routing orchestrator: it
tailors each resume, detects each job's ATS, handles LinkedIn Easy Apply itself, and delegates any
Workday job to the `workday` specialist agent (with more portal specialists to follow the same
pattern later).

- If the user passed args (`$ARGUMENTS`), include them in the agent's task prompt as the specific
  job link(s) to use. Otherwise tell it to read `reports/consolidated-report.json` and use only the
  job objects whose `status` is `"selected"`.
- The agent confirms the resolved job list back to the user itself before touching the browser —
  no need to duplicate that here.
- It fills every field, saves/advances through each page, and **stops before the final Submit** on
  every job, itself and via any specialist it delegates to — this command must never result in a
  submitted application. It owns logging to `data/applications-log.md` and updating each processed
  job's `status`/`status_notes`/`date_applied`/`apply_portal` in `reports/consolidated-report.json`.
  Relay its end-of-run summary back to the user when it finishes.
