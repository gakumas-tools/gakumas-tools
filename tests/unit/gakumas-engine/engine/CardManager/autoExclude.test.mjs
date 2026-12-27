import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { SkillCards } from "gakumas-data";
import { AUTO_EXCLUDE, G, S } from "gakumas-engine";
import { createEngine, parseActions } from "../../helpers.mjs";

// 自動除外 (autoExclude.js). UNVERIFIED: no TOPS card has the flag on
// master and no capture has played one; each switch is pinned here both ways
// until a capture picks one. 19 目線の基本 stands in for a key card.
const KEY = 19;
const OTHER = 153;
const DEFAULTS = { ...AUTO_EXCLUDE };

function flagKey() {
  SkillCards.getById(KEY).autoExclude = true;
}

afterEach(() => {
  delete SkillCards.getById(KEY).autoExclude;
  Object.assign(AUTO_EXCLUDE, DEFAULTS);
});

function setup() {
  const engine = createEngine({
    params: [1000, 1000, 1000, 50],
    skillCardIds: [KEY, OTHER, OTHER, OTHER, OTHER, OTHER, OTHER],
  });
  const state = engine.getInitialState(true);
  const key = state[S.cardMap].findIndex((c) => c.id === KEY);
  const others = state[S.cardMap]
    .map((c, i) => i)
    .filter((i) => i !== key);
  state[S.handCards] = [key, others[0]];
  state[S.deckCards] = others.slice(1);
  state[S.discardedCards] = [];
  state[S.removedCards] = [];
  return { engine, state, key, other: others[0] };
}

function countPhase(engine, phase, onCall = () => {}) {
  const em = engine.effectManager;
  const orig = em.triggerEffectsForPhase.bind(em);
  let n = 0;
  em.triggerEffectsForPhase = (state, p, ...rest) => {
    if (p === phase) {
      n++;
      onCall(state);
    }
    return orig(state, p, ...rest);
  };
  return () => n;
}

test("without the flag, the hand is discarded at turn end as before", () => {
  const { engine, state, key, other } = setup();
  engine.turnManager.endTurn(state);
  assert.deepEqual(state[S.removedCards], []);
  assert.ok(state[S.discardedCards].includes(key));
  assert.ok(state[S.discardedCards].includes(other));
});

test("a 自動除外 card in hand at turn end goes to 除外, the rest to the discards", () => {
  flagKey();
  const { engine, state, key, other } = setup();
  const removedCalls = countPhase(engine, "cardRemoved");
  engine.turnManager.endTurn(state);
  assert.deepEqual(state[S.removedCards], [key]);
  assert.ok(!state[S.discardedCards].includes(key));
  assert.ok(!state[S.handCards].includes(key));
  assert.ok(state[S.discardedCards].includes(other));
  assert.equal(removedCalls(), 0);
});

test("cardRemovedTriggers fires at:cardRemoved once per card it moves", () => {
  flagKey();
  AUTO_EXCLUDE.cardRemovedTriggers = true;
  const { engine, state, key } = setup();
  const removedCalls = countPhase(engine, "cardRemoved");
  engine.turnManager.endTurn(state);
  assert.deepEqual(state[S.removedCards], [key]);
  assert.equal(removedCalls(), 1);
});

test("order: by default endOfTurn effects see the key still in hand", () => {
  flagKey();
  const { engine, state, key } = setup();
  let seen;
  countPhase(engine, "endOfTurn", (s) => (seen = [...s[S.removedCards]]));
  engine.turnManager.endTurn(state);
  assert.deepEqual(seen, []);
  assert.deepEqual(state[S.removedCards], [key]);
});

test("order beforeEndOfTurn: endOfTurn effects see the key in 除外", () => {
  flagKey();
  AUTO_EXCLUDE.order = "beforeEndOfTurn";
  const { engine, state, key } = setup();
  let seen;
  countPhase(engine, "endOfTurn", (s) => (seen = [...s[S.removedCards]]));
  engine.turnManager.endTurn(state);
  assert.deepEqual(seen, [key]);
  assert.deepEqual(state[S.removedCards], [key]);
});

test("exchanging the hand (no turn end) discards a 自動除外 card", () => {
  flagKey();
  const { engine, state, key } = setup();
  engine.cardManager.exchangeHand(state);
  assert.deepEqual(state[S.removedCards], []);
  assert.ok(state[S.discardedCards].includes(key));
});

test("growthReachesNewKeys: a key made later starts with the keys' growth", () => {
  flagKey();
  const grownKey = () => {
    const { engine, state, key } = setup();
    engine.cardManager.grow(state, [key], parseActions("g.scoreTimes+=2"));
    engine.cardManager.addCardToDeck(state, KEY);
    engine.cardManager.addCardToDiscarded(state, OTHER);
    const n = state[S.cardMap].length;
    return [state[S.cardMap][n - 2], state[S.cardMap][n - 1]];
  };
  let [made, other] = grownKey();
  assert.equal(made.growth?.[G["g.scoreTimes"]], undefined);

  AUTO_EXCLUDE.growthReachesNewKeys = true;
  [made, other] = grownKey();
  assert.equal(made.growth?.[G["g.scoreTimes"]], 2);
  assert.equal(other.growth, undefined);
});
