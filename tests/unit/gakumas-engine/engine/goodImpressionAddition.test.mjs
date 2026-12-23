import { test } from "node:test";
import assert from "node:assert/strict";
import { S } from "gakumas-engine";
import { createEngine, parseActions } from "../helpers.mjs";

// UNVERIFIED: 好印象増加量追加 (【ガラクタロード】有村麻央's トップスターの輝き+)
// is read off the announcement; a capture decides it.

test("好印象増加量追加 adds to each gain before 好印象増加量増加", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  engine.executor.executeActions(
    state,
    parseActions("setGoodImpressionTurnsAdditionBuff(1,1); setGoodImpressionTurnsBuff(0.5,1)"),
    null,
  );
  engine.executor.executeActions(state, parseActions("goodImpressionTurns+=4"), null);
  assert.equal(state[S.goodImpressionTurns], 8); // (4 + 1) × 1.5 = 7.5, rounded up
});

test("好印象増加量追加 leaves decreases alone", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.goodImpressionTurns] = 10;
  engine.executor.executeActions(state, parseActions("setGoodImpressionTurnsAdditionBuff(1,1)"), null);
  engine.executor.executeActions(state, parseActions("goodImpressionTurns-=2"), null);
  assert.equal(state[S.goodImpressionTurns], 8);
});

test("好印象増加量追加 wears off after its turns", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  engine.executor.executeActions(state, parseActions("setGoodImpressionTurnsAdditionBuff(1,1)"), null);
  engine.buffManager.decrementBuffTurns(state);
  engine.buffManager.decrementBuffTurns(state);
  assert.equal(state[S.goodImpressionTurnsAdditionBuffs].length, 0);
});
