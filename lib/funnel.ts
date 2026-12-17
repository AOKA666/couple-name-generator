/**
 * Funnel measurement: fire-and-forget posts to the site's own event sink
 * (POST /api/_site/events, handled by backend/api.mjs). Never throws and
 * never blocks the tool; errors are swallowed on purpose.
 */
let sid: string | null = null;

function sessionId(): string {
  if (sid) return sid;
  try {
    const saved = sessionStorage.getItem("shipsite-sid");
    if (saved && /^[a-f0-9]{16}$/.test(saved)) {
      sid = saved;
      return sid;
    }
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    sid = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    sessionStorage.setItem("shipsite-sid", sid);
  } catch {
    sid = "0000000000000000";
  }
  return sid;
}

export function newJobId(): string {
  // A stable id for one logical tool job. The server settles each job once
  // (INSERT OR IGNORE keyed on it), so network replays cannot double-count.
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return Date.now().toString(16).padStart(16, "0").slice(-16);
  }
}

export function postEvent(name: string, props?: Record<string, string | number | boolean>): void {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify({
      name,
      path: window.location.pathname,
      props: props ?? {},
      sid: sessionId(),
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/_site/events", new Blob([body], { type: "application/json" }));
    } else {
      void fetch("/api/_site/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => undefined);
    }
  } catch {
    // measurement must never break the tool
  }
}
