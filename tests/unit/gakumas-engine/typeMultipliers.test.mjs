import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateTypeMultipliers } from "gakumas-engine";

// Score bonus % read from the in-game contest formation panel, season 55
// (ver 3.5.0, 2026-11-04), support bonus +0.11%. A rehearsal's 詳細ログ shows
// the same % and scores with them.
const SUPPORT_BONUS = 0.0011;
const STAGES = {
  1: { type: "contest", season: 55, criteria: { vocal: 0.35, dance: 0.2, visual: 0.45 } },
  2: { type: "contest", season: 55, criteria: { vocal: 0.45, dance: 0.2, visual: 0.35 } },
  3: { type: "contest", season: 55, criteria: { vocal: 0.2, dance: 0.45, visual: 0.35 } },
};

function percents(stage, [vocal, dance, visual]) {
  const m = calculateTypeMultipliers({ vocal, dance, visual }, STAGES[stage], SUPPORT_BONUS);
  return [m.vocal, m.dance, m.visual].map((x) => Math.round(x * 100));
}

test("season 55 bonus is the full curve when every param meets 900 × its criterion", () => {
  assert.deepEqual(percents(1, [343, 434, 499]), [462, 362, 775]);
  assert.deepEqual(percents(1, [894, 363, 405]), [1041, 319, 648]);
});

test("season 55 bonus shrinks for each param below 900 × its criterion", () => {
  // one param short (visual 327 < 405)
  assert.deepEqual(percents(1, [724, 378, 327]), [765, 299, 487]);
  // one short, dance over 900 (predicted before reading the game)
  assert.deepEqual(percents(1, [281, 990, 367]), [330, 554, 485]);
  // two short (vocal 225 < 315, visual 300 < 405)
  assert.deepEqual(percents(1, [225, 834, 300]), [272, 463, 394]);
  // stage 2: vocal 237 < 405
  assert.deepEqual(percents(2, [237, 589, 560]), [370, 398, 595]);
  // stage 3: dance 200 < 405
  assert.deepEqual(percents(3, [300, 200, 400]), [250, 324, 448]);
  // stage 3, all three short: the rehearsal's default memory 学園生活 雨夜燕
  // (2026-11-05, predicted before reading the game)
  assert.deepEqual(percents(3, [100, 100, 100]), [127, 158, 146]);
});

// Season 58 stages 2 and 3 (criteria Vo 20% / Da 45% / Vi 35%), ver 3.7.3,
// read on the contest formation panel on 2026-12-27.
const S58 = { type: "contest", season: 58, criteria: { vocal: 0.2, dance: 0.45, visual: 0.35 } };
function percents58(params, bonus) {
  const [vocal, dance, visual] = params;
  const m = calculateTypeMultipliers({ vocal, dance, visual }, S58, bonus);
  return [m.vocal, m.dance, m.visual].map((x) => Math.round(x * 100));
}

test("season 58: a whole-number param × 3 × criterion rounds 1 higher", () => {
  assert.deepEqual(percents58([886, 743, 1247], 0.003), [634, 1108, 1353]);
  assert.deepEqual(percents58([535, 760, 1645], 0.003), [424, 1131, 1667]);
  assert.deepEqual(percents58([585, 580, 1175], 0.003), [454, 887, 1290]);
  assert.deepEqual(percents58([910, 747, 511], 0.003), [647, 1113, 639]);
  assert.deepEqual(percents58([671, 876, 728], 0.003), [505, 1287, 868]);
  assert.deepEqual(percents58([655, 3273, 3297], 0.1896), [588, 3473, 2734]);
});
