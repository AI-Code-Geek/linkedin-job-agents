"use client";

import { useEffect, useMemo, useState } from "react";
import { getJobs, patchJobStatus, startApplyRun, startSearchRun } from "@/lib/api";
import { useRun } from "@/lib/useRun";
import type { Job, JobStatus } from "@/lib/types";
import JobCard from "@/components/JobCard";
import RunBanner from "@/components/RunBanner";

const ALL_STATUSES: JobStatus[] = ["new", "selected", "applied", "blocked", "rejected"];
const ALL_TIERS = ["Strong", "Good", "Possible"];
const ALL_WORKPLACE_TYPES = ["On-site", "Hybrid", "Remote"];

export default function DashboardPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilters, setStatusFilters] = useState<Set<string>>(
    new Set(["new", "selected", "applied", "blocked"])
  );
  const [tierFilters, setTierFilters] = useState<Set<string>>(new Set(ALL_TIERS));
  const [wtFilters, setWtFilters] = useState<Set<string>>(new Set(ALL_WORKPLACE_TYPES));
  const [query, setQuery] = useState("");

  const { run, track } = useRun(() => refresh());

  function refresh() {
    setLoading(true);
    getJobs()
      .then(setJobs)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(refresh, []);

  const visible = useMemo(
    () =>
      jobs.filter(
        (j) =>
          statusFilters.has(j.status) &&
          (j.match_tier === null || tierFilters.has(j.match_tier)) &&
          (j.workplace_type === null || wtFilters.has(j.workplace_type)) &&
          (query.trim() === "" ||
            j.title.toLowerCase().includes(query.toLowerCase()) ||
            j.company.toLowerCase().includes(query.toLowerCase()))
      ),
    [jobs, statusFilters, tierFilters, wtFilters, query]
  );

  const counts = useMemo(() => {
    const by = (s: string) => jobs.filter((j) => j.status === s).length;
    return { total: jobs.length, new: by("new"), selected: by("selected"), applied: by("applied") };
  }, [jobs]);

  function toggle(set: Set<string>, setter: (s: Set<string>) => void, value: string) {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    setter(next);
  }

  async function handleSetStatus(id: string, status: JobStatus) {
    const previous = jobs;
    setJobs((cur) => cur.map((j) => (j.id === id ? { ...j, status } : j)));
    try {
      await patchJobStatus(id, status);
    } catch (e) {
      setJobs(previous);
      setError(e instanceof Error ? e.message : "Failed to update job status");
    }
  }

  async function handleRunSearch() {
    setError(null);
    try {
      const { run_id } = await startSearchRun();
      track(run_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start search");
    }
  }

  async function handleApplySelected() {
    setError(null);
    try {
      const { run_id } = await startApplyRun();
      track(run_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start apply run");
    }
  }

  return (
    <>
      <RunBanner run={run} />

      {error && (
        <div className="alert alert-danger alert-dismissible" role="alert">
          {error}
          <button type="button" className="btn-close" onClick={() => setError(null)} />
        </div>
      )}

      <div className="row mb-4 g-2">
        <div className="col-auto">
          <span className="badge bg-secondary-subtle text-secondary-emphasis border summary-pill">
            {counts.total} total
          </span>
        </div>
        <div className="col-auto">
          <span className="badge bg-secondary-subtle text-secondary-emphasis border summary-pill">
            {counts.new} new
          </span>
        </div>
        <div className="col-auto">
          <span className="badge bg-primary-subtle text-primary-emphasis border summary-pill">
            {counts.selected} selected
          </span>
        </div>
        <div className="col-auto">
          <span className="badge bg-success-subtle text-success-emphasis border summary-pill">
            {counts.applied} applied
          </span>
        </div>
        <div className="col-auto ms-auto">
          <button className="btn btn-primary btn-sm" onClick={handleRunSearch}>
            <i className="bi bi-search me-1" />
            Run New Search
          </button>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-3">
          <div className="sidebar">
            <h6 className="fw-semibold mb-3">
              <i className="bi bi-funnel me-1" />
              Filters
            </h6>

            <div className="filter-group mb-3">
              <label className="d-block mb-1">Status</label>
              {ALL_STATUSES.map((s) => (
                <div className="form-check" key={s}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`fs-${s}`}
                    checked={statusFilters.has(s)}
                    onChange={() => toggle(statusFilters, setStatusFilters, s)}
                  />
                  <label className="form-check-label text-capitalize" htmlFor={`fs-${s}`}>
                    {s}
                  </label>
                </div>
              ))}
            </div>

            <div className="filter-group mb-3">
              <label className="d-block mb-1">Match tier</label>
              {ALL_TIERS.map((t) => (
                <div className="form-check" key={t}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`ft-${t}`}
                    checked={tierFilters.has(t)}
                    onChange={() => toggle(tierFilters, setTierFilters, t)}
                  />
                  <label className="form-check-label" htmlFor={`ft-${t}`}>
                    {t}
                  </label>
                </div>
              ))}
            </div>

            <div className="filter-group mb-3">
              <label className="d-block mb-1">Workplace type</label>
              {ALL_WORKPLACE_TYPES.map((w) => (
                <div className="form-check" key={w}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`fw-${w}`}
                    checked={wtFilters.has(w)}
                    onChange={() => toggle(wtFilters, setWtFilters, w)}
                  />
                  <label className="form-check-label" htmlFor={`fw-${w}`}>
                    {w}
                  </label>
                </div>
              ))}
            </div>

            <div className="filter-group mb-3">
              <label className="d-block mb-1" htmlFor="searchBox">
                Company / keyword
              </label>
              <input
                type="text"
                className="form-control form-control-sm"
                id="searchBox"
                placeholder="e.g. AWS, Architect"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <button
              className="btn btn-outline-secondary btn-sm w-100"
              onClick={() => {
                setStatusFilters(new Set(ALL_STATUSES));
                setTierFilters(new Set(ALL_TIERS));
                setWtFilters(new Set(ALL_WORKPLACE_TYPES));
                setQuery("");
              }}
            >
              Clear filters
            </button>
          </div>
        </div>

        <div className="col-lg-9">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div className="text-muted small">
              {loading ? "Loading…" : `Showing ${visible.length} of ${jobs.length} jobs`}
            </div>
            <button
              className="btn btn-primary"
              disabled={counts.selected === 0}
              onClick={handleApplySelected}
            >
              <i className="bi bi-send-check me-1" />
              Apply Selected ({counts.selected})
            </button>
          </div>

          <div className="d-flex flex-column gap-3">
            {visible.map((job) => (
              <JobCard key={job.id} job={job} onSetStatus={handleSetStatus} />
            ))}
            {!loading && visible.length === 0 && (
              <div className="text-center text-muted py-5">
                <i className="bi bi-inbox display-4 d-block mb-2" />
                No jobs match these filters.
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
