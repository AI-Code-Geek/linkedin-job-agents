"""Pydantic schemas mirroring the JSON files under data/ and reports/."""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

JobStatus = Literal["new", "selected", "applied", "blocked", "rejected"]
MatchTier = Literal["Strong", "Good", "Possible"]
WorkplaceType = Literal["On-site", "Hybrid", "Remote"]


class Job(BaseModel):
    id: str
    link: str
    title: str
    company: str
    location: str
    workplace_type: Optional[str] = None
    apply_type: Optional[str] = None
    apply_portal: Optional[str] = None
    salary_range: Optional[str] = None
    match_tier: Optional[str] = None
    match_notes: Optional[str] = None
    date_found: Optional[str] = None
    date_posted: Optional[str] = None
    status: JobStatus = "new"
    status_notes: Optional[str] = None
    date_applied: Optional[str] = None


class JobsReport(BaseModel):
    schema_version: str
    last_updated: str
    jobs: list[Job]


class JobStatusUpdate(BaseModel):
    status: Literal["new", "selected", "rejected"]


class SearchPreferences(BaseModel):
    target_titles: list[str] = Field(default_factory=list)
    locations: list[str] = Field(default_factory=list)
    workplace_type: list[str] = Field(default_factory=list)
    date_posted_days: int = 7
    experience_level: list[str] = Field(default_factory=list)
    easy_apply_only: bool = False
    excluded_companies: list[str] = Field(default_factory=list)
    excluded_keywords: list[str] = Field(default_factory=list)
    min_salary: Optional[int] = None
    max_results: int = 25

    class Config:
        extra = "allow"  # preserve _comment and any fields the skill adds later


class RunStatus(BaseModel):
    run_id: str
    kind: Literal["search", "apply"]
    status: Literal["queued", "running", "succeeded", "failed"]
    started_at: str
    ended_at: Optional[str] = None
    exit_code: Optional[int] = None
    log_tail: list[str] = Field(default_factory=list)


class RunLaunched(BaseModel):
    run_id: str


class ApplicationLogRow(BaseModel):
    date: Optional[str] = None
    job_title: Optional[str] = None
    company: Optional[str] = None
    portal: Optional[str] = None
    job_link: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class AgentCard(BaseModel):
    kind: Literal["agent", "skill", "command"]
    name: str
    description: str
    runnable_as: Optional[Literal["search", "apply"]] = None
