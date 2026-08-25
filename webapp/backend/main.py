from __future__ import annotations

from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

import agents_store
import applications_log
import jobs_store
import prefs_store
import runs
from models import (
    AgentCard,
    ApplicationLogRow,
    Job,
    JobStatusUpdate,
    RunLaunched,
    RunStatus,
    SearchPreferences,
)

app = FastAPI(title="Job Agent Web App")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3005", "http://127.0.0.1:3005"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/jobs", response_model=list[Job])
def get_jobs(
    status: Optional[list[str]] = Query(default=None),
    match_tier: Optional[list[str]] = Query(default=None),
    workplace_type: Optional[list[str]] = Query(default=None),
    company: Optional[str] = None,
    q: Optional[str] = None,
):
    return jobs_store.list_jobs(
        status=status, match_tier=match_tier, workplace_type=workplace_type, company=company, q=q
    )


@app.patch("/api/jobs/{job_id}", response_model=Job)
def patch_job(job_id: str, update: JobStatusUpdate):
    try:
        return jobs_store.update_job_status(job_id, update.status)
    except jobs_store.JobNotFound:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found")
    except jobs_store.InvalidTransition as e:
        raise HTTPException(status_code=400, detail=f"Invalid status transition: {e}")


@app.get("/api/preferences", response_model=SearchPreferences)
def get_preferences():
    return prefs_store.read_preferences()


@app.put("/api/preferences", response_model=SearchPreferences)
def put_preferences(prefs: SearchPreferences):
    return prefs_store.write_preferences(prefs)


@app.post("/api/runs/search", response_model=RunLaunched)
def run_search():
    run_id = runs.start_run("search", "/find-jobs")
    return RunLaunched(run_id=run_id)


@app.post("/api/runs/apply", response_model=RunLaunched)
def run_apply():
    selected = jobs_store.selected_jobs()
    if not selected:
        raise HTTPException(status_code=400, detail="No jobs are marked 'selected'.")
    run_id = runs.start_run("apply", "/apply-jobs")
    return RunLaunched(run_id=run_id)


@app.get("/api/runs/{run_id}", response_model=RunStatus)
def get_run_status(run_id: str):
    run = runs.get_run(run_id)
    if run is None:
        raise HTTPException(status_code=404, detail=f"Run {run_id} not found")
    return run.to_dict()


@app.get("/api/applications-log", response_model=list[ApplicationLogRow])
def get_applications_log():
    return applications_log.read_log()


@app.get("/api/agents", response_model=list[AgentCard])
def get_agents():
    return agents_store.list_agent_roster()


@app.get("/api/health")
def health():
    return {"status": "ok"}
