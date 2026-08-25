export type JobStatus = "new" | "selected" | "applied" | "blocked" | "rejected";

export interface Job {
  id: string;
  link: string;
  title: string;
  company: string;
  location: string;
  workplace_type: string | null;
  apply_type: string | null;
  apply_portal: string | null;
  salary_range: string | null;
  match_tier: string | null;
  match_notes: string | null;
  date_found: string | null;
  date_posted: string | null;
  status: JobStatus;
  status_notes: string | null;
  date_applied: string | null;
}

export interface SearchPreferences {
  target_titles: string[];
  locations: string[];
  workplace_type: string[];
  date_posted_days: number;
  experience_level: string[];
  easy_apply_only: boolean;
  excluded_companies: string[];
  excluded_keywords: string[];
  min_salary: number | null;
  max_results: number;
  [key: string]: unknown; // preserves _comment and any other passthrough fields
}

export type RunKind = "search" | "apply";
export type RunState = "queued" | "running" | "succeeded" | "failed";

export interface RunStatus {
  run_id: string;
  kind: RunKind;
  status: RunState;
  started_at: string;
  ended_at: string | null;
  exit_code: number | null;
  log_tail: string[];
}

export interface ApplicationLogRow {
  date: string | null;
  job_title: string | null;
  company: string | null;
  portal: string | null;
  job_link: string | null;
  status: string | null;
  notes: string | null;
}

export type AgentKind = "agent" | "skill" | "command";

export interface AgentCard {
  kind: AgentKind;
  name: string;
  description: string;
  runnable_as: RunKind | null;
}
