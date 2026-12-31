// Pages that keep their state in the URL rewrite it on every change. Safari
// refuses (and throws) once a page calls history.replaceState more than 100
// times in 10 seconds, which a held key in a param field reaches in seconds
// (a player's crash report, 12-26). So writes are throttled: the first goes
// out at once, later ones within WAIT_MS are folded into one written at the
// end of it, and a write the browser still refuses is dropped, not thrown.
export const WAIT_MS = 300;

/** A replaceUrl(url) for `win` (a window). A write still pending when the
 * page moves to another path is dropped, so it can't rewrite the new page. */
export function createUrlReplacer(win, wait = WAIT_MS) {
  let timer = null;
  let pending = null;

  const write = (url) => {
    try {
      win.history.replaceState(null, "", url);
    } catch {
      // Over the browser's limit anyway: the next change writes the URL.
    }
  };

  const flush = () => {
    timer = null;
    if (pending == null) return;
    const { url, pathname } = pending;
    pending = null;
    if (win.location.pathname !== pathname) return;
    write(url);
    // Keep the window open, so a steady stream of changes stays throttled.
    timer = setTimeout(flush, wait);
  };

  return function replaceUrl(url) {
    if (timer) {
      pending = { url: String(url), pathname: win.location.pathname };
      return;
    }
    write(url);
    timer = setTimeout(flush, wait);
  };
}

let replacer = null;

/** history.replaceState(null, "", url), throttled (see above). */
export function replaceUrl(url) {
  if (typeof window === "undefined") return;
  replacer ||= createUrlReplacer(window);
  replacer(url);
}
