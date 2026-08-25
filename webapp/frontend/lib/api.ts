import type {
  AgentCard,
  ApplicationLogRow,
  Job,
  JobStatus,
  RunStatus,
  SearchPreferences,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch {
      // response body wasn't JSON; fall back to statusText
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export function getJobs(): Promise<Job[]> {
  return request<Job[]>("/api/jobs");
}

export function patchJobStatus(id: string, status: JobStatus): Promise<Job> {
  return request<Job>(`/api/jobs/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function getPreferences(): Promise<SearchPreferences> {
  return request<SearchPreferences>("/api/preferences");
}

export function putPreferences(prefs: SearchPreferences): Promise<SearchPreferences> {
  return request<SearchPreferences>("/api/preferences", {
    method: "PUT",
    body: JSON.stringify(prefs),
  });
}

export function startSearchRun(): Promise<{ run_id: string }> {
  return request<{ run_id: string }>("/api/runs/search", { method: "POST" });
}

export function startApplyRun(): Promise<{ run_id: string }> {
  return request<{ run_id: string }>("/api/runs/apply", { method: "POST" });
}

export function getRunStatus(runId: string): Promise<RunStatus> {
  return request<RunStatus>(`/api/runs/${runId}`);
}

export function getApplicationsLog(): Promise<ApplicationLogRow[]> {
  return request<ApplicationLogRow[]>("/api/applications-log");
}

export function getAgentRoster(): Promise<AgentCard[]> {
  return request<AgentCard[]>("/api/agents");
}
