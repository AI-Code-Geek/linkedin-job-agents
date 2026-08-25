"use client";

import { useEffect, useState } from "react";
import { getAgentRoster, startApplyRun, startSearchRun } from "@/lib/api";
import { useRun } from "@/lib/useRun";
import type { AgentCard, AgentKind } from "@/lib/types";
import RunBanner from "@/components/RunBanner";

const SECTIONS: { kind: AgentKind; title: string; blurb: string; icon: string }[] = [
  {
    kind: "agent",
    title: "Agents",
    blurb: "Claude Code subagents that own one stage of the pipeline.",
    icon: "bi-robot",
  },
  {
    kind: "skill",
    title: "Skills",
    blurb: "Reusable procedures agents invoke to do the actual work.",
    icon: "bi-puzzle",
  },
  {
    kind: "command",
    title: "Commands",
    blurb: "Slash commands that kick off a pipeline stage end-to-end.",
    icon: "bi-terminal",
  },
];

export default function AgentsPage() {
  const [roster, setRoster] = useState<AgentCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [launching, setLaunching] = useState<string | null>(null);
  const { run, track } = useRun();

  useEffect(() => {
    getAgentRoster()
      .then(setRoster)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleRun(runnableAs: "search" | "apply") {
    setError(null);
    setLaunching(runnableAs);
    try {
      const { run_id } = runnableAs === "search" ? await startSearchRun() : await startApplyRun();
      track(run_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to launch");
    } finally {
      setLaunching(null);
    }
  }

  return (
    <div className="pb-4">
      <div className="mb-4">
        <h4 className="mb-1">
          <i className="bi bi-robot me-2" />
          Agents & Skills
        </h4>
        <p className="text-muted small mb-0">
          Live roster of this pipeline&apos;s building blocks, read straight from{" "}
          <code>.claude/agents</code>, <code>.claude/skills</code>, and{" "}
          <code>.claude/commands</code> — nothing here is hardcoded, so it always matches what
          Claude Code can actually run.
        </p>
      </div>

      <RunBanner run={run} />
      {error && <div className="alert alert-danger py-2">{error}</div>}
      {loading && <p className="text-muted">Loading roster…</p>}

      {SECTIONS.map((section) => {
        const cards = roster.filter((c) => c.kind === section.kind);
        if (cards.length === 0) return null;
        return (
          <div className="mb-5" key={section.kind}>
            <div className="d-flex align-items-baseline gap-2 mb-1">
              <h6 className="fw-semibold mb-0">
                <i className={`bi ${section.icon} me-1`} />
                {section.title}
              </h6>
              <span className="badge bg-secondary-subtle text-secondary-emphasis border">
                {cards.length}
              </span>
            </div>
            <p className="help-text mb-3">{section.blurb}</p>
            <div className="row g-3">
              {cards.map((card) => (
                <div className="col-md-6 col-xl-4" key={card.name}>
                  <div className="agent-card d-flex gap-3">
                    <div className={`agent-icon kind-${card.kind}`}>
                      <i
                        className={`bi ${
                          card.kind === "agent"
                            ? "bi-robot"
                            : card.kind === "skill"
                            ? "bi-puzzle"
                            : "bi-terminal"
                        }`}
                      />
                    </div>
                    <div className="flex-grow-1">
                      <div className="d-flex justify-content-between align-items-start gap-2">
                        <div className="fw-semibold">
                          {card.kind === "command" ? <code>{card.name}</code> : card.name}
                        </div>
                        <span className="badge bg-light text-secondary border text-uppercase">
                          {card.kind}
                        </span>
                      </div>
                      <p className="small text-muted mt-1 mb-2">{card.description}</p>
                      {card.runnable_as && (
                        <button
                          className="btn btn-sm btn-outline-primary"
                          disabled={launching === card.runnable_as}
                          onClick={() => handleRun(card.runnable_as!)}
                        >
                          <i className="bi bi-play-fill me-1" />
                          {launching === card.runnable_as ? "Launching…" : "Run"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
