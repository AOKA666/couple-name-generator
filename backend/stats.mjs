/**
 * The site's own public counters.
 *
 * The owner's rule: never fabricate a number a visitor can check. The count
 * here is read straight out of the site's own events table — the real
 * "result" events the tools post to /api/_site/events when a visitor
 * produces a result — so the number on the pricing page is the number the
 * site's own database holds, not a claim.
 */

const RESULT_EVENT = "result";
const WINDOW_DAYS = 7;

/** Events from the live site only: a preview row is not a visitor's result. */
function isLive(env) {
  const environment = String(env.SHIPSITE_ENVIRONMENT || "production");
  return environment === "production";
}

/**
 * The number of results produced in the last seven days, and the day the
 * count was taken. Answers { ok: true, results, days, countedAt } — or
 * { ok: true, results: null } when the counter cannot be read, so the page
 * can say nothing rather than say something untrue.
 */
export async function recentResults(env) {
  const countedAt = new Date().toISOString();
  try {
    if (!env.DB) {
      return { ok: true, results: null, days: WINDOW_DAYS, countedAt };
    }
    const row = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM shipsite_events
        WHERE name = ?
          AND occurred_at > ?
          AND (environment IS NULL OR environment = 'production')`,
    )
      .bind(RESULT_EVENT, cutoffIso(WINDOW_DAYS))
      .first();

    const n = Number(row?.n ?? 0);
    return {
      ok: true,
      results: Number.isFinite(n) ? n : null,
      days: WINDOW_DAYS,
      countedAt,
    };
  } catch (error) {
    console.error(`recent-results-failed: ${error?.message ?? error}`);
    return { ok: true, results: null, days: WINDOW_DAYS, countedAt };
  }
}

/** The ISO instant seven days ago, the same shape as occurred_at. */
function cutoffIso(days) {
  const at = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return at.toISOString();
}
