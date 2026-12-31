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
// and a simulation that failed (its "simulation failed" message); with the
// error page, which part of the site it was shown on, and whether the page's
// code failed to load (a chunk gone after a deploy) rather than failed to run;
// then a page a browser machine-translated, and the note pointing at the page
// in that language: shown, followed, dismissed; then the site installed to a
// home screen (the browser's appinstalled).
// The parts of the site an error page is counted under, by the path's first
// segment after the locale; anything else counts as Other.
const ERROR_SECTIONS = {
  "": "Home",
  simulator: "Simulator",
  dex: "Dex",
  "hif-top100": "Dex",
  rehearsal: "Rehearsal",
  memories: "Memories",
  calculator: "Calculator",
  "lesson-calculator": "Calculator",
  "memory-calculator": "Calculator",
  "produce-rank-calculator": "Calculator",
  s: "Shared",
  shared: "Shared",
};
const LOCALES = ["en", "ja", "zh-Hans", "ko", "es"];

function errorPageSections() {
  return [...new Set([...Object.values(ERROR_SECTIONS), "Other"])].map(
    (section) => `errorPage${section}`,
  );
}

// How a browser first came to the simulator, kept once in this browser:
// a shared link, a P-idol's or stage's page (from=dex), or neither. A browser
// that had already run the simulator before this was counted is "earlier".
export const SIMULATOR_ENTRIES = ["shared", "dex", "plain", "earlier"];

// Counted once a week per browser (utils/countUse.js countWeekly), split by
// how the browser first came (SIMULATOR_ENTRIES): Visitor when it opens the
// simulator, User when it runs it, each with Returning when the browser was
// counted the week before too. So a week's Returning over the last week's
// count is how many came back, by how they first came.
export const WEEKLY_SIMULATOR_KINDS = ["Visitor", "User"];

const capital = (s) => s[0].toUpperCase() + s.slice(1);

/** The weekly event for `kind` ("Visitor", "User") and a browser's first
 * entry ("shared" → "simulatorWeekVisitorShared"), or null for unknown. */
export function weeklySimulatorEvent(kind, entry) {
  if (!WEEKLY_SIMULATOR_KINDS.includes(kind)) return null;
  if (!SIMULATOR_ENTRIES.includes(entry)) return null;
  return `simulatorWeek${kind}${capital(entry)}`;
}

function weeklySimulatorEvents() {
  return WEEKLY_SIMULATOR_KINDS.flatMap((kind) =>
    SIMULATOR_ENTRIES.flatMap((entry) => {
      const event = weeklySimulatorEvent(kind, entry);
      return [event, `${event}Returning`];
    }),
  );
}

/** Whether an error is the page's code failing to load (a chunk or module
 * gone, as after a deploy) rather than the code failing as it ran. */
export function isChunkLoadError(error) {
  const text = `${error?.name || ""} ${error?.message || ""}`;
  return /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed/i.test(
    text,
  );
}

/** The events to count when the error page is shown at `pathname` for
 * `error`: that it was shown, where, and whether the code failed to load. */
export function errorPageEvents(pathname, error) {
  const segments = String(pathname || "/")
    .split("/")
    .filter(Boolean);
  if (LOCALES.includes(segments[0])) segments.shift();
  const section = Object.hasOwn(ERROR_SECTIONS, segments[0] || "")
    ? ERROR_SECTIONS[segments[0] || ""]
    : "Other";
  return [
    "errorPageShown",
    `errorPage${section}`,
    ...(isChunkLoadError(error) ? ["errorPageChunk"] : []),
  ];
}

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
  "rankOnStageOpened",
  "rankOnStageRun",
  "rankOnStageLoaded",
  "manualPlayStarted",
  "manualSuggestionsShown",
  "manualPlayUndo",
  "dexSimulatorOpened",
  "dexSimulatorRun",
  "sharedAutoRun",
  "sharedLoadoutOpened",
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
  "whatsNewShown",
  "whatsNewClicked",
  "whatsNewDismissed",
  "homeSeasonClicked",
  "stageUsageClicked",
  "pIdolUsageClicked",
  "entityUsageClicked",
  "errorPageShown",
  "simulationFailed",
  ...errorPageSections(),
  "errorPageChunk",
  "pageTranslated",
  "translatedNoticeShown",
  "translatedNoticeClicked",
  "translatedNoticeDismissed",
  "appInstalled",
  ...weeklySimulatorEvents(),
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

// siteVisitor: browsers that opened any page of the site in the month;
// siteVisitor<Section>: those that opened a page of that part of the site;
// siteVisitorLocale<Locale>: those that opened a page in that language. Each
// with its Returning, so every tool's month-to-month return can be read
// beside the simulator's. siteVisitorInstalled: those that opened it from a
// home screen, as an installed app (utils/appManifest.js), and its Returning
// says whether installed players come back.
// The parts of the site a visit counts under: a path's first segments after
// the locale, the longest match first; anything else counts as Other.
const VISIT_SECTIONS = [
  ["", "Home"],
  ["simulator", "Simulator"],
  ["dex/tier-list", "TierList"],
  ["dex/reference", "DexReference"],
  ["dex/new", "DexNew"],
  ["dex", "Dex"],
  ["hif-top100", "HifTop100"],
  ["rehearsal", "Rehearsal"],
  ["memories", "Memories"],
  ["calculator", "Calculator"],
  ["lesson-calculator", "Calculator"],
  ["memory-calculator", "Calculator"],
  ["produce-rank-calculator", "Calculator"],
  ["s", "Shared"],
  ["shared", "Shared"],
];
const VISIT_LOCALES = { en: "En", ja: "Ja", "zh-Hans": "ZhHans", ko: "Ko", es: "Es" };

function visitBaseEvents() {
  return [
    "siteVisitor",
    ...new Set([
      ...VISIT_SECTIONS.map(([, section]) => `siteVisitor${section}`),
      "siteVisitorOther",
    ]),
    ...Object.values(VISIT_LOCALES).map((l) => `siteVisitorLocale${l}`),
    "siteVisitorInstalled",
  ];
}

/** The monthly events for opening `pathname` in `locale`: the site, its
 * section, and its language. The default locale's paths have no prefix. */
export function siteVisitEvents(pathname, locale) {
  const segments = String(pathname || "/")
    .split("/")
    .filter(Boolean);
  if (Object.hasOwn(VISIT_LOCALES, segments[0])) segments.shift();
  const path = segments.join("/");
  const match = VISIT_SECTIONS.filter(
    ([prefix]) =>
      prefix === ""
        ? path === ""
        : path === prefix || path.startsWith(`${prefix}/`),
  ).sort((a, b) => b[0].length - a[0].length)[0];
  const events = ["siteVisitor", `siteVisitor${match ? match[1] : "Other"}`];
  if (Object.hasOwn(VISIT_LOCALES, locale))
    events.push(`siteVisitorLocale${VISIT_LOCALES[locale]}`);
  return events;
}

export const MONTHLY_EVENTS = [
  "simulatorUser",
  "simulatorUserReturning",
  ...SIMULATOR_STAGE_TYPES.flatMap((type) => [
    stageEvent(type),
    `${stageEvent(type)}Returning`,
  ]),
  ...visitBaseEvents().flatMap((event) => [event, `${event}Returning`]),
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
