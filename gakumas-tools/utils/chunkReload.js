import { isChunkLoadError } from "@/utils/featureUse";

// A page whose code failed to load (a chunk gone after a deploy, in a tab
// opened before it) shows the error page; loading the page again gets the
// new code. Once per path in a while, so a chunk that stays missing shows
// the error page instead of reloading forever.
const WINDOW_MS = 5 * 60 * 1000;

/** Whether to reload the page at `pathname` for `error`, noting the reload
 * in `storage` (sessionStorage) so the same path isn't reloaded again within
 * five minutes. Without storage it never reloads. */
export function shouldReloadForChunk(
  error,
  pathname,
  storage,
  now = Date.now(),
) {
  if (!isChunkLoadError(error)) return false;
  try {
    const key = `chunkReload:${pathname}`;
    const last = Number(storage.getItem(key));
    if (last && now - last < WINDOW_MS) return false;
    storage.setItem(key, String(now));
    return true;
  } catch {
    return false;
  }
}

/** In the browser: reloads the page when `error` is its code failing to load,
 * at most once per path in five minutes. Whether it reloads. */
export function reloadForChunk(error) {
  let storage;
  try {
    storage = window.sessionStorage;
  } catch {
    return false;
  }
  if (shouldReloadForChunk(error, window.location.pathname, storage)) {
    window.location.reload();
    return true;
  }
  return false;
}
