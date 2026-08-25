---
description: Step 1 — search LinkedIn for jobs matching your target titles/preferences and resume, upsert into the consolidated report.
---

Run Step 1 of the job-search workflow by launching the `job-search` agent (via the Agent tool,
`subagent_type: "job-search"`) — it owns the `linkedin-job-finder` skill end-to-end (session check,
resume matching, scoring, and upserting into `reports/consolidated-report.json`).

- If the user passed extra args (`$ARGUMENTS`), include them in the agent's task prompt as
  additional target titles or a one-off location filter for this run only, layered on top of
  `search-preferences.json`. Since the agent starts with no memory of this conversation, spell this
  out explicitly rather than assuming it can infer it.
- Relay the agent's summary back to the user when it finishes: count of jobs found per title, new
  vs. deduped, how many qualified, and where `max_results` trimmed the list.
- It never applies to anything. Tell the user it's their turn to mark jobs `"selected"` (Step 2,
  currently by editing the JSON or via the Next.js review UI once built — see
  `webapp/DEVPLAN.md`) before running `/apply-jobs`.
