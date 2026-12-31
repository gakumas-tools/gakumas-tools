import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canRankOnStage,
  moveToStage,
  RANK_MAX,
  rankCandidates,
  rankedRuns,
} from "../../../../gakumas-tools/utils/rankOnStage.js";

// 182 is a センス P-idol's card, 186 a ロジック one's.
const SENSE = 182;
const LOGIC = 186;

const loadout = (card, extra = {}) => ({
  stageId: 1,
  enterPercents: false,
  customStage: {},
  supportBonus: 0.04,
  params: [1000, 1000, 1000, 50],
  pItemIds: [0, 0, 0, 0],
  pDrinkIds: [0, 0, 0],
  pDrinkTurns: [0, 0, 0],
  skillCardIdGroups: [[card, 0, 0, 0, 0, 0]],
  customizationGroups: [[{}, {}, {}, {}, {}, {}]],
  ...extra,
});

const current = loadout(SENSE, { stageId: 42, enterPercents: true });

test("canRankOnStage takes one-idol stages only", () => {
  assert.equal(canRankOnStage({ id: 42, type: "contest", plan: "free" }), true);
  assert.equal(canRankOnStage({ id: 43, type: "linkContest" }), false);
  assert.equal(canRankOnStage({ id: 44, type: "contest", lesson: true }), false);
  assert.equal(canRankOnStage(null), false);
});

test("moveToStage keeps the cards and params and takes the open stage", () => {
  const from = loadout(LOGIC, {
    stageId: 7,
    pItemIds: [5, 6, 7, 8, 9, 0, 0],
    pDrinkIds: [1, 2, 0],
    startStamina: 20,
  });
  const moved = moveToStage(from, current);
  assert.equal(moved.stageId, 42);
  assert.equal(moved.enterPercents, true);
  assert.deepEqual(moved.params, from.params);
  assert.deepEqual(moved.skillCardIdGroups, from.skillCardIdGroups);
  // A produce exam's extra slots and drinks don't come along.
  assert.deepEqual(moved.pItemIds, [5, 6, 7, 8, 9]);
  assert.deepEqual(moved.pDrinkIds, [0, 0, 0]);
  assert.equal(moved.startStamina, null);
});

test("rankCandidates puts the open loadout first and each loadout once", () => {
  const a = { id: "a", name: "A", loadout: loadout(SENSE, { params: [1, 2, 3, 4] }) };
  const dupe = { id: "h1", loadout: { ...a.loadout, stageId: 9 } };
  const b = { id: "h2", loadout: loadout(SENSE, { params: [5, 6, 7, 8] }) };
  const sameAsCurrent = { id: "h3", loadout: { ...current, stageId: 3 } };
  const got = rankCandidates({
    current,
    saved: [a],
    history: [dupe, b, sameAsCurrent],
    stage: { id: 42, plan: "free" },
  });
  assert.deepEqual(got.map((c) => c.source), ["current", "saved", "history"]);
  assert.deepEqual(got.map((c) => c.run?.id ?? null), [null, "a", "h2"]);
  assert.ok(got.every((c) => c.loadout.stageId == 42));
});

test("rankCandidates leaves out another plan's loadouts and link runs", () => {
  const logic = { id: "l", loadout: loadout(LOGIC) };
  const link = {
    id: "k",
    loadout: loadout(SENSE, { params: [9, 9, 9, 9] }),
    linkLoadouts: [loadout(SENSE), loadout(SENSE), loadout(SENSE)],
  };
  const sense = rankCandidates({
    current,
    history: [logic, link],
    stage: { id: 42, plan: "sense" },
  });
  assert.deepEqual(sense.map((c) => c.source), ["current"]);
  const free = rankCandidates({
    current,
    history: [logic],
    stage: { id: 42, plan: "free" },
  });
  assert.equal(free.length, 2);
});

test("rankCandidates stops at RANK_MAX", () => {
  const history = Array.from({ length: RANK_MAX + 5 }, (_, i) => ({
    id: `h${i}`,
    loadout: loadout(SENSE, { params: [i, i, i, i] }),
  }));
  const got = rankCandidates({ current, history, stage: { id: 42, plan: "free" } });
  assert.equal(got.length, RANK_MAX);
});

test("rankedRuns sorts by mean and drops loadouts with no scores", () => {
  const candidates = rankCandidates({
    current,
    saved: [{ id: "s", name: "Mine", loadout: loadout(SENSE, { params: [2, 2, 2, 2] }) }],
    history: [
      { id: "h", loadout: loadout(SENSE, { params: [3, 3, 3, 3] }) },
      { id: "x", loadout: loadout(SENSE, { params: [4, 4, 4, 4] }) },
    ],
    stage: { id: 42, plan: "free" },
  });
  const rows = rankedRuns(candidates, [[100, 200], [500, 700], [300], []]);
  assert.deepEqual(rows.map((r) => r.id), ["rank-s", "rank-h", "rank-current"]);
  assert.equal(rows[0].name, "Mine");
  assert.equal(rows[0].source, "saved");
  assert.equal(rows[0].stats.mean, 600);
  assert.equal(rows[2].source, "current");
});
