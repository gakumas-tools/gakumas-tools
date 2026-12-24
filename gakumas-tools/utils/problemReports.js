// What players tell us from the site's "Send feedback" dialog: a problem
// they hit or something they'd like, with the page they were on and, from the
// simulator, its loadout. A signed-in player's is kept with their name, so it
// can be credited; anyone else's is kept with only a hash of their address.
// Either way, one every few minutes and ten a day, and signed-out reports
// share a daily cap, so spam stays small.
//
// The error page also sends one by itself when a page crashes (crash: true),
// with the error's message and first stack lines, so crashes players don't
// report can still be found. Those have their own small caps and never count
// against a player's feedback.

export const PROBLEM_REPORTS = "problemReports";
export const MAX_TEXT_LENGTH = 2000;
export const MAX_URL_LENGTH = 4000;
export const MAX_CONTEXT_BYTES = 30_000;
export const REPORT_INTERVAL_MS = 5 * 60 * 1000;
export const REPORTS_PER_DAY = 10;
export const SIGNED_OUT_PER_DAY = 100;
export const CRASHES_PER_DAY = 3;
export const CRASHES_TOTAL_PER_DAY = 50;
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
  const report = { text, url, locale, context };
  if (body.crash === true) report.crash = true;
  return { report };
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
 * Keeps a report: { id } or { error, status, wait }. `user` is the session's
 * user, or null when signed out; `extra` is what the server adds (commit,
 * ipHash). A signed-out report needs the ipHash, which limits it as the
 * user's id limits a signed-in one.
 */
export async function submitReport(db, user, body, extra = {}, now = new Date()) {
  const signedIn = !!user?.id;
  if (!signedIn && typeof extra.ipHash != "string") {
    return { error: "Unauthorized", status: 401 };
  }
  const { report, error } = validateReport(body);
  if (error) return { error, status: 400 };
  const collection = db.collection(PROBLEM_REPORTS);
  const since = { $gte: new Date(now.getTime() - DAY_MS) };
  const sender = signedIn
    ? { userId: user.id }
    : { userId: null, ipHash: extra.ipHash };
  // Feedback and crash reports are limited apart, so a crash never stops the
  // player from telling us about it.
  const kind = report.crash ? { crash: true } : { crash: { $ne: true } };
  const mine = await collection
    .find(
      { ...sender, ...kind, createdAt: since },
      { projection: { createdAt: 1 } },
    )
    .toArray();
  if (report.crash) {
    const all = await collection
      .find({ crash: true, createdAt: since }, { projection: { createdAt: 1 } })
      .toArray();
    if (
      mine.length >= CRASHES_PER_DAY ||
      all.length >= CRASHES_TOTAL_PER_DAY
    ) {
      return { error: "Too many reports", status: 429, wait: null };
    }
    return insert(collection, report, signedIn, user, extra, now);
  }
  const wait = waitFor(
    mine.map((doc) => doc.createdAt.getTime()),
    now.getTime(),
  );
  if (wait > 0) return { error: "Too many reports", status: 429, wait };
  if (!signedIn) {
    const signedOut = await collection
      .find(
        { userId: null, crash: { $ne: true }, createdAt: since },
        { projection: { createdAt: 1 } },
      )
      .toArray();
    if (signedOut.length >= SIGNED_OUT_PER_DAY) {
      return { error: "Too many reports", status: 429, wait: null };
    }
  }
  return insert(collection, report, signedIn, user, extra, now);
}

async function insert(collection, report, signedIn, user, extra, now) {
  const { insertedId } = await collection.insertOne({
    ...report,
    userId: signedIn ? user.id : null,
    name:
      signedIn && typeof user.name == "string" ? user.name.slice(0, 100) : null,
    ...extra,
    createdAt: now,
  });
  return { id: String(insertedId) };
}
