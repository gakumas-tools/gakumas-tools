import { test } from "node:test";
import assert from "node:assert/strict";
import { FULL_POWER_EFFECTS, S } from "gakumas-engine";
import { createEngine, parseActions } from "../helpers.mjs";

// UNVERIFIED: 全力値増加量追加 and 全力変更不可 (【ガラクタロード】紫雲清夏's
// 踏み出した輝き+) are read off the announcement; a capture decides them.

test("全力値増加量追加 adds to each gain before 全力値増加量増加", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  engine.executor.executeActions(
    state,
    parseActions("setFullPowerChargeAdditionBuff(5,2); setFullPowerChargeBuff(0.5,2)"),
    null,
  );
  engine.executor.executeActions(state, parseActions("fullPowerCharge+=2"), null);
  assert.equal(state[S.fullPowerCharge], 11); // (2 + 5) × 1.5 = 10.5, rounded up
  assert.equal(state[S.cumulativeFullPowerCharge], 11);
});

test("全力値増加量追加 leaves decreases alone", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.fullPowerCharge] = 10;
  engine.executor.executeActions(state, parseActions("setFullPowerChargeAdditionBuff(5,2)"), null);
  engine.executor.executeActions(state, parseActions("fullPowerCharge-=2"), null);
  assert.equal(state[S.fullPowerCharge], 8);
});

test("全力値増加量追加 wears off after its turns", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  engine.executor.executeActions(state, parseActions("setFullPowerChargeAdditionBuff(5,2)"), null);
  engine.buffManager.decrementBuffTurns(state);
  engine.buffManager.decrementBuffTurns(state);
  engine.buffManager.decrementBuffTurns(state);
  assert.equal(state[S.fullPowerChargeAdditionBuffs].length, 0);
});

test("全力変更不可 blocks becoming 全力 but not other stances", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  engine.executor.executeActions(state, parseActions("lockFullPowerTurns+=2"), null);
  engine.buffManager.setStance(state, "fullPower");
  assert.equal(state[S.stance], "none");
  engine.buffManager.setStance(state, "preservation");
  assert.equal(state[S.stance], "preservation");
});

test("全力変更不可 holds 全力値 at 10 or more until it ends", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.fullPowerCharge] = 12;
  state[S.lockFullPowerTurns] = 1;
  engine.effectManager.triggerEffects(state, FULL_POWER_EFFECTS);
  assert.notEqual(state[S.stance], "fullPower");
  assert.equal(state[S.fullPowerCharge], 12);
  state[S.lockFullPowerTurns] = 0;
  engine.effectManager.triggerEffects(state, FULL_POWER_EFFECTS);
  assert.equal(state[S.stance], "fullPower");
  assert.equal(state[S.fullPowerCharge], 2);
});

test("全力変更不可 counts down at turn end", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.lockFullPowerTurns] = 2;
  engine.buffManager.decrementBuffTurns(state);
  assert.equal(state[S.lockFullPowerTurns], 1);
});
