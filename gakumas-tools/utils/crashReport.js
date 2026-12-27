// When a page crashes, the error page sends what went wrong as a crash report
// (problemReports, crash: true): the error's name and message, the first
// lines of its stack and the page. Counting error pages says only where they
// happen; this says what to fix. Once per message per browser a day.

export const MAX_MESSAGE_LENGTH = 300;
export const STACK_LINES = 6;
export const MAX_STACK_LINE = 200;
export const MAX_URL_LENGTH = 4000;
const SENT_KEY = "crashReportsSent";
const DAY_MS = 24 * 60 * 60 * 1000;

/** The report to send for `error` on the page at `url` (path and query), or
 * null when there's nothing to say. */
export function crashReportBody(error, url, locale, label = "Crash") {
  const name = String(error?.name || "Error");
  const message = String(error?.message || "").trim();
  if (!message && !error?.digest) return null;
  const text = `${label}: ${name}: ${message || "(no message)"}`.slice(
    0,
    MAX_MESSAGE_LENGTH,
  );
  const stack = String(error?.stack || "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith(`${name}:`))
    .slice(0, STACK_LINES)
    .map((line) => line.slice(0, MAX_STACK_LINE));
  let page = typeof url == "string" && url.startsWith("/") ? url : "/";
  if (page.startsWith("//")) page = "/";
  if (page.length > MAX_URL_LENGTH) page = page.split("?")[0];
  if (page.length > MAX_URL_LENGTH) page = "/";
  return {
    text,
    url: page,
    locale: locale || null,
    crash: true,
    context: {
      stack,
      ...(error?.digest ? { digest: String(error.digest).slice(0, 100) } : {}),
    },
  };
}

/** Whether `text` hasn't been sent from this browser in the last day, noting
 * it in `storage` (localStorage) if so. Without storage it doesn't send. */
export function shouldSendCrash(text, storage, now = Date.now()) {
  try {
    let sent = {};
    try {
      sent = JSON.parse(storage.getItem(SENT_KEY) || "{}") || {};
    } catch {
      sent = {};
    }
    const kept = Object.fromEntries(
      Object.entries(sent).filter(([, at]) => now - Number(at) < DAY_MS),
    );
    if (Object.hasOwn(kept, text)) return false;
    kept[text] = now;
    storage.setItem(SENT_KEY, JSON.stringify(kept));
    return true;
  } catch {
    return false;
  }
}

/** What a worker posts about `error`, so the page can rebuild it with its
 * stack (a bare message says what but not where). */
export function workerErrorFields(error) {
  return {
    message: error?.message || String(error),
    name: error?.name ? String(error.name) : undefined,
    stack:
      typeof error?.stack == "string" ? error.stack.slice(0, 4000) : undefined,
  };
}

/** The Error a worker's posted fields describe, keeping its name and stack. */
export function errorFromWorker(data) {
  const error = new Error(data?.message || "Worker failed");
  if (data?.name) error.name = data.name;
  if (data?.stack) error.stack = data.stack;
  return error;
}

/** In the browser: sends the crash report for `error`, once a day per
 * message. `label` starts its text ("Crash", or "Simulation failed" when a
 * run fails without the page crashing). Never throws. */
export function sendCrashReport(error, label) {
  try {
    const body = crashReportBody(
      error,
      window.location.pathname + window.location.search,
      document.documentElement.lang,
      label,
    );
    if (!body || !shouldSendCrash(body.text, window.localStorage)) return;
    fetch("/api/problem-report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}
