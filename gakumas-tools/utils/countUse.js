// Counts a step a visitor took (see utils/featureUse.js), once per page load
// per step, in the background: never throws, never waits.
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
