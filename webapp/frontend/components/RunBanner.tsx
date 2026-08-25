"use client";

import type { RunStatus } from "@/lib/types";

const KIND_LABEL: Record<string, string> = {
  search: "/find-jobs",
  apply: "/apply-jobs",
};

export default function RunBanner({ run }: { run: RunStatus | null }) {
  if (!run) return null;

  const isDone = run.status === "succeeded" || run.status === "failed";
  const lastLine = run.log_tail[run.log_tail.length - 1];

  return (
    <div
      className={`alert d-flex align-items-center gap-3 mb-4 ${
        run.status === "failed" ? "alert-danger" : isDone ? "alert-success" : "alert-primary"
      }`}
      role="alert"
    >
      {!isDone && <div className="spinner-border spinner-border-sm flex-shrink-0" />}
      {isDone && (
        <i className={`bi ${run.status === "failed" ? "bi-x-circle" : "bi-check-circle"} fs-5`} />
      )}
      <div className="flex-grow-1">
        <strong>
          {KIND_LABEL[run.kind] ?? run.kind} — {run.status}
        </strong>
        <div className="small text-truncate" style={{ maxWidth: "60ch" }}>
          {lastLine ?? "Waiting for output…"}
        </div>
      </div>
    </div>
  );
}
