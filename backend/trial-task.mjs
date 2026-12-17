// Server-only trial_task settlement: the production measurement of this
// site's trial jobs (one row per logical job, in the site's own
// shipsite_events table).
//
// A browser never writes these rows. The events sink (backend/api.mjs)
// refuses the name "trial_task" outright, and the only way a row appears is
// this module settling a job the server itself watched land in its own event
// table — for device work (every tool here runs on the visitor's device) the
// existing completion reporting is the report, and the server-settled row is
// the reliable evidence of it. The row's id is deterministic, so a replay of
// the same report settles the same job exactly once (INSERT OR IGNORE).
//
//   id = "evs_" + first 16 lowercase hex of SHA-256 of the UTF-8 JSON array
//        ["trial_task", projectId, stableJobId]
//
// Excluded: the owner's samples, QA probes and test reports never settle —
// the client marks them (probe / sample / test / synthetic) and only unmarked
// reports are read. Every unknown is recorded as null, never guessed: access
// is never inferred from the page, a price or a plan claim, and if the
// product has no trustworthy settlement for a job, no row is invented.
import { createHash } from "node:crypto";

/** This site's fixed project id — the only one these rows may carry. */
export function projectId(env) {
  const id = String(env?.SHIPSITE_PROJECT_ID ?? "").trim();
  return id ? id : null;
}

/** The deterministic event id for one settled job. */
export function trialTaskId(project, stableJobId) {
  const payload = JSON.stringify(["trial_task", project, stableJobId]);
  const hex = createHash("sha256").update(payload, "utf8").digest("hex");
  return "evs_" + hex.slice(0, 16);
}

const JOB_ID = /^[a-f0-9]{16}$/;

/**
 * Whether a stored client event settles a logical job, and with which
 * outcome. Returns null when there is nothing trustworthy to settle: no
 * stable job id, a marked probe/sample/test report, or an event that is not
 * a final completion or failure report.
 */
export function settlementFromClientEvent(name, props, path) {
  const p = props && typeof props === "object" ? props : {};
  const jobId = typeof p.job === "string" && JOB_ID.test(p.job) ? p.job : null;
  if (!jobId) return null;
  // The owner's samples, QA probes and tests are excluded from measurement.
  if (p.probe === 1 || p.sample === 1 || p.test === 1 || p.synthetic === 1) return null;
  // Final settlement only: a usable delivery (at least one usable result) is
  // ok; a reported tool failure is error. Progress events (tool_start and
  // the like) settle nothing.
  let outcome = null;
  if (name === "result" && Number(p.count) >= 1) outcome = "ok";
  else if (name === "tool_error") outcome = "error";
  if (!outcome) return null;
  return { jobId, path: path || "/", outcome };
}

/**
 * The fields every settled row records, each from what the server actually
 * knows about the job — never from a page claim, a price or a plan.
 */
export function settlementFields(env, settlement) {
  // access: the entitlement the server actually reserved for this job, packs
  // included. This site reserves none — the core job is free and consumes no
  // entitlement — so access is free. When the product ever reserves one,
  // read it from that reservation here, never from the visitor's plan.
  const access = "free";
  // cost_micros: the settled total cost of the job in USD millionths,
  // retries included. The tool runs entirely on the visitor's device and the
  // server makes no billed call for it, so the total is 0 — retries change
  // nothing because no retry is billable.
  const costMicros = 0;
  // allowance: the free limit per 30 days. The owner's tool is free with no
  // numeric limit, so there is no limit to record: null.
  const allowance = null;
  // hit: 1 once an account reaches that limit. With no limit, never: 0.
  const hit = 0;
  // covered_from: an ISO instant only when measurement under this policy is
  // continuous and complete since it. It is not: settlement begins with the
  // version that ships this module, and nothing before it was measured, so
  // it stays null until a later run can prove a continuous window.
  const coveredFrom = null;
  return { access, costMicros, allowance, hit, coveredFrom };
}

/**
 * Write the settled row. INSERT OR IGNORE on the deterministic id: a replay
 * of the same report writes nothing. Returns written:false when the job was
 * already settled.
 */
export async function recordTrialTask(env, project, settlement, fields) {
  const id = trialTaskId(project, settlement.jobId);
  const props = JSON.stringify({
    access: fields?.access ?? null,
    outcome: settlement.outcome ?? null,
    cost_micros: Number.isFinite(fields?.costMicros) ? fields.costMicros : null,
    allowance: Number.isFinite(fields?.allowance) ? fields.allowance : null,
    hit: fields?.hit ? 1 : 0,
    covered_from: fields?.coveredFrom ?? null,
  });
  const result = await env.DB.prepare(
    "INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at, sid, environment) VALUES (?, 'trial_task', ?, ?, ?, NULL, ?)",
  )
    .bind(
      id,
      settlement.path || "/",
      props,
      new Date().toISOString(),
      String(env.SHIPSITE_ENVIRONMENT || "production"),
    )
    .run();
  const changes = Number(result?.meta?.changes ?? 0);
  return { ok: true, id, written: changes > 0 };
}

/**
 * Settle every stored sink report that carries a job. Best-effort: a
 * settlement failure never fails the sink's answer (the report itself is
 * stored, so nothing is lost — it can be settled again).
 */
export async function settleClientEvents(env, rows) {
  if (!env?.DB) return;
  const project = projectId(env);
  if (!project) {
    console.error("trial-task-no-project: SHIPSITE_PROJECT_ID is not set; nothing settles");
    return;
  }
  for (const row of rows) {
    try {
      const settlement = settlementFromClientEvent(row.name, row.propsObj, row.path);
      if (!settlement) continue;
      const fields = settlementFields(env, settlement);
      await recordTrialTask(env, project, settlement, fields);
    } catch (error) {
      console.error(`trial-task-settle-failed: ${error?.message ?? error}`);
    }
  }
}
