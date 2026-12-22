/**
 * The site's own public counters.
 *
 * The owner's rule: never fabricate a number a visitor can check. The count
 * here is read straight out of the site's own events table — the real
 * task_complete events the measurement kit posts to /api/_site/events when a
 * visitor's tool run renders its result — so the number on the pricing page
 * is the number the
 * site's own database holds, not a claim.
 */

const RESULT_EVENT = "task_complete";
const WINDOW_DAYS = 7;

/**
 * The environment whose own rows this Worker counts.
 *
 * Each Worker is bound to its own database (the preview Worker to the preview
 * database, the live Worker to the live one), so the rows in the table this
 * Worker reads are the site's own rows for the environment it serves. A
 * preview row is counted on the preview and a live row on the live site, and
 * a row from another environment is never counted here: the number a visitor
 * reads is the number this site's own database holds for the site they are
 * on, never a made-up figure and never another environment's traffic.
 */
function countedEnvironment(env) {
  return String(env.SHIPSITE_ENVIRONMENT || "production");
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
    // This Worker reads its own database: the preview Worker its preview
    // database, the live Worker the live one. The rows in it are labelled with
    // the environment they came from, so the count is the rows of the
    // environment this Worker serves. A row of the other environment is
    // never counted: the number a visitor reads is the number this site's own
    // database holds for the site they are on.
    const environment = countedEnvironment(env);
    const row = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM shipsite_events
        WHERE name = ?
          AND occurred_at > ?
          AND (environment IS NULL OR environment = ?)`,
    )
      .bind(RESULT_EVENT, cutoffIso(WINDOW_DAYS), environment)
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
