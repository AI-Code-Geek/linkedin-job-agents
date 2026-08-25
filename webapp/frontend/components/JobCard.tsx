"use client";

import type { Job, JobStatus } from "@/lib/types";

const tierClass = (tier: string | null) =>
  tier === "Strong" ? "tier-strong" : tier === "Good" ? "tier-good" : "tier-possible";

export default function JobCard({
  job,
  onSetStatus,
}: {
  job: Job;
  onSetStatus: (id: string, status: JobStatus) => void;
}) {
  return (
    <div
      className={`job-card p-3 ${job.status === "rejected" ? "is-rejected" : ""} ${
        job.status === "selected" ? "is-selected" : ""
      }`}
    >
      <div className="d-flex justify-content-between">
        <div>
          <div className="job-title">{job.title}</div>
          <div className="job-meta">
            {job.company} &middot; {job.location}
            {job.workplace_type ? ` · ${job.workplace_type}` : ""}
            {job.apply_type ? ` · ${job.apply_type}` : ""}
            {job.salary_range ? ` · ${job.salary_range}` : ""}
          </div>
          {job.match_notes && <div className="match-note mt-1">{job.match_notes}</div>}
          {job.status_notes && (
            <div className="text-danger small mt-1">
              <i className="bi bi-exclamation-triangle me-1" />
              {job.status_notes}
            </div>
          )}
        </div>
        <div className="text-end" style={{ minWidth: 170 }}>
          <div className="mb-2">
            {job.match_tier && (
              <span className={`badge ${tierClass(job.match_tier)} rounded-pill me-1`}>
                {job.match_tier}
              </span>
            )}
            <span className={`badge status-${job.status} rounded-pill`}>{job.status}</span>
          </div>
          <div className="btn-group btn-group-sm" role="group">
            {job.status === "new" && (
              <button
                className="btn btn-outline-primary"
                onClick={() => onSetStatus(job.id, "selected")}
              >
                <i className="bi bi-check2" /> Select
              </button>
            )}
            {job.status === "selected" && (
              <button
                className="btn btn-outline-secondary"
                onClick={() => onSetStatus(job.id, "new")}
              >
                <i className="bi bi-x" /> Unselect
              </button>
            )}
            {(job.status === "new" || job.status === "selected") && (
              <button
                className="btn btn-outline-danger"
                onClick={() => onSetStatus(job.id, "rejected")}
                title="Reject"
              >
                <i className="bi bi-trash3" />
              </button>
            )}
            {job.status === "rejected" && (
              <button
                className="btn btn-outline-secondary"
                onClick={() => onSetStatus(job.id, "new")}
              >
                Restore
              </button>
            )}
            <a
              className="btn btn-outline-secondary"
              href={job.link}
              target="_blank"
              rel="noopener noreferrer"
            >
              <i className="bi bi-box-arrow-up-right" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
