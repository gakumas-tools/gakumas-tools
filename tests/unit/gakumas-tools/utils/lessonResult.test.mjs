import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lessonGain,
  lessonResult,
  storedLessonResult,
} from "../../../../gakumas-tools/utils/lessonResult.js";

test("gain is score plus floor(score × %), as the game showed", () => {
  // The three captured lessons: 54 → 63, 41 → 47, 165 → 193 (a 17% stat
  // gives all three).
  assert.equal(lessonGain(54, 17), 63);
  assert.equal(lessonGain(41, 17), 47);
  assert.equal(lessonGain(165, 17), 193);
  // Two lessons that ended at PERFECT, Vi 17.0%: PERFECT 50 → +58 and
  // PERFECT 140 → +163.
  assert.equal(lessonGain(50, 17), 58);
  assert.equal(lessonGain(140, 17), 163);
  assert.equal(lessonGain(100, 16.7), 116);
  assert.equal(lessonGain(80, 0), 80);
  assert.equal(lessonGain(80), 80);
});

test("CLEAR and Perfect shares, turns played and mean gain", () => {
  const scores = [40, 80, 20, 80];
  const scoreStats = {
    numRuns: 4,
    turns: [
      { turnTypeCounts: { vocal: 4, dance: 0, visual: 0 } },
      { turnTypeCounts: { vocal: 4, dance: 0, visual: 0 } },
      { turnTypeCounts: { vocal: 2, dance: 0, visual: 0 } },
    ],
  };
  const stage = {
    clearScore: 40,
    perfectScore: 80,
    bonusPercent: 10,
    turnTypes: ["vocal", "vocal", "vocal"],
  };
  const r = lessonResult(scores, scoreStats, stage);
  assert.equal(r.clear.reached, 3);
  assert.equal(r.perfect.reached, 2);
  assert.equal(r.turnsUsed, 2.5);
  assert.equal(r.turnCount, 3);
  // 44 + 88 + 22 + 88
  assert.equal(r.gain, 60.5);
});

test("no lines: no shares; no runs: null", () => {
  const r = lessonResult([10], null, { turnTypes: ["dance"] });
  assert.equal(r.clear, null);
  assert.equal(r.perfect, null);
  assert.equal(r.turnsUsed, null);
  assert.equal(lessonResult([], null, {}), null);
});

test("a stored readout round-trips, and junk in a shared copy is dropped", () => {
  const stage = { clearScore: 100, perfectScore: 200, bonusPercent: 17, turnTypes: ["vocal", "vocal"] };
  const result = lessonResult([100, 200, 50, 200], null, stage);
  const stored = JSON.parse(JSON.stringify(result));
  assert.deepEqual(storedLessonResult(stored), result);
  assert.equal(result.bonusPercent, 17);

  assert.equal(storedLessonResult(null), null);
  assert.equal(storedLessonResult({ gain: "x" }), null);
  assert.deepEqual(
    storedLessonResult({ gain: 10, clear: { reached: "1", runs: 2, rate: 0.5 }, turnsUsed: "9" }),
    { clear: null, perfect: null, turnsUsed: null, turnCount: null, gain: 10, bonusPercent: 0 },
  );
});
