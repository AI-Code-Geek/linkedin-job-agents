---
name: resume-tailor
description: Given a specific job description, produce a tailored DOCX resume from the user's master resume content — reordering/re-emphasizing/selecting bullets and skills to match the JD, without inventing or altering any fact. The master resume file itself is never edited. Use before uploading a resume in the application-submission agent's flow, or whenever the user asks to tailor their resume for a specific job.
---

# Resume Tailor

Produces a per-job resume from the user's real experience — never a rewrite of the facts. The
master PDF in `resume/` is a read-only source and is never modified; every tailored version is a
new file.

## Source of truth

`data/master-resume-content.json` — structured extraction of the master resume (header,
summary, core competencies, technical skills by category, experience with bullets per role,
selected initiatives, open source, education/certifications). If this file is missing or the user
has replaced the master resume in `resume/`, regenerate it first by reading the new PDF with the
Read tool and transcribing it faithfully into that same JSON schema — do not skip this step and
fall back to guessing content.

## Hard rule

Tailoring means: **selecting, reordering, and re-emphasizing** existing bullets/skills/summary
phrasing to mirror the job description's language and priorities. It never means inventing a
skill, employer, title, date, metric, or accomplishment that isn't in
`master-resume-content.json`. If a JD wants something genuinely absent from the master content,
leave it out — do not fabricate it. Minor rephrasing of the summary to echo the JD's terminology is
fine as long as every claim still traces back to real content in the master JSON.

## Procedure

1. Read `master-resume-content.json` and the target job description (from the job posting page, or
   text the user pasted).
2. Build a tailored content object with the **same JSON schema**:
   - `professional_summary`: may be lightly reworded to foreground the 2-3 things the JD cares
     about most, still 100% grounded in the master summary's facts.
   - `core_competencies`: reorder so the JD's top priorities lead; you may drop a few least-relevant
     ones if the list is long, but don't add new ones.
   - `technical_skills`: reorder categories/entries so JD-relevant tech leads within each category;
     don't remove entire categories unless clearly irrelevant and the JD is space-constrained.
   - `experience`: keep every employer/title/date exactly as-is (never touch factual history);
     within each role, reorder bullets so the most JD-relevant lead, and you may trim the least
     relevant bullets from older/less-relevant roles to make room — never trim the current role's
     strongest, quantified bullets.
   - Other sections (`selected_solution_architecture_ai_initiatives`,
     `open_source_and_thought_leadership`, `education_and_certifications`): keep as-is, reorder at
     most.
3. Write the tailored JSON to
   `data/tailored/<Company>_<JobTitle>_<YYYY-MM-DD>.json` (create the `tailored/` folder if
   needed).
4. Render it to DOCX:
   ```
   python .claude/skills/resume-tailor/scripts/build_resume_docx.py <tailored.json> <output.docx>
   ```
   Output path convention: `resume/tailored/<Company>_<JobTitle>_<YYYY-MM-DD>.docx`. The `resume/`
   folder's original PDF (the master) is never touched or overwritten.
5. Tell the user the tailored resume path so they can spot-check it, and pass that path (not the
   master) to the `application-submission` agent for upload on that specific job.

## Guardrails

- Never edit or overwrite the file in `resume/*.pdf` (the master).
- Never add facts not present in `master-resume-content.json`.
- If unsure whether a rewording changes the meaning of a claim, keep the original wording.
