import { isChunkLoadError } from "@/utils/featureUse";

// A page whose code failed to load (a chunk gone after a deploy, in a tab
// opened before it, or a load that failed while a deploy swapped servers)
// shows the error page; loading the page again gets the new code. Twice per
// path in a while: at once, then once more a few seconds later, since a
// reload in the middle of a deploy's swap can fail the same way. After that
// a chunk that stays missing shows the error page instead of reloading
// forever.
const WINDOW_MS = 5 * 60 * 1000;
export const RELOAD_DELAYS_MS = [0, 5000];

/** How long to wait before reloading the page at `pathname` for `error`, or
 * null not to reload, noting the reload in `storage` (sessionStorage) so the
 * same path is reloaded at most RELOAD_DELAYS_MS.length times in five
 * minutes. Without storage it never reloads. */
export function reloadDelayForChunk(
  error,
  pathname,
  storage,
  now = Date.now(),
) {
  if (!isChunkLoadError(error)) return null;
  try {
    const key = `chunkReload:${pathname}`;
    const recent = String(storage.getItem(key) || "")
      .split(",")
      .map(Number)
      .filter((at) => at && now - at < WINDOW_MS);
    if (recent.length >= RELOAD_DELAYS_MS.length) return null;
    storage.setItem(key, [...recent, now].join(","));
    return RELOAD_DELAYS_MS[recent.length];
  } catch {
    return null;
  }
}

/** Whether to reload the page at `pathname` for `error` (see
 * reloadDelayForChunk). */
export function shouldReloadForChunk(error, pathname, storage, now) {
  return reloadDelayForChunk(error, pathname, storage, now) !== null;
}

/** The error for a simulator worker's `error` event. A worker whose script
 * failed to load (gone after a deploy) fires one with no message, or one
 * whose importScripts failed; that's the page's code failing to load, so it
 * comes back as a ChunkLoadError, which reloads the page like any chunk. */
export function workerEventError(event) {
  if (event?.error) return event.error;
  const message = event?.message || "";
  if (!message || /importScripts|failed to load|NetworkError/i.test(message)) {
    return Object.assign(
      new Error(`Loading chunk worker failed.${message ? ` (${message})` : ""}`),
      { name: "ChunkLoadError" },
    );
  }
  return new Error(message);
}

/** In the browser: reloads the page when `error` is its code failing to load,
 * at most twice per path in five minutes. Whether it reloads. */
export function reloadForChunk(error) {
  let storage;
  try {
    storage = window.sessionStorage;
  } catch {
    return false;
  }
  const delay = reloadDelayForChunk(error, window.location.pathname, storage);
  if (delay === null) return false;
  if (delay) setTimeout(() => window.location.reload(), delay);
  else window.location.reload();
  return true;
}
