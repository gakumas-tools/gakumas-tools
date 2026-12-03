// What players tell us from the site's "Send feedback" dialog: a problem
// they hit or something they'd like, with the page they were on and, from the
// simulator, its loadout. Only signed-in players can send one (so each can be
// credited and answered, and spam stays out), one every few minutes.

export const PROBLEM_REPORTS = "problemReports";
export const MAX_TEXT_LENGTH = 2000;
export const MAX_URL_LENGTH = 4000;
export const MAX_CONTEXT_BYTES = 30_000;
export const REPORT_INTERVAL_MS = 5 * 60 * 1000;
export const REPORTS_PER_DAY = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

const isPlainObject = (value) =>
  !!value && typeof value == "object" && !Array.isArray(value);

/**
 * The report as it would be kept: { report: { text, url, locale, context } }
 * or { error }. `url` is the page's path and query on this site.
 */
export function validateReport(body) {
  if (!isPlainObject(body)) return { error: "Invalid body" };
  const text = typeof body.text == "string" ? body.text.trim() : "";
  if (!text) return { error: "Missing text" };
  if (text.length > MAX_TEXT_LENGTH) return { error: "Text too long" };
  const url = body.url;
  if (
    typeof url != "string" ||
    !url.startsWith("/") ||
    url.startsWith("//") ||
    url.length > MAX_URL_LENGTH
  ) {
    return { error: "Invalid url" };
  }
  const locale =
    typeof body.locale == "string" && /^[A-Za-z-]{2,10}$/.test(body.locale)
      ? body.locale
      : null;
  let context = null;
  if (body.context != null) {
    if (!isPlainObject(body.context)) return { error: "Invalid context" };
    if (JSON.stringify(body.context).length > MAX_CONTEXT_BYTES) {
      return { error: "Context too large" };
    }
    context = body.context;
  }
  return { report: { text, url, locale, context } };
}

/**
 * How long until this user may send again, in ms (0 when they may), from
 * the times of their reports in the last day.
 */
export function waitFor(times, now) {
  const recent = times.filter((t) => now - t < DAY_MS);
  if (!recent.length) return 0;
  const latest = Math.max(...recent);
  let wait = Math.max(0, latest + REPORT_INTERVAL_MS - now);
  if (recent.length >= REPORTS_PER_DAY) {
    const oldest = [...recent].sort((a, b) => a - b)[
      recent.length - REPORTS_PER_DAY
    ];
    wait = Math.max(wait, oldest + DAY_MS - now);
  }
  return wait;
}

/**
 * Keeps a signed-in user's report: { id } or { error, status, wait }.
 * `user` is the session's user; `extra` is what the server adds (commit,
 * ipHash).
 */
export async function submitReport(db, user, body, extra = {}, now = new Date()) {
  if (!user?.id) return { error: "Unauthorized", status: 401 };
  const { report, error } = validateReport(body);
  if (error) return { error, status: 400 };
  const collection = db.collection(PROBLEM_REPORTS);
  const mine = await collection
    .find(
      { userId: user.id, createdAt: { $gte: new Date(now.getTime() - DAY_MS) } },
      { projection: { createdAt: 1 } },
    )
    .toArray();
  const wait = waitFor(
    mine.map((doc) => doc.createdAt.getTime()),
    now.getTime(),
  );
  if (wait > 0) return { error: "Too many reports", status: 429, wait };
  const { insertedId } = await collection.insertOne({
    ...report,
    userId: user.id,
    name: typeof user.name == "string" ? user.name.slice(0, 100) : null,
    ...extra,
    createdAt: now,
  });
  return { id: String(insertedId) };
}
