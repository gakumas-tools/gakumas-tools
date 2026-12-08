import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatChance,
  targetChance,
} from "../../../../gakumas-tools/utils/targetChance.js";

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
