import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chanceFromStats,
  formatChance,
  targetChance,
} from "../../../../gakumas-tools/utils/targetChance.js";
import { summarizeScores } from "../../../../gakumas-tools/utils/simulationRun.js";

test("counts runs at or above the target", () => {
  assert.deepEqual(targetChance([100, 200, 300, 400], 200), {
    reached: 3,
    runs: 4,
    rate: 0.75,
  });
});

test("no target or no runs gives null", () => {
  assert.equal(targetChance([100], null), null);
  assert.equal(targetChance([100], 0), null);
  assert.equal(targetChance([100], NaN), null);
  assert.equal(targetChance([], 100), null);
  assert.equal(targetChance(undefined, 100), null);
});

test("formats a rate without rounding to 0% or 100%", () => {
  assert.equal(formatChance(0), "0%");
  assert.equal(formatChance(1), "100%");
  assert.equal(formatChance(0.75), "75.0%");
  assert.equal(formatChance(0.0001), "0.1%");
  assert.equal(formatChance(0.9999), "99.9%");
});

function spread(n, seed = 7) {
  // a skewed, repeatable spread of scores
  let x = seed;
  return Array.from({ length: n }, () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    const u = x / 2147483648;
    return Math.round(500 + 4000 * u * u);
  });
}

test("a run's stored summary gives the chance within a point of its scores", () => {
  const scores = spread(4000);
  const stats = summarizeScores(scores);
  for (const target of [600, 1000, 1700, 2500, 3600, 4400]) {
    const exact = targetChance(scores, target).rate;
    assert.ok(
      Math.abs(chanceFromStats(stats, target) - exact) < 0.01,
      `percentiles at ${target}`,
    );
    const old = { ...stats, percentiles: undefined };
    assert.ok(
      Math.abs(chanceFromStats(old, target) - exact) < 0.03,
      `histogram at ${target}`,
    );
  }
});

test("stored summary edges", () => {
  const stats = summarizeScores([100, 200, 300]);
  assert.equal(chanceFromStats(stats, 50), 1);
  assert.equal(chanceFromStats(stats, 100), 1);
  assert.equal(chanceFromStats(stats, 301), 0);
  assert.equal(chanceFromStats(stats, null), null);
  assert.equal(chanceFromStats(null, 100), null);
  assert.equal(chanceFromStats({ mean: 5 }, 3), null);
});
