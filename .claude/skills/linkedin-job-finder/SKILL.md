---
name: linkedin-job-finder
description: Step 1 of the job-search workflow — search LinkedIn Jobs for openings matching the user's target titles, resume, and search preferences, and upsert new candidate jobs into the consolidated report for human review. Use when the user asks to find/search LinkedIn jobs, refresh the job list, or run "Step 1" of the job agent. Read-only: never clicks Apply/Easy Apply.
---

# LinkedIn Job Finder (Step 1: Discover)

Read-only research skill. This skill NEVER clicks "Apply" or "Easy Apply" — it only searches,
reads, and reports. Applying happens later, via the separate `application-submission` agent, after
the human has reviewed the report (Step 2).

## Inputs

- `data/input/profile.json` — contact info and resume path.
- `data/input/search-preferences.json` — everything that controls *what* gets searched for:
  - `target_titles`: job titles to search for individually.
  - `locations`: list of location strings; run one search per title × location combination. `""`
    or omitted means no location restriction (LinkedIn defaults to the account's region).
  - `workplace_type`: subset of `["On-site", "Hybrid", "Remote"]` → LinkedIn `f_WT` filter
    (On-site=1, Hybrid=3, Remote=2; comma-join the selected codes). Omit/empty = no filter.
  - `date_posted_days`: how far back to search, in days (e.g. `1` = past 24h, `7` = past week,
    `14` = past 2 weeks, `30` = past month) → `f_TPR=r<seconds>` (days × 86400). Omit/0 = no time
    filter (LinkedIn's full history, not recommended — very slow and mostly stale).
  - `max_results`: the hard cap on how many jobs this run adds to the report, across all titles
    combined. LinkedIn routinely returns hundreds or thousands of raw results per title — this
    field bounds the output to a reviewable size. When more qualifying jobs are found than this
    number, keep the **best** matches (see step 7's ranking) and drop the rest, not just the first
    ones encountered. Default to `25` if the field is missing.
  - `experience_level`: subset of `["Internship","Entry","Associate","Mid-Senior","Director","Executive"]`
    → LinkedIn `f_E` filter (1-6 respectively, comma-joined). Empty = no filter.
  - `easy_apply_only`: if `true`, add `f_AL=true` to the search URL.
  - `excluded_companies`: list of company name substrings (case-insensitive). Drop any scraped
    result whose company name matches one of these **before** scoring — do not include them in the
    report at all.
  - `excluded_keywords`: list of substrings (case-insensitive). Drop any scraped result whose job
    title contains one of these (e.g. filters out "Junior", "Intern") before scoring.
  - `min_salary`: if set and a card/detail page shows a visible salary range, drop the result if its
    upper bound is below `min_salary`. If no salary is visible, don't filter on it — treat as
    advisory, not a hard gate (LinkedIn's own salary filter is unreliable across postings).
  - If the user passes extra args to `/find-jobs`, treat them as additional `target_titles` or a
    one-off `locations` override for this run only — don't persist them back into the JSON unless
    the user asks you to update their preferences.
- `data/resume-match-profile.json` — the resume-derived matching rubric (seniority level, years of
  experience, core domains, must-have/nice-to-have keywords, title synonyms, exclude signals). This
  is the primary input for scoring in step 7 — see step 3 for how/when it's (re)generated.
- `resume/` folder — the user's resume (PDF/DOCX), the ultimate source of truth. If the folder is
  empty (no file besides `README.md`), tell the user to drop their resume in `resume/` and pause.

## Procedure

1. **Load browser tools.** If `mcp__claude-in-chrome__*` tools are deferred, load the core set via
   ToolSearch in one call: `tabs_context_mcp`, `navigate`, `computer`, `read_page`, `get_page_text`,
   `find`, `tabs_create_mcp`, `tabs_close_mcp`.

2. **Check session.** Call `tabs_context_mcp` first — reuse an existing LinkedIn tab only if one is
   already open. Otherwise open a new tab and navigate to `https://www.linkedin.com/feed/`.
   - If the page shows a login form (not the feed), STOP and tell the user exactly this: **"LinkedIn
     isn't logged in — please open the browser tab, log into LinkedIn manually, then tell me to
     retry."** Do not attempt to enter credentials yourself.
   - Once the feed loads, session is confirmed active.

3. **Load (or build) the resume match profile.** This is the matching rubric for step 7 — don't
   re-derive it ad hoc from the raw resume each run.
   - If `data/resume-match-profile.json` exists **and** is newer than both the resume file in
     `resume/` and `data/master-resume-content.json` (compare file modified times), just read it
     and move on.
   - Otherwise (missing, or the resume/master content changed since it was last generated): read
     `data/master-resume-content.json` (regenerating that first per the `resume-tailor` skill's
     rules if it's missing or stale relative to the PDF), then derive
     `data/resume-match-profile.json` from it with this shape, and write/overwrite the file:
     ```json
     {
       "_comment": "Matching metadata distilled from data/master-resume-content.json...",
       "generated_from": "data/master-resume-content.json",
       "generated_at": "<YYYY-MM-DD>",
       "identity": {
         "current_title": "...", "current_company": "...", "seniority_level": "...",
         "years_experience_total": 0, "years_experience_ai_genai": 0,
         "base_location": "...", "open_to_locations": ["..."]
       },
       "seniority_keywords": ["Principal", "Staff", "Lead", "Director", "VP", ...],
       "core_domains": ["...top 5-10 recurring themes across the summary/competencies/skills..."],
       "must_have_keywords": ["...30-40 highest-signal technical/domain terms from technical_skills..."],
       "nice_to_have_keywords": ["...secondary terms..."],
       "title_synonyms": ["...target_titles plus close variants seen in the resume's own titles/domain..."],
       "exclude_signals": ["Junior", "Entry Level", "Intern", ...]
     }
     ```
     Preserve `title_synonyms` and `exclude_signals` from the existing file if one is being
     refreshed (rather than the master content) — the user may have hand-edited those to widen or
     narrow matching; only regenerate the resume-derived fields (`identity`, `seniority_keywords`,
     `core_domains`, `must_have_keywords`, `nice_to_have_keywords`).
   - If there's no resume in `resume/` at all and no existing match profile, tell the user to drop
     their resume in `resume/` and pause — don't guess a rubric from nothing.

4. **Read `data/input/search-preferences.json`** and build the search plan: one search per
   `target_titles` × `locations` pair, with `workplace_type`/`date_posted_days`/`experience_level`/
   `easy_apply_only` translated into URL params as described above. Example:
   `https://www.linkedin.com/jobs/search/?keywords=<url-encoded title>&location=<url-encoded location>&f_TPR=r604800&f_WT=1,2,3&f_E=5,6&f_AL=true`
   (omit any param whose preference is empty). Use `get_page_text` / `read_page` to extract each
   result card's: job title, company, location, posted date, Easy Apply vs. not, and the job's
   LinkedIn URL (the permalink `https://www.linkedin.com/jobs/view/<id>/`, not a tracking redirect).
   A title/location pair can return hundreds or thousands of raw results — you don't need to scroll
   through all of them. Scroll enough per search (roughly 3-5 times, ~15-25 cards) to build a
   reasonably sized candidate pool per title, then move to the next title/location pair; `max_results`
   and the ranking in step 7 are what narrow the *final* list down, not how far you scroll.

5. **Apply `excluded_companies` / `excluded_keywords` / `min_salary`** from search-preferences.json
   to the raw scraped results before anything else — drop matches entirely.

6. **Dedupe** across the multiple title/location searches by job URL/ID — the same posting often
   surfaces under more than one query. Then **dedupe against history**: read
   `reports/consolidated-report.json` if it exists and skip any job whose `id` (the numeric id in
   the `/jobs/view/<id>/` URL) already appears in its `jobs` array, regardless of that entry's
   `status` — a job marked `rejected` or `applied` has already been surfaced and must not be
   re-added.

7. **Score relevance against `data/resume-match-profile.json`.** For each remaining unique job:
   - Drop immediately if the title contains an `exclude_signals` term, or if neither the title nor
     visible snippet contains any `seniority_keywords` term (i.e. it doesn't read as
     Principal/Staff/Director+ level).
   - For everything else, open the job detail page when the title is a `title_synonyms` match or
     the snippet looks promising (skip this for obvious mismatches, to keep runtime reasonable), and
     count how many `must_have_keywords` / `core_domains` and `nice_to_have_keywords` terms appear
     in the full description.
   - Assign a relevance tier from that count so results can be ranked:
     - **Strong** — title matches/closely resembles a `title_synonyms` entry, seniority fits, and
       several `must_have_keywords`/`core_domains` terms appear in the description.
     - **Good** — seniority fits and the role is clearly in a `core_domains` area, but fewer
       `must_have_keywords` hit, or the title is only loosely related to `title_synonyms`.
     - **Possible** — seniority or domain fit is present but weak (e.g. only `nice_to_have_keywords`
       overlap, or seniority is borderline); include only if there's a real reason to surface it.

8. **Rank and cap to `max_results`.** Sort the surviving new jobs Strong → Good → Possible (within
   a tier, prefer closer title/location match). If the count exceeds `search-preferences.json`'s
   `max_results`, keep only the top `max_results` and drop the rest — favor quality over volume, and
   never truncate by scrape order instead of rank. Note the drop count for the chat summary in step
   10 (e.g. "42 qualified, kept top 25").

9. **Upsert into the consolidated report** at `reports/consolidated-report.json`:
   - If the file doesn't exist, create it with the schema shown below and an empty `jobs` array.
   - Append one new object per newly-found job to the `jobs` array, with `status: "new"`,
     `status_notes: null`, `date_applied: null`, `date_found` = today (`YYYY-MM-DD`). **Never modify
     any existing job object** — this step only appends; it never edits `status`, `status_notes`,
     `date_applied`, or any other field on a job that's already in the array (that's the human's or
     Step 3's job).
   - Update the top-level `last_updated` to the current ISO timestamp.
   - Determine `apply_type` by checking whether the job card shows "Easy Apply" (→ `"Easy Apply"`,
     `apply_portal: "LinkedIn"`) or not (→ `"External"`, `apply_portal: null` — the actual portal,
     e.g. Workday, isn't known until Step 3 opens it).

   Schema (create this exact structure if the file doesn't exist yet):

   ```json
   {
     "_comment": "Canonical job-search data store. Written by the job-search agent (Step 1) and the application-submission agent (Step 3); consumed directly by the Next.js review UI. Each job is uniquely keyed by `id` (the LinkedIn job id parsed from its link). Never delete a job on dedupe or user rejection — set status to \"rejected\" instead.",
     "schema_version": "1.0",
     "last_updated": "<ISO-8601 timestamp>",
     "jobs": [
       {
         "id": "<numeric LinkedIn job id, from /jobs/view/<id>/>",
         "link": "https://www.linkedin.com/jobs/view/<id>/",
         "title": "...",
         "company": "...",
         "location": "... (city/state or 'United States', no workplace-type suffix)",
         "workplace_type": "On-site | Hybrid | Remote",
         "apply_type": "Easy Apply | External",
         "apply_portal": "LinkedIn | null",
         "salary_range": "e.g. $147.9K-$191.4K, or null if not shown",
         "match_tier": "Strong | Good | Possible",
         "match_notes": "one concise phrase citing the specific overlap",
         "date_found": "YYYY-MM-DD",
         "date_posted": "LinkedIn's own posted-date text if captured, else null",
         "status": "new",
         "status_notes": null,
         "date_applied": null
       }
     ]
   }
   ```

10. **Hand off to the human.** In chat, summarize count of jobs found per title, how many were new
    vs. already-known (deduped), how many qualified after scoring, and — if `max_results` cut the
    list down — how many were dropped as lower-ranked (e.g. "38 qualified, kept the top 25 by
    match strength"). Point the user at `reports/consolidated-report.json` (and mention they can
    review it via the Next.js app once it exists, or ask Claude to render it as a table in chat in
    the meantime). Explicitly state this is Step 1 output and Step 2 (marking jobs `selected` or
    `rejected`) happens before any applying occurs. Do not proceed to apply automatically.

## Guardrails

- **This skill is strictly read-only on LinkedIn itself.** The only permitted actions on
  linkedin.com are: navigating between pages, reading/scrolling, and using the search/filter
  controls. Never click Apply / Easy Apply / Save job / Follow / Connect / Message / Like / Comment
  / Repost / Share, and never edit, update, or delete anything on the user's profile, posts,
  connections, messages, settings, or saved items. If a page or button looks like it would change
  or remove something belonging to the user's LinkedIn account, don't click it — navigate away
  instead.
- Never enter LinkedIn credentials — login is always done by the human.
- If LinkedIn shows a rate-limit / unusual-activity checkpoint or login form mid-run, stop
  searching immediately and tell the user exactly this: **"LinkedIn isn't logged in — please open
  the browser tab, log into LinkedIn manually, then tell me to retry."** Don't retry the checkpoint
  yourself.
- Never edit `status`, `status_notes`, or `date_applied` on a job that already exists in
  `reports/consolidated-report.json` — this skill only appends new job objects.
