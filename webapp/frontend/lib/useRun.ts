"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getRunStatus } from "./api";
import type { RunStatus } from "./types";

const POLL_INTERVAL_MS = 2500;

/** Tracks one launched run (search/apply), polling its status until it finishes. */
export function useRun(onSettled?: (run: RunStatus) => void) {
  const [run, setRun] = useState<RunStatus | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSettledRef = useRef(onSettled);

  useEffect(() => {
    onSettledRef.current = onSettled;
  }, [onSettled]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const track = useCallback((runId: string) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setRun(null);

    const poll = () => {
      getRunStatus(runId)
        .then((status) => {
          setRun(status);
          if (status.status === "running" || status.status === "queued") {
            timerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
          } else {
            onSettledRef.current?.(status);
          }
        })
        .catch(() => {
          timerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
        });
    };
    poll();
  }, []);

  const isActive = run !== null && (run.status === "running" || run.status === "queued");

  return { run, track, isActive };
}
