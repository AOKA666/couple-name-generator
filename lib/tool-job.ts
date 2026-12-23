// The site's one tool_job reporter.
//
// The owner's measurement contract (plan/owner-accounts.md, "Events"): the
// platform kit (components/SiteEvents.tsx, mounted in app/layout.tsx) reports
// page_view, task_start, task_complete, task_error and export; the site
// reports tool_job itself — once per job, at the first thing the visitor does
// after the result or the failure, through track() from
// lib/shipsite-events.ts. Never a second poster: this module only keeps the
// job's state in memory and hands one event to the kit's track.
//
// Privacy: nothing here is kept in the browser between visits, and the job's
// input never leaves it — `key` is compared in memory (same input again is a
// "retry", another input is "another") and is never sent.

import { track } from "./shipsite-events";

type Next = "play" | "download" | "adjust" | "retry" | "another" | "leave";
type Outcome = "ok" | "error" | "stopped";

interface Job {
  id: string;
  startedAt: number;
  /** null while the tool is still working. */
  endedAt: number | null;
  outcome: Outcome;
  /** A short code, never the visitor's input. */
  reason?: string;
  key: string;
  count?: number;
  reported: boolean;
}

function generateJobId(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

let current: Job | null = null;
let leaveHooked = false;

function hookLeave() {
  if (leaveHooked || typeof window === "undefined") return;
  leaveHooked = true;
  window.addEventListener("pagehide", () => {
    const job = current;
    if (!job || job.reported) return;
    job.reported = true;
    send(job, "leave");
  });
}

function send(job: Job, next: Next) {
  const props: Record<string, unknown> = {
    next,
    outcome: job.endedAt === null ? "stopped" : job.outcome,
    ms: Math.max(0, (job.endedAt ?? Date.now()) - job.startedAt),
    lane: "device",
  };
  if (job.reason) props.reason = job.reason;
  if (typeof job.count === "number") props.count = job.count;
  track("tool_job", props);
}

/** A visitor pressed the primary control and the job started working.
 *  Reports the previous job first, by what the visitor did to start this one. */
export function jobBegin(key: string) {
  hookLeave();
  if (current && !current.reported) {
    current.reported = true;
    send(current, key === current.key ? "retry" : "another");
  }
  current = { id: generateJobId(), startedAt: Date.now(), endedAt: null, outcome: "ok", key, reported: false };
}

/** The tool rendered a result. */
export function jobEnd(count?: number) {
  if (!current) return;
  current.endedAt = Date.now();
  current.outcome = "ok";
  current.count = count;
  if (typeof count === "number" && count >= 1) {
    track("result", { job: current.id, count });
  }
}

/** The run came back empty or failed; `reason` is a short code, never the input. */
export function jobFail(reason: string) {
  if (!current) return;
  current.endedAt = Date.now();
  current.outcome = "error";
  current.reason = reason;
  track("tool_error", { job: current.id, reason });
}

/** The first thing the visitor did after the result or the failure:
 *  took the result away (download / copy) or went back to the inputs
 *  (adjust). Silently ignored while the job is still working. */
export function jobAction(next: Next) {
  if (!current || current.endedAt === null || current.reported) return;
  current.reported = true;
  send(current, next);
}
