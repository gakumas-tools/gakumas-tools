// Tells the server that a visitor who opened a shared link acted on it.
// Once per page load per link, in the background: never throws, never waits.
const sent = new Set();

// A link the site makes itself (a P-idol's page opening the simulator) carries
// from=dex: it isn't someone's shared link, so it isn't counted or noted.
export const FROM_DEX = "dex";
// A link from the list of loadouts players are sharing: opening it from there
// isn't counted either, so a listed loadout doesn't climb by being listed.
export const FROM_SHARED_LOADOUTS = "loadouts";
// A simulator link's loadout is listed on its stage once this many different
// people have opened it (its first opener is often its maker), while it was
// opened in the last SHARED_LOADOUT_DAYS.
export const LOADOUT_MIN_OPENERS = 3;
export const SHARED_LOADOUT_DAYS = 14;

export function reportShareUse(kind, query) {
  if (!query) return;
  const id = `${kind}?${query}`;
  if (sent.has(id)) return;
  sent.add(id);
  try {
    const body = JSON.stringify({ kind, query });
    fetch("/api/share-use", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      // keepalive lets it finish if the visitor navigates away, up to 64 KB.
      keepalive: body.length < 60_000,
    }).catch(() => {});
  } catch {
    // Nothing to do: the count is best effort.
  }
}
