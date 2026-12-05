import { test } from "node:test";
import assert from "node:assert/strict";
import { SkillCards, Stages } from "gakumas-data";
import { IdolConfig, IdolStageConfig, StageConfig } from "gakumas-engine";
import { loadSuite, loadoutFromQuery, silenceConsole } from "../../../../lib.mjs";
import { scoreLoadoutRuns } from "../../../../../gakumas-tools/simulator/index.js";
import {
  bestOfEach,
  explore,
  finalRuns,
} from "../../../../../gakumas-tools/utils/loadoutExplorer/explore.js";

function scorerFor(loadout) {
  const stage = new StageConfig(Stages.getById(loadout.stageId));
  // One loadout at a time, as a worker plays them: the engine has one random
  // stream, so loadouts played together would draw from each other's seeds.
  return async (loadouts, seed, runs) => {
    const scores = [];
    for (const l of loadouts) {
      scores.push(
        await scoreLoadoutRuns(
          new IdolStageConfig(new IdolConfig(l), stage, l.enterPercents),
          null,
          "HeuristicStrategy",
          { seed, from: 0, count: runs },
        ),
      );
    }
    return scores;
  };
}

// Suite loadouts and a card in each deck whose + version is a candidate,
// beside two basic cards. The + version must be in the top row.
const CASES = [
  ["seed1-003", 276],
  ["seed1-005", 154],
  ["seed1-006", 38],
];

for (const [id, baseId] of CASES) {
  test(`the + version of a deck card ranks first (${id})`, async () => {
    const entry = loadSuite().find((e) => e.id == id);
    const loadout = loadoutFromQuery(entry.query);
    assert.ok(loadout.skillCardIdGroups.flat().includes(baseId));
    const plus = SkillCards.getById(baseId + 1);
    assert.equal(plus.name, SkillCards.getById(baseId).name + "+");
    const restore = silenceConsole();
    try {
      const result = await explore(
        loadout,
        { cards: [{ id: plus.id }, { id: 1 }, { id: 3 }], pItemIds: [] },
        { scoreBatch: scorerFor(loadout), budgetSeconds: 1e6 },
      );
      const [top] = result.rows;
      assert.ok(top.config.some((m) => m.id == plus.id), JSON.stringify(top.config));
      assert.ok(top.delta > 0);
    } finally {
      restore();
    }
  });
}

test("no legal swap gives no rows and plays nothing", async () => {
  const loadout = {
    stageId: 1,
    params: [100, 100, 100, 30],
    pItemIds: [0],
    skillCardIdGroups: [[1]],
    customizationGroups: [[{}]],
  };
  const result = await explore(loadout, { cards: [{ id: 1 }], pItemIds: [] }, {
    scoreBatch: () => assert.fail("played"),
  });
  assert.deepEqual(result, { singles: 0, rows: [] });
});

test("a cancelled search returns null", async () => {
  const loadout = loadoutFromQuery(loadSuite()[2].query);
  let calls = 0;
  const result = await explore(
    loadout,
    { cards: [{ id: 277 }, { id: 1 }, { id: 3 }], pItemIds: [] },
    {
      scoreBatch: async (ls, seed, runs) => {
        calls++;
        return ls.map(() => Array(runs).fill(0));
      },
      isCancelled: () => calls > 0,
    },
  );
  assert.equal(result, null);
});

test("the final rung's runs fit the time left, within 500..2000", () => {
  assert.equal(finalRuns(6000, 10, 6), 2000);
  assert.equal(finalRuns(600, 10, 6), 1000);
  assert.equal(finalRuns(100, 1, 6), 500);
});

test("bestOfEach keeps each candidate at its first (best) slot", () => {
  const moves = [
    { slot: "c0.1", id: 762, customizations: {} },
    { slot: "c1.0", id: 762, customizations: {} },
    { slot: "c0.4", id: 762, customizations: { 21: 1 } },
    { slot: "i1", id: 762 },
    { slot: "i2", id: 762 },
    { slot: "c0.2", id: 293, customizations: {} },
  ];
  assert.deepEqual(bestOfEach(moves).map((m) => m.slot), ["c0.1", "c0.4", "i1", "c0.2"]);
});
