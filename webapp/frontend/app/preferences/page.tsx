"use client";

import { useEffect, useState } from "react";
import { getPreferences, putPreferences, startSearchRun } from "@/lib/api";
import { useRun } from "@/lib/useRun";
import type { SearchPreferences } from "@/lib/types";
import ChipInput from "@/components/ChipInput";
import RunBanner from "@/components/RunBanner";

const WORKPLACE_TYPES = ["On-site", "Hybrid", "Remote"];
const EXPERIENCE_LEVELS = ["Mid-Senior", "Director", "Executive"];

export default function PreferencesPage() {
  const [prefs, setPrefs] = useState<SearchPreferences | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { run, track } = useRun();

  useEffect(() => {
    getPreferences()
      .then(setPrefs)
      .catch((e) => setError(e.message));
  }, []);

  if (!prefs) {
    return (
      <div className="container px-4 pb-5" style={{ maxWidth: 820 }}>
        {error ? <div className="alert alert-danger">{error}</div> : <p>Loading…</p>}
      </div>
    );
  }

  function update<K extends keyof SearchPreferences>(key: K, value: SearchPreferences[K]) {
    setPrefs((cur) => (cur ? { ...cur, [key]: value } : cur));
  }

  function toggleListValue(key: "workplace_type" | "experience_level", value: string) {
    if (!prefs) return;
    const list = prefs[key] as string[];
    const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
    update(key, next);
  }

  async function save(andRun: boolean) {
    if (!prefs) return;
    setSaving(true);
    setError(null);
    try {
      const result = await putPreferences(prefs);
      setPrefs(result);
      if (andRun) {
        const { run_id } = await startSearchRun();
        track(run_id);
        setSaved("Preferences saved — /find-jobs launched, check the Dashboard for progress.");
      } else {
        setSaved("Preferences saved to data/input/search-preferences.json.");
      }
      setTimeout(() => setSaved(null), 4000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save preferences");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container px-4 pb-5" style={{ maxWidth: 820 }}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0">
          <i className="bi bi-sliders me-2" />
          Search Preferences
        </h4>
        <span className="text-muted small">data/input/search-preferences.json</span>
      </div>

      <RunBanner run={run} />
      {saved && (
        <div className="alert alert-success py-2">
          <i className="bi bi-check-circle me-1" />
          {saved}
        </div>
      )}
      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="panel mb-4">
        <div className="section-title">Target titles</div>
        <ChipInput
          values={prefs.target_titles}
          onChange={(v) => update("target_titles", v)}
          placeholder="Type a title and press Enter…"
        />
        <div className="help-text mt-2">Each title is searched separately on LinkedIn.</div>
      </div>

      <div className="panel mb-4">
        <div className="section-title">Locations</div>
        <ChipInput
          values={prefs.locations}
          onChange={(v) => update("locations", v)}
          placeholder="e.g. United States, Remote…"
        />
        <div className="help-text mt-2">One search is run per title × location combination.</div>
      </div>

      <div className="panel mb-4">
        <div className="row g-4">
          <div className="col-md-6">
            <div className="section-title">Workplace type</div>
            {WORKPLACE_TYPES.map((w) => (
              <div className="form-check" key={w}>
                <input
                  className="form-check-input"
                  type="checkbox"
                  id={`wt-${w}`}
                  checked={prefs.workplace_type.includes(w)}
                  onChange={() => toggleListValue("workplace_type", w)}
                />
                <label className="form-check-label" htmlFor={`wt-${w}`}>
                  {w}
                </label>
              </div>
            ))}
          </div>
          <div className="col-md-6">
            <div className="section-title">Experience level</div>
            {EXPERIENCE_LEVELS.map((el) => (
              <div className="form-check" key={el}>
                <input
                  className="form-check-input"
                  type="checkbox"
                  id={`el-${el}`}
                  checked={prefs.experience_level.includes(el)}
                  onChange={() => toggleListValue("experience_level", el)}
                />
                <label className="form-check-label" htmlFor={`el-${el}`}>
                  {el}
                </label>
              </div>
            ))}
            <div className="help-text mt-1">Leave unchecked = no experience-level filter.</div>
          </div>
        </div>
      </div>

      <div className="panel mb-4">
        <div className="row g-4">
          <div className="col-md-4">
            <label className="form-label fw-semibold" htmlFor="datePosted">
              Date posted
            </label>
            <select
              className="form-select"
              id="datePosted"
              value={prefs.date_posted_days}
              onChange={(e) => update("date_posted_days", Number(e.target.value))}
            >
              <option value={1}>Past 24 hours</option>
              <option value={7}>Past week</option>
              <option value={14}>Past 2 weeks</option>
              <option value={30}>Past month</option>
              <option value={0}>Any time</option>
            </select>
          </div>
          <div className="col-md-4">
            <label className="form-label fw-semibold" htmlFor="maxResults">
              Max results per run
            </label>
            <input
              type="number"
              className="form-control"
              id="maxResults"
              min={1}
              max={200}
              value={prefs.max_results}
              onChange={(e) => update("max_results", Number(e.target.value))}
            />
            <div className="help-text mt-1">Best matches kept if more qualify.</div>
          </div>
          <div className="col-md-4">
            <label className="form-label fw-semibold" htmlFor="minSalary">
              Minimum salary (optional)
            </label>
            <div className="input-group">
              <span className="input-group-text">$</span>
              <input
                type="number"
                className="form-control"
                id="minSalary"
                placeholder="e.g. 180000"
                value={prefs.min_salary ?? ""}
                onChange={(e) =>
                  update("min_salary", e.target.value === "" ? null : Number(e.target.value))
                }
              />
            </div>
          </div>
        </div>
        <div className="form-check form-switch mt-4">
          <input
            className="form-check-input"
            type="checkbox"
            id="easyApplyOnly"
            checked={prefs.easy_apply_only}
            onChange={(e) => update("easy_apply_only", e.target.checked)}
          />
          <label className="form-check-label fw-semibold" htmlFor="easyApplyOnly">
            Easy Apply only
          </label>
        </div>
      </div>

      <div className="panel mb-4">
        <div className="section-title">Excluded companies</div>
        <ChipInput
          values={prefs.excluded_companies}
          onChange={(v) => update("excluded_companies", v)}
          placeholder="Type a company name and press Enter…"
        />
      </div>

      <div className="panel mb-4">
        <div className="section-title">Excluded keywords</div>
        <ChipInput
          values={prefs.excluded_keywords}
          onChange={(v) => update("excluded_keywords", v)}
          placeholder="e.g. Junior, Intern…"
        />
        <div className="help-text mt-2">
          Jobs whose title contains any of these are dropped before scoring.
        </div>
      </div>

      <div className="d-flex gap-2 justify-content-end">
        <button className="btn btn-outline-primary" disabled={saving} onClick={() => save(true)}>
          <i className="bi bi-play-fill me-1" />
          Save &amp; Run Search Now
        </button>
        <button className="btn btn-primary" disabled={saving} onClick={() => save(false)}>
          <i className="bi bi-check2 me-1" />
          Save Preferences
        </button>
      </div>
    </div>
  );
}
