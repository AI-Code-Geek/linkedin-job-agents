"use client";

import { useEffect, useState } from "react";
import { getApplicationsLog } from "@/lib/api";
import type { ApplicationLogRow } from "@/lib/types";

export default function HistoryPage() {
  const [rows, setRows] = useState<ApplicationLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getApplicationsLog()
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0">
          <i className="bi bi-clock-history me-2" />
          Application History
        </h4>
        <span className="text-muted small">data/applications-log.md</span>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {loading && <p className="text-muted">Loading…</p>}

      {!loading && rows.length === 0 && (
        <div className="text-center text-muted py-5">
          <i className="bi bi-inbox display-4 d-block mb-2" />
          No applications logged yet.
        </div>
      )}

      {rows.length > 0 && (
        <div className="table-responsive sidebar p-0">
          <table className="table table-hover mb-0 align-middle">
            <thead>
              <tr>
                <th>Date</th>
                <th>Job Title</th>
                <th>Company</th>
                <th>Portal</th>
                <th>Status</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={idx}>
                  <td className="text-nowrap">{row.date}</td>
                  <td>
                    {row.job_link ? (
                      <a href={row.job_link} target="_blank" rel="noopener noreferrer">
                        {row.job_title}
                      </a>
                    ) : (
                      row.job_title
                    )}
                  </td>
                  <td>{row.company}</td>
                  <td>{row.portal}</td>
                  <td>
                    <span className={`badge status-${(row.status ?? "").toLowerCase()}`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="small text-muted">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
