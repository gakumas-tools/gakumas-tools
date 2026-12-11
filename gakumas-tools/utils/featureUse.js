// Weekly counts of steps players take on the site, to see where a flow loses
// them. Counts only: no ids, no pseudonyms, nothing about who.
export const FEATURE_USE = "featureUse";

// The steps of sharing a rehearsal comparison, then of adding a tier list to
// the community tier list (goal: more shared) and the share dialog's other
// ways out (link, image, X), then of sending feedback,
// each in order; then the loadout explorer's searches and what was applied
// from them: swaps (and candidates added from saved memories or the whole
// plan), then pairs of saved memories; then Manual play started, and a pick
// of the simulator's shown in it (move advice); then the simulator opened from
// a P-idol's or stage's page (a link with from=dex), and run after that; then
// listing a run on its stage's page from under the result: List pressed,
// sign-in from it, and listed; then the simulator's sharing: its URL button,
// Share opened, the loadout link copied (or a result's), image saved, posted
// to X, and for the result: its part shown signed out or signed in, sign-in
// from it, and its link made; then the
// pages for players: a P-idol's page opened, the H.I.F top 100 opened, and a
// P-idol picked from the home page's newest, then a tap in the home page's
// current contest season, and a tap on a stage or P-idol page's most used
// list; then the times a player met a failure: the site's error page shown,
// and a simulation that failed (its "simulation failed" message).
export const FEATURE_EVENTS = [
  "rehearsalTabOpened",
  "rehearsalResultsAdded",
  "rehearsalCellPicked",
  "rehearsalShared",
  "tierListEdited",
  "tierCommunityOpened",
  "tierShareOpened",
  "tierPublishSignIn",
  "tierPublished",
  "tierLinkCopied",
  "tierImageDownloaded",
  "tierSharedToX",
  "feedbackOpened",
  "feedbackSignIn",
  "feedbackSent",
  "explorerRun",
  "explorerApplied",
  "explorerMemoryCandidates",
  "explorerPlanCandidates",
  "manualPlayStarted",
  "manualSuggestionsShown",
  "manualPlayUndo",
  "dexSimulatorOpened",
  "dexSimulatorRun",
  "stageListStarted",
  "stageListSignIn",
  "stageListed",
  "simulatorUrlCopied",
  "simulatorShareOpened",
  "shareLinkCopied",
  "shareImageSaved",
  "shareToX",
  "shareResultSignedOut",
  "shareResultShown",
  "shareResultSignIn",
  "shareResultMade",
  "pIdolPageOpened",
  "hifTop100Opened",
  "homeNewestClicked",
  "homeSeasonClicked",
  "stageUsageClicked",
  "pIdolUsageClicked",
  "entityUsageClicked",
  "errorPageShown",
  "simulationFailed",
];

// Counted once a month per browser (utils/countUse.js countMonthly), so each
// month's count is how many browsers did it: overall use, still with no ids.
// simulatorUserReturning: those of them that also ran it the month before.
// simulatorStage<Type> (and its Returning): those that ran it on a stage of
// that type, so a month's counts say which kinds of stage players simulate.
export const SIMULATOR_STAGE_TYPES = [
  "contest",
  "linkContest",
  "idolRoad",
  "produceExam",
  "event",
  "custom",
];

const stageEvent = (type) =>
  `simulatorStage${type[0].toUpperCase()}${type.slice(1)}`;

export const MONTHLY_EVENTS = [
  "simulatorUser",
  "simulatorUserReturning",
  ...SIMULATOR_STAGE_TYPES.flatMap((type) => [
    stageEvent(type),
    `${stageEvent(type)}Returning`,
  ]),
];

/** The monthly event for running the simulator on a stage of `type`
 * ("idolRoad" → "simulatorStageIdolRoad"), or null for a type not counted. */
export function simulatorStageEvent(type) {
  return SIMULATOR_STAGE_TYPES.includes(type) ? stageEvent(type) : null;
}

/** The calendar month of a date (UTC), as "2026-11". */
export function utcMonth(date) {
  return date.toISOString().slice(0, 7);
}

/** The ISO week of a date, as "2026-W48". */
export function isoWeek(date) {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  // Thursday of this week decides its year.
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** The update that counts one event in its week (a monthly event in its
 * month), or null for an unknown event. */
export function featureUseWrite(event, now) {
  if (MONTHLY_EVENTS.includes(event)) {
    const month = utcMonth(now);
    return {
      filter: { _id: `${month}:${event}` },
      update: { $inc: { n: 1 }, $setOnInsert: { month, event } },
    };
  }
  if (!FEATURE_EVENTS.includes(event)) return null;
  const week = isoWeek(now);
  return {
    filter: { _id: `${week}:${event}` },
    update: { $inc: { n: 1 }, $setOnInsert: { week, event } },
  };
}
