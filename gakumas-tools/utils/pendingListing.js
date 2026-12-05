// A run a player chose to list on its stage's page, or to share as a link,
// while signed out. Signing in leaves the page, and the result on screen goes
// with it, so the run is kept for the tab until they come back (the sign-in
// returns with LIST_RETURN_PARAM or SHARE_RETURN_PARAM) and the step they
// were on opens again.
export const PENDING_LISTING_KEY = "gakumas-tools.pendingListing";
export const PENDING_SHARE_KEY = "gakumas-tools.pendingShare";
export const LIST_RETURN_PARAM = "list";
export const SHARE_RETURN_PARAM = "share";

// How long a kept run waits for the player to come back from signing in.
const MAX_AGE_MS = 30 * 60 * 1000;

function keep(key, storage, run, stageId, now) {
  try {
    storage.setItem(
      key,
      JSON.stringify({ run, stageId: String(stageId), at: now }),
    );
    return true;
  } catch {
    return false;
  }
}

function take(key, storage, stageId, now) {
  let kept;
  try {
    kept = JSON.parse(storage.getItem(key));
    storage.removeItem(key);
  } catch {
    return null;
  }
  if (!kept?.run?.id || kept.stageId !== String(stageId)) return null;
  if (!(now - kept.at >= 0 && now - kept.at <= MAX_AGE_MS)) return null;
  return kept.run;
}

/** Keeps the run for the stage, in storage (sessionStorage), before sign-in. */
export function keepPendingListing(storage, run, stageId, now = Date.now()) {
  return keep(PENDING_LISTING_KEY, storage, run, stageId, now);
}

/**
 * The kept run, if it's for this stage and not too old, once: it leaves
 * storage whatever it was. Null if there's none, it's for another stage, or
 * storage is blocked.
 */
export function takePendingListing(storage, stageId, now = Date.now()) {
  return take(PENDING_LISTING_KEY, storage, stageId, now);
}

/** As keepPendingListing, for a run being shared from the Share window. */
export function keepPendingShare(storage, run, stageId, now = Date.now()) {
  return keep(PENDING_SHARE_KEY, storage, run, stageId, now);
}

/** As takePendingListing, for a run being shared from the Share window. */
export function takePendingShare(storage, stageId, now = Date.now()) {
  return take(PENDING_SHARE_KEY, storage, stageId, now);
}

/** The URL to come back to after sign-in: this one, marked as a return. */
export function listReturnUrl(href) {
  return returnUrl(href, LIST_RETURN_PARAM);
}

/** As listReturnUrl, back to the Share window. */
export function shareReturnUrl(href) {
  return returnUrl(href, SHARE_RETURN_PARAM);
}

function returnUrl(href, param) {
  const url = new URL(href);
  // Only one kind of return at a time.
  url.searchParams.delete(LIST_RETURN_PARAM);
  url.searchParams.delete(SHARE_RETURN_PARAM);
  url.searchParams.set(param, "1");
  return `${url.pathname}${url.search}`;
}

/** Whether the page was opened coming back from either sign-in. */
export function isSignInReturn(searchParams) {
  return (
    searchParams?.get(LIST_RETURN_PARAM) == "1" ||
    searchParams?.get(SHARE_RETURN_PARAM) == "1"
  );
}
