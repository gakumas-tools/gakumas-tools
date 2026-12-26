import { test } from "node:test";
import assert from "node:assert/strict";
import { CARD_PILES, G, S } from "gakumas-engine";
import { createEngine, parseActions } from "../helpers.mjs";

test("growth gained by a card applies after its action sequence", () => {
  const engine = createEngine({ skillCardIds: [430] });
  engine.config.typeMultipliers = { vocal: 1, dance: 1, visual: 1 };
  const state = engine.getInitialState();
  const card = state[S.cardMap].findIndex((c) => c.id === 430);
  state[S.stance] = "preservation";
  state[S.phase] = "processCard";

  engine.executor.executeActions(
    state,
    parseActions("setStance(strength); score+=7"),
    card,
  );

  assert.equal(state[S.score], 24);
  assert.equal(state[S.cardMap][card].growth[G["g.score"]], 15);
});

test("floor rounds the base score before the full power multiplier", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.cumulativeFullPowerCharge] = 13;
  state[S.stance] = "fullPower";
  engine.turnManager.getTurnMultiplier = () => 2.96;

  engine.executor.executeActions(
    state,
    parseActions("score+=floor(cumulativeFullPowerCharge*0.6)"),
    null,
  );

  assert.equal(state[S.score], 63);
});

test("floor reads a state field passed as its argument", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.cumulativeFullPowerCharge] = 13;
  engine.turnManager.getTurnMultiplier = () => 1;

  engine.executor.executeActions(
    state,
    parseActions("score+=floor(cumulativeFullPowerCharge)"),
    null,
  );

  assert.equal(state[S.score], 13);
});

test("Good Impression card costs accumulate across a lesson", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.goodImpressionTurns] = 12;
  state[S.phase] = "processCost";

  engine.executor.executeActions(
    state,
    parseActions("goodImpressionTurns-=5"),
    null,
  );
  engine.executor.executeActions(
    state,
    parseActions("goodImpressionTurns-=4"),
    null,
  );

  assert.equal(state[S.goodImpressionTurns], 3);
  assert.equal(state[S.consumedGoodImpressionTurns], 9);
});

test("Good Impression decreases outside card costs do not accumulate", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.goodImpressionTurns] = 12;
  state[S.phase] = "processCard";

  engine.executor.executeActions(
    state,
    parseActions("goodImpressionTurns-=6"),
    null,
  );

  assert.equal(state[S.goodImpressionTurns], 6);
  assert.equal(state[S.consumedGoodImpressionTurns], 0);
});

test("buff costs are doubled while double buff cost is active", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.fullPowerCharge] = 10;
  state[S.doubleBuffCostTurns] = 1;
  state[S.phase] = "processCost";

  engine.executor.executeActions(
    state,
    parseActions("fullPowerCharge-=2"),
    null,
  );

  assert.equal(state[S.fullPowerCharge], 6);
});

test("double buff cost does not alter non-cost decreases", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.fullPowerCharge] = 10;
  state[S.doubleBuffCostTurns] = 1;
  state[S.phase] = "processCard";

  engine.executor.executeActions(
    state,
    parseActions("fullPowerCharge-=2"),
    null,
  );

  assert.equal(state[S.fullPowerCharge], 8);
});

test("good condition addition applies before the multiplicative buff", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);

  engine.executor.executeActions(
    state,
    parseActions(
      "setGoodConditionTurnsAdditionBuff(2,3); " +
        "setGoodConditionTurnsBuff(0.5,3); goodConditionTurns+=4",
    ),
    null,
  );

  assert.equal(state[S.goodConditionTurns], 9);
});

test("selected cards move from deck and discard to the top of deck", () => {
  const engine = createEngine({ skillCardIds: [19, 21, 23] });
  const state = engine.getInitialState(true);
  const [first, second, third] = state[S.deckCards];

  for (const pile of CARD_PILES) state[pile] = [];
  state[S.deckCards] = [first, second];
  state[S.discardedCards] = [third];
  engine.strategy = {
    pickCardsToMoveToTopOfDeck(_state, cards, num) {
      assert.deepEqual(cards, [first, second, third]);
      assert.equal(num, 2);
      return [0, 2];
    },
  };

  engine.executor.executeActions(
    state,
    parseActions("moveSelectedToTopOfDeck[deck | discarded](2)"),
    null,
  );

  assert.deepEqual(state[S.deckCards], [second, first, third]);
  assert.deepEqual(state[S.discardedCards], []);
  assert.equal(state[S.movedCard], third);
});

test("full power charge addition applies before the multiplicative buff", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.phase] = "processCard";

  engine.executor.executeActions(
    state,
    parseActions(
      "setFullPowerChargeAdditionBuff(5,2); setFullPowerChargeBuff(0.5,2); fullPowerCharge+=2",
    ),
    null,
  );

  // (2 + 5) * 1.5 = 10.5, rounded up by the executor
  assert.equal(state[S.fullPowerCharge], 11);
});

test("full power charge addition doesn't apply to decreases", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.fullPowerCharge] = 6;
  state[S.phase] = "processCard";

  engine.executor.executeActions(
    state,
    parseActions("setFullPowerChargeAdditionBuff(5,2); fullPowerCharge-=2"),
    null,
  );

  assert.equal(state[S.fullPowerCharge], 4);
});

test("no full power turns block the switch to full power", () => {
  const engine = createEngine();
  const state = engine.getInitialState(true);
  state[S.stance] = "preservation";
  state[S.noFullPowerTurns] = 2;
  state[S.phase] = "processCard";

  engine.executor.executeActions(
    state,
    parseActions("setStance(fullPower); setStance(strength)"),
    null,
  );

  assert.equal(state[S.stance], "strength");
});
