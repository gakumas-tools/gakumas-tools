import { Stages } from "gakumas-data";

// Which stages can have a listing of shared runs: a game stage's, never a
// custom one. Safe to use in the browser, unlike sharedRuns.js.
export function isListableStageId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

// How long a shared loadout stays listed after it was last opened
// (listSharedLoadouts). Here, not in shareOpens.js, so the browser can read it.
export const SHARED_LOADOUT_DAYS = 14;

// How many listed runs a stage's page shows, best first.
export const STAGE_RUNS_LIMIT = 20;

/**
 * Where a run with this median would sit among a stage's listed runs, which
 * come best first by their server-simulated median. index is the row it goes
 * before (after any run that scores the same or better); rank is index + 1.
 * When the list is full and every run beats it, it's somewhere below what's
 * shown, so rank is null and below is true.
 */
export function placeAmongRuns(runs, median, limit = STAGE_RUNS_LIMIT) {
  if (!Array.isArray(runs) || !Number.isFinite(median)) return null;
  let index = 0;
  for (const run of runs) {
    const theirs = run?.stats?.median;
    if (Number.isFinite(theirs) && theirs >= median) index++;
    else break;
  }
  const below = index === runs.length && runs.length >= limit;
  return { index, rank: below ? null : index + 1, below };
}

// A contest season's board: its stages side by side. Seasons are numbered in
// the game (シーズン56), so a stage's season is its own; pre-seasons have none
// and aren't on a board.
function contestStages() {
  return Stages.getAll().filter(
    (stage) =>
      stage.type == "contest" &&
      Number.isSafeInteger(stage.season) &&
      stage.season > 0,
  );
}

/** The contest seasons the game has had, newest first. */
export function contestSeasons() {
  return [...new Set(contestStages().map((stage) => stage.season))].sort(
    (a, b) => b - a,
  );
}

/** A season's contest stage ids, in stage order; [] if there's no such season. */
export function seasonStageIds(season) {
  return contestStages()
    .filter((stage) => stage.season === season)
    .sort((a, b) => a.stage - b.stage)
    .map((stage) => stage.id);
}

/** A season number from a query string, or null if it isn't one. */
export function parseSeason(value) {
  const season = Number(value);
  return Number.isSafeInteger(season) && season > 0 ? season : null;
}

/** The season whose board a contest stage is on, or null (pre-seasons, other stages). */
export function stageSeason(stageId) {
  const id = Number(stageId);
  return contestStages().find((stage) => Number(stage.id) === id)?.season ?? null;
}

/**
 * The newest contest season in the data and its stages in stage order, so a
 * player opening the site mid-season is one tap from its stages. Null if
 * there's no contest season.
 */
export function currentSeason() {
  const season = contestSeasons()[0];
  if (season == null) return null;
  const stages = seasonStageIds(season).map((id) => Stages.getById(id));
  return stages.length ? { season, stages } : null;
}
