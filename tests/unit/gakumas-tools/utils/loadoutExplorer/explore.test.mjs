import { test } from "node:test";
import assert from "node:assert/strict";
import { SkillCards, Stages } from "gakumas-data";
import { IdolConfig, IdolStageConfig, StageConfig } from "gakumas-engine";
import { loadSuite, loadoutFromQuery, silenceConsole } from "../../../../lib.mjs";
import { scoreLoadoutRuns } from "../../../../../gakumas-tools/simulator/index.js";
import {
  composeCandidates,
  composeLocks,
} from "../../../../../gakumas-tools/utils/loadoutExplorer/moves.js";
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

test("メモリー合成 (depth 1, keep every single): every pair is ranked, 500 runs each", async () => {
  const loadout = {
    stageId: 193,
    params: [2000, 800, 2700, 50],
    pItemIds: [75, 71, 82, 404],
    skillCardIdGroups: [
      [874, 131, 127, 297, 521, 778],
      [872, 617, 299, 305, 173, 181],
    ],
    customizationGroups: [
      [{}, {}, { 36: 1, 55: 1 }, {}, {}, {}],
      [{}, {}, {}, { 46: 1 }, {}, {}],
    ],
  };
  const candidates = composeCandidates({ cards: [{ id: 96 }, { id: 1 }, { id: 3 }] });
  const locks = composeLocks(loadout, 0);
  const calls = [];
  const result = await explore(loadout, candidates, {
    locks,
    depth: 1,
    keep: Infinity,
    // A loadout scores the sum of its first group's ids, the same every run.
    scoreBatch: async (ls, seed, runs) => {
      calls.push({ configs: ls.length, runs });
      return ls.map((l) => Array(runs).fill(l.skillCardIdGroups[0].reduce((a, b) => a + b, 0)));
    },
  });
  // 4 open slots (c0.1, c0.3, c0.4, c0.5) x 3 候補 = 12 pairs, each a single swap.
  assert.equal(result.singles, 12);
  const rows = result.rows.filter((r) => !r.current);
  assert.equal(rows.length, 12);
  assert.ok(rows.every((r) => r.config.length == 1));
  // Played once, in the final: no halving cut, no combinations.
  assert.deepEqual(calls, [{ configs: 13, runs: 500 }]);
  assert.equal(result.runs, 500);
});
