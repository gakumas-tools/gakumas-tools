// Counts a step a visitor took (see utils/featureUse.js), once per page load
// per step, in the background: never throws, never waits.
import {
  SIMULATOR_ENTRIES,
  isoWeek,
  weeklySimulatorEvent,
} from "./featureUse";

const sent = new Set();

export function countUse(event) {
  if (sent.has(event)) return;
  sent.add(event);
  send(event);
}

function send(event) {
  try {
    fetch("/api/feature-use", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Nothing to do: the count is best effort.
  }
}

/** The UTC month before `month` ("2026-12" → "2026-11"). */
function previousMonth(month) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * Counts `event` at most once a month in this browser (UTC month, kept in
 * localStorage), so the month's total is how many browsers did it. When this
 * browser also counted it the month before, it counts `${event}Returning`
 * too, so a month's returning total over the last month's total is how many
 * stayed. Without storage it doesn't count, so a count never runs high.
 */
export function countMonthly(event, now = new Date(), storage) {
  let returning;
  try {
    const store = storage ?? window.localStorage;
    const key = `countedMonth:${event}`;
    const month = now.toISOString().slice(0, 7);
    const last = store.getItem(key);
    if (last === month) return false;
    store.setItem(key, month);
    returning = last === previousMonth(month);
  } catch {
    return false;
  }
  send(event);
  if (returning) send(`${event}Returning`);
  return true;
}

const ENTRY_KEY = "simulatorEntry";
// Set by countMonthly("simulatorUser") since 11-29: a browser holding it ran
// the simulator before its first entry was kept.
const EARLIER_KEY = "countedMonth:simulatorUser";

/**
 * How this browser first came to the simulator (featureUse
 * SIMULATOR_ENTRIES), kept in localStorage the first time: `arrived` is how
 * it came this time ("shared", "dex" or "plain"). A browser that ran the
 * simulator before entries were kept is "earlier". Null without storage.
 */
export function simulatorEntry(arrived, storage) {
  try {
    const store = storage ?? window.localStorage;
    const kept = store.getItem(ENTRY_KEY);
    if (SIMULATOR_ENTRIES.includes(kept)) return kept;
    const entry = store.getItem(EARLIER_KEY) != null ? "earlier" : arrived;
    if (!SIMULATOR_ENTRIES.includes(entry)) return null;
    store.setItem(ENTRY_KEY, entry);
    return entry;
  } catch {
    return null;
  }
}

/**
 * Counts `kind` ("Visitor" or "User") at most once an ISO week (UTC) in this
 * browser, under the browser's first entry, so the week's total is how many
 * browsers did it. When this browser also counted it the week before, it
 * counts the event's Returning too. Without storage or an entry it doesn't
 * count, so a count never runs high.
 */
export function countWeekly(kind, entry, now = new Date(), storage) {
  const event = weeklySimulatorEvent(kind, entry);
  if (!event) return false;
  let returning;
  try {
    const store = storage ?? window.localStorage;
    const key = `countedWeek:simulator${kind}`;
    const week = isoWeek(now);
    const last = store.getItem(key);
    if (last === week) return false;
    store.setItem(key, week);
    returning = last === isoWeek(new Date(now.getTime() - 7 * 86400000));
  } catch {
    return false;
  }
  send(event);
  if (returning) send(`${event}Returning`);
  return true;
}
