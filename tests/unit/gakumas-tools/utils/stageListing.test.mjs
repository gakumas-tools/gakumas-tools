import { test } from "node:test";
import assert from "node:assert/strict";
import { Stages } from "gakumas-data";
import {
  STAGE_RUNS_LIMIT,
  contestSeasons,
  currentSeason,
  parseSeason,
  placeAmongRuns,
  seasonStageIds,
  stageSeason,
} from "../../../../gakumas-tools/utils/stageListing";

const runs = (...medians) => medians.map((median) => ({ stats: { median } }));

test("placeAmongRuns puts a run after every listed run that scores the same or better", () => {
  assert.deepEqual(placeAmongRuns(runs(9000, 8000, 7000), 8500), {
    index: 1,
    rank: 2,
    below: false,
  });
  assert.deepEqual(placeAmongRuns(runs(9000, 8000, 7000), 8000), {
    index: 2,
    rank: 3,
    below: false,
  });
  assert.deepEqual(placeAmongRuns(runs(9000, 8000), 9500).rank, 1);
});

test("placeAmongRuns ranks last on a short list, and below a full one", () => {
  assert.deepEqual(placeAmongRuns(runs(9000, 8000), 100), {
    index: 2,
    rank: 3,
    below: false,
  });
  const full = runs(...Array.from({ length: STAGE_RUNS_LIMIT }, (_, i) => 9000 - i));
  assert.deepEqual(placeAmongRuns(full, 100), {
    index: STAGE_RUNS_LIMIT,
    rank: null,
    below: true,
  });
  assert.equal(placeAmongRuns(full, 8990.5).rank, 11);
});

test("placeAmongRuns stops at runs with no stats, which the stage lists last", () => {
  const list = [...runs(9000), { stats: null }, {}];
  assert.equal(placeAmongRuns(list, 100).index, 1);
  assert.equal(placeAmongRuns([], 100).rank, 1);
});

test("placeAmongRuns places nothing without a list or a median", () => {
  assert.equal(placeAmongRuns(null, 100), null);
  assert.equal(placeAmongRuns(runs(9000), null), null);
  assert.equal(placeAmongRuns(runs(9000), NaN), null);
});

test("placeAmongRuns ranks by median, as the stage lists runs, not by mean", () => {
  // A run with a higher mean but a lower median sits below yours.
  const listed = [
    { stats: { mean: 900, median: 1000 } },
    { stats: { mean: 2000, median: 700 } },
  ];
  assert.deepEqual(placeAmongRuns(listed, 800), {
    index: 1,
    rank: 2,
    below: false,
  });
});

test("a contest season's board has its three stages, in stage order", () => {
  assert.deepEqual(seasonStageIds(56), [193, 194, 195]);
  assert.deepEqual(seasonStageIds(1), [1, 2, 3]);
  assert.deepEqual(seasonStageIds(0), []);
  assert.deepEqual(seasonStageIds(99999), []);
});

test("contest seasons come newest first, each once, and only numbered ones", () => {
  const seasons = contestSeasons();
  const newest = Math.max(
    ...Stages.getAll()
      .filter((stage) => stage.type == "contest" && stage.season > 0)
      .map((stage) => stage.season),
  );
  assert.ok(newest >= 56);
  assert.equal(seasons[0], newest);
  assert.equal(seasons.at(-1), 1);
  assert.equal(new Set(seasons).size, seasons.length);
  assert.ok(seasons.every((season) => Number.isSafeInteger(season) && season > 0));
});

test("parseSeason reads a season from a query string", () => {
  assert.equal(parseSeason("56"), 56);
  for (const bad of [null, "", "0", "-1", "5.5", "x"]) assert.equal(parseSeason(bad), null);
});

test("stageSeason: a contest stage's season, null otherwise", () => {
  for (const season of contestSeasons().slice(0, 3)) {
    for (const id of seasonStageIds(season)) {
      assert.equal(stageSeason(id), season);
      assert.equal(stageSeason(String(id)), season);
    }
  }
  const other = Stages.getAll().find((stage) => stage.type != "contest");
  assert.equal(stageSeason(other.id), null);
  assert.equal(stageSeason("nope"), null);
});

test("currentSeason is the newest contest season with its stages in order", () => {
  const current = currentSeason();
  assert.ok(current);
  assert.equal(current.season, contestSeasons()[0]);
  assert.deepEqual(
    current.stages.map((stage) => stage.id),
    seasonStageIds(current.season)
  );
  for (const stage of current.stages) {
    assert.equal(stage.type, "contest");
    assert.equal(stageSeason(stage.id), current.season);
  }
});
