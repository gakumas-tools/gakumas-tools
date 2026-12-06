import { test } from "node:test";
import assert from "node:assert/strict";
import {
  combineTotal,
  combineTurn,
  formatDelta,
  whenUsedDelta,
  runVariantUses,
} from "../../../../../gakumas-tools/components/SimulatorStats/helpers.js";

const score = (id, amount) => ({
  byEntity: {
    [`skillCard:${id}`]: {
      type: "skillCard",
      id,
      score: amount,
      scoreByType: { vocal: amount, dance: 0, visual: 0 },
    },
  },
});

const rows = (byCard) =>
  Object.values(byCard)
    .map(({ id, c, use, score }) => ({ id, c, use, score }))
    .sort((a, b) => JSON.stringify(a.c).localeCompare(JSON.stringify(b.c)));

test("a customized card's delayed-effect score stays on its row", () => {
  const c = { 1: 1 };
  // Turn 1: the customized card is used for 300. Turn 2: it isn't in
  // hand, and its delayed effect scores 700.
  const usage = [{ a: { id: 100, c, use: 1, draw: 1 } }, {}];
  const runUses = runVariantUses(usage);
  const perTurn = [
    { byCard: combineTurn(usage[0], score(100, 300), runUses) },
    { byCard: combineTurn(usage[1], score(100, 700), runUses) },
  ];
  assert.deepEqual(rows(combineTotal(perTurn)), [
    { id: 100, c, use: 1, score: 1000 },
  ]);
});

test("delayed-effect score is split by the variants' uses over the run", () => {
  const c = { 1: 1 };
  const usage = [
    {
      a: { id: 100, c, use: 3, draw: 3 },
      b: { id: 100, c: null, use: 1, draw: 2 },
    },
    {},
  ];
  const runUses = runVariantUses(usage);
  const total = combineTotal([
    { byCard: combineTurn(usage[0], {}, runUses) },
    { byCard: combineTurn(usage[1], score(100, 400), runUses) },
  ]);
  assert.deepEqual(rows(total), [
    { id: 100, c, use: 3, score: 300 },
    { id: 100, c: null, use: 1, score: 100 },
  ]);
});

test("a card that is never used still shows its score", () => {
  const byCard = combineTurn({}, score(100, 50), runVariantUses([{}]));
  assert.deepEqual(rows(byCard), [{ id: 100, c: null, use: 0, score: 50 }]);
});

test("a ++ card (its + card's id at level 2) keeps a row and its score apart from the + card", () => {
  const usage = [
    {
      a: { id: 87, c: null, use: 1, draw: 1 },
      b: { id: 87, c: null, level: 2, use: 2, draw: 2 },
    },
  ];
  const scoreTurn = {
    byEntity: {
      "skillCard:87": { type: "skillCard", id: 87, score: 100, scoreByType: { vocal: 100, dance: 0, visual: 0 } },
      "skillCard:87++": { type: "skillCard", id: 87, level: 2, score: 500, scoreByType: { vocal: 500, dance: 0, visual: 0 } },
    },
  };
  const runUses = runVariantUses(usage);
  const total = combineTotal([{ byCard: combineTurn(usage[0], scoreTurn, runUses) }]);
  const byLevel = Object.values(total)
    .map(({ id, level, use, score }) => ({ id, level, use, score }))
    .sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
  assert.deepEqual(byLevel, [
    { id: 87, level: undefined, use: 1, score: 100 },
    { id: 87, level: 2, use: 2, score: 500 },
  ]);
});

test("when used compares the mean score of runs that used a card with runs that didn't", () => {
  // 10 runs, total 1000; 4 used the card scoring 480 (mean 120), the other 6 scored 520 (mean 86.67).
  const d = whenUsedDelta({ runs: 4, runScore: 480 }, 10, 1000);
  assert.ok(Math.abs(d - (120 / (520 / 6) - 1)) < 1e-12);
  assert.equal(formatDelta(d), "+38.5%");
  assert.equal(formatDelta(whenUsedDelta({ runs: 5, runScore: 400 }, 10, 1000)), "-33.3%");
  // Used in every run, in none, or no scores: nothing to compare.
  assert.equal(whenUsedDelta({ runs: 10, runScore: 1000 }, 10, 1000), null);
  assert.equal(whenUsedDelta({ runs: 0, runScore: 0 }, 10, 1000), null);
  assert.equal(whenUsedDelta({ runs: 4, runScore: 480 }, 10, undefined), null);
  assert.equal(formatDelta(null), "—");
});
