// A run a player chose to list on its stage's page while signed out. Signing
// in leaves the page, and the result on screen goes with it, so the run is
// kept for the tab until they come back (the sign-in returns with
// LIST_RETURN_PARAM) and its naming step opens again.
export const PENDING_LISTING_KEY = "gakumas-tools.pendingListing";
export const LIST_RETURN_PARAM = "list";

// How long a kept run waits for the player to come back from signing in.
const MAX_AGE_MS = 30 * 60 * 1000;

/** Keeps the run for the stage, in storage (sessionStorage), before sign-in. */
export function keepPendingListing(storage, run, stageId, now = Date.now()) {
  try {
    storage.setItem(
      PENDING_LISTING_KEY,
      JSON.stringify({ run, stageId: String(stageId), at: now }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * The kept run, if it's for this stage and not too old, once: it leaves
 * storage whatever it was. Null if there's none, it's for another stage, or
 * storage is blocked.
 */
export function takePendingListing(storage, stageId, now = Date.now()) {
  let kept;
  try {
    kept = JSON.parse(storage.getItem(PENDING_LISTING_KEY));
    storage.removeItem(PENDING_LISTING_KEY);
  } catch {
    return null;
  }
  if (!kept?.run?.id || kept.stageId !== String(stageId)) return null;
  if (!(now - kept.at >= 0 && now - kept.at <= MAX_AGE_MS)) return null;
  return kept.run;
}

/** The URL to come back to after sign-in: this one, marked as a return. */
export function listReturnUrl(href) {
  const url = new URL(href);
  url.searchParams.set(LIST_RETURN_PARAM, "1");
  return `${url.pathname}${url.search}`;
}
