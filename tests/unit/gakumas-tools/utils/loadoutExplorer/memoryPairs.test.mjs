import { test } from "node:test";
import assert from "node:assert/strict";
import { Stages } from "gakumas-data";
import { IdolConfig, IdolStageConfig, StageConfig } from "gakumas-engine";
import { loadSuite, loadoutFromQuery, silenceConsole } from "../../../../lib.mjs";
import { scoreLoadoutRuns } from "../../../../../gakumas-tools/simulator/index.js";
import { setMemorySlot } from "../../../../../gakumas-tools/utils/memorySlots.js";
import { loadoutIdentity } from "../../../../../gakumas-tools/utils/loadoutExplorer/moves.js";
import {
  exploreMemoryPairs,
  memoryPairs,
  pairLoadout,
  subMultiplier,
} from "../../../../../gakumas-tools/utils/loadoutExplorer/memoryPairs.js";

const LOADOUT = {
  stageId: 1,
  params: [5, 5, 5, 5],
  pItemIds: [9],
  skillCardIdGroups: [[1], [3]],
  customizationGroups: [[{}], [{}]],
};

const memory = (id, pIdolId, params, extra = {}) => ({
  _id: id,
  pIdolId,
  params,
  pItemIds: [],
  skillCardIds: [],
  customizations: [],
  ...extra,
});

test("a pair plays as the two memories set in turn in the simulator", () => {
  const main = memory("a", 1, [1000, 900, 801, 40], {
    pItemIds: [12],
    skillCardIds: [5, 0, 7],
    customizations: [{}, {}, { e1: 1 }],
  });
  const sub = memory("b", 2, [1503, 1400, 1300, 55], { pItemIds: [13] });
  const pair = pairLoadout(LOADOUT, main, sub, 0.2);
  let state = { params: LOADOUT.params, slots: [null, null] };
  state = setMemorySlot(state, 0, main.params, 1);
  state = setMemorySlot(state, 1, sub.params, 0.2);
  assert.deepEqual(pair.params, state.params);
  assert.deepEqual(pair.params, [1300, 1180, 1061, 51]);
  assert.deepEqual(pair.pItemIds, [12]);
  assert.deepEqual(pair.skillCardIdGroups, [[5, 0, 7, 0, 0, 0], [0, 0, 0, 0, 0, 0]]);
  assert.deepEqual(pair.customizationGroups[0][2], { e1: 1 });
  assert.equal(pair.stageId, 1);
});

test("the sub counts at 20% except in a link contest", () => {
  assert.equal(subMultiplier({ type: "contest" }), 0.2);
  assert.equal(subMultiplier({ type: "linkContest" }), 1);
});

test("pairs are two different memories of one plan", () => {
  // P-idols 1, 2 are sense; 3, 5 logic.
  const ms = [memory("s1", 1, []), memory("s2", 2, []), memory("l1", 3, []), memory("l2", 5, []), memory("x", null, [])];
  const ids = (pairs) => pairs.map(({ main, sub }) => main._id + sub._id).sort();
  assert.deepEqual(ids(memoryPairs(ms, "sense")), ["s1s2", "s2s1"]);
  assert.deepEqual(ids(memoryPairs(ms, "free")), ["l1l2", "l2l1", "s1s2", "s2s1"]);
});

test("halving finds the planted best pair", async () => {
  // A scorer that reads the loadout's vocal param, with noise shared by seed.
  const ms = [300, 900, 500, 1000, 200, 700, 100, 400].map((v, i) =>
    memory(`m${i}`, 1, [v, 0, 0, 0]),
  );
  const noise = (seed) => ((seed * 2654435761) % 1000) - 500;
  const scoreBatch = async (loadouts, seed, runs) =>
    loadouts.map((l) =>
      Array.from({ length: runs }, (_, r) => l.params[0] + noise(seed + r)),
    );
  const result = await exploreMemoryPairs(LOADOUT, ms, { type: "contest", plan: "sense" }, { scoreBatch });
  assert.equal(result.pairs, 56);
  const [top] = result.rows;
  assert.equal(top.config.main._id, "m3");
  assert.equal(top.config.sub._id, "m1");
  assert.ok(top.better);
});

test("on suite loadout seed1-003, the memory with a + card is in the best pair", async () => {
  const loadout = loadoutFromQuery(loadSuite().find((e) => e.id == "seed1-003").query);
  const { pIdolId } = loadoutIdentity(loadout);
  const stage = Stages.getById(loadout.stageId);
  const fromGroup = (id, g, swap) => {
    const skillCardIds = loadout.skillCardIdGroups[g].map((c) => (c == swap?.[0] ? swap[1] : c));
    return memory(id, pIdolId, loadout.params, {
      pItemIds: loadout.pItemIds,
      skillCardIds,
      customizations: loadout.customizationGroups[g],
    });
  };
  const ms = [fromGroup("g0", 0), fromGroup("g1", 1), fromGroup("g0plus", 0, [276, 277])];
  const stageConfig = new StageConfig(stage);
  // One loadout at a time, as a worker plays them: the engine has one random
  // stream, so loadouts played together would draw from each other's seeds.
  const scoreBatch = async (loadouts, seed, runs) => {
    const scores = [];
    for (const l of loadouts) {
      scores.push(await scoreLoadoutRuns(new IdolStageConfig(new IdolConfig(l), stageConfig, false), null, "HeuristicStrategy", { seed, from: 0, count: runs }));
    }
    return scores;
  };
  const restore = silenceConsole();
  try {
    const result = await exploreMemoryPairs(loadout, ms, stage, { scoreBatch, budgetSeconds: 1e6 });
    assert.equal(result.pairs, 6);
    const [top] = result.rows;
    assert.ok([top.config.main._id, top.config.sub._id].includes("g0plus"), JSON.stringify([top.config.main._id, top.config.sub._id]));
  } finally {
    restore();
  }
});

test("no pair of the stage's plan gives no rows and plays nothing", async () => {
  const result = await exploreMemoryPairs(LOADOUT, [memory("a", 3, [])], { type: "contest", plan: "sense" }, {
    scoreBatch: () => assert.fail("played"),
  });
  assert.deepEqual(result, { pairs: 0, rows: [] });
});
