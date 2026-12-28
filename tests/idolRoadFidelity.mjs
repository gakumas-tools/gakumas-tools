import assert from "node:assert/strict";
import { test } from "node:test";
import { IdolRoad, PIdols, Stages } from "gakumas-data";
import {
  IdolConfig,
  StageConfig,
  StageEngine,
  S,
  skillCardOf,
} from "gakumas-engine";
import {
  compareFixtureCards,
  fixtureCard,
  fixtureCardOf,
  hasIngameFixtures,
  isFixtureCard,
  loadIngameFixture,
} from "./ingameFixtures.mjs";

// Idol Road plays captured in game, replayed through the stage as the
// simulator builds it: the stages.csv row, resolved for the P-idol by
// IdolRoad (its idol's criteria and turn counts, its おすすめ効果's 応援/
// トラブル). The game's turn order and the hands it dealt are supplied, so
// only the stage data and the engine decide the numbers. A turn flagged
// engineDraws is the exception: the engine deals it from its own deck.
const FIXTURES = [
  "idol-road-saki-s1",
  "idol-road-saki-fmw-s1",
  "idol-road-saki-fmw-s4",
  "idol-road-saki-fmw-s5",
  "idol-road-saki-fmw-s2",
  "idol-road-saki-fmw-s9",
  "idol-road-saki-fmw-s10",
  "idol-road-saki-fmw-s6",
  "idol-road-saki-fmw-s7",
  "idol-road-saki-fmw-s8",
  "idol-road-saki-s2",
  "idol-road-saki-s3",
  "idol-road-saki-s4",
  "idol-road-saki-s5",
  "idol-road-saki-s6",
  "idol-road-saki-s7",
  "idol-road-saki-s8",
  "idol-road-saki-s8-clear",
  "idol-road-saki-s9",
  "idol-road-saki-s9-t9",
  "idol-road-saki-fmw-s1-3760",
  "idol-road-saki-fmw-s2-2188",
  "idol-road-saki-fmw-s3-2882",
  "idol-road-saki-fmw-s4-4268",
  "idol-road-saki-fmw-s5-2842",
  "idol-road-saki-fmw-s6-1258",
  "idol-road-saki-fmw-s7-1214",
  "idol-road-saki-fmw-s8-1132",
  "idol-road-saki-fmw-s9-462",
  "idol-road-saki-fmw-s10-1787",
  "idol-road-saki-fmw-s10-1889",
  "idol-road-saki-s1-15392",
  "idol-road-saki-s2-6672",
  "idol-road-saki-s3-10393",
  "idol-road-saki-s10-6282",
  "idol-road-saki-s4-11032",
  "idol-road-saki-s5-8350",
  "idol-road-saki-s6-5854",
  "idol-road-saki-s7-2263",
  "idol-road-saki-s7-5894",
  "idol-road-saki-s8-9950",
  "idol-road-saki-s9-9135",
  "idol-road-saki-s3-5689",
  "idol-road-saki-fmw-s3-2460",
  "idol-road-saki-s10",
  "idol-road-misuzu-s1-strength",
  "idol-road-misuzu-s1-motivation",
  "idol-road-misuzu-s1-fullpower",
  "idol-road-misuzu-s1-fullpower-full",
  "idol-road-misuzu-s2-strength",
  "idol-road-misuzu-s2-motivation",
  "idol-road-misuzu-s2-fullpower",
  "idol-road-misuzu-s2-motivation-sub2",
  "idol-road-misuzu-s2-motivation-sub3",
  "idol-road-misuzu-s3-strength",
  "idol-road-misuzu-s3-motivation",
  "idol-road-misuzu-s3-fullpower",
  "idol-road-misuzu-s3-strength-9423",
  "idol-road-misuzu-s4-strength",
  "idol-road-misuzu-s4-motivation",
  "idol-road-misuzu-s4-fullpower",
  "idol-road-misuzu-s5-strength",
  "idol-road-misuzu-s5-fullpower",
  "idol-road-misuzu-s5-motivation",
  "idol-road-misuzu-s6-strength",
  "idol-road-misuzu-s6-fullpower",
  "idol-road-misuzu-s6-motivation",
  "idol-road-misuzu-s7-strength",
  "idol-road-misuzu-s7-fullpower",
  "idol-road-misuzu-s7-motivation",
  "idol-road-misuzu-s5-strength-flag",
  "idol-road-misuzu-s5-fullpower-flag",
  "idol-road-misuzu-s8-strength",
  "idol-road-misuzu-s8-fullpower",
  "idol-road-misuzu-s8-motivation",
  "idol-road-misuzu-s8-strength-clear",
  "idol-road-misuzu-s9-strength",
  "idol-road-misuzu-s9-fullpower",
  "idol-road-misuzu-s9-motivation",
  "idol-road-misuzu-s10-strength",
  "idol-road-misuzu-s10-strength-2",
  "idol-road-misuzu-s10-fullpower",
  "idol-road-misuzu-s10-motivation",
  "idol-road-misuzu-s10-strength-3",
  "idol-road-misuzu-s4-strength-clear",
  "idol-road-misuzu-s10-strength-draws",
  "idol-road-misuzu-s3-strength-clear",
  "idol-road-misuzu-s5-strength-14084",
  "idol-road-misuzu-s5-strength-14422",
  "idol-road-misuzu-s8-strength-7877",
  "idol-road-misuzu-s8-strength-6707",
  "idol-road-misuzu-s8-strength-7873",
  "idol-road-misuzu-s9-strength-7658",
  "idol-road-misuzu-s9-strength-7550",
  "idol-road-misuzu-s9-strength-7022",
  "idol-road-misuzu-s6-strength-2",
  "idol-road-misuzu-s6-fullpower-2",
  "idol-road-misuzu-s6-motivation-2",
  "idol-road-misuzu-s7-strength-2",
  "idol-road-misuzu-s7-fullpower-2",
  "idol-road-misuzu-s7-motivation-2",
  "idol-road-saki-fmw-s6-3",
  "idol-road-saki-s10-9182",
];

function createEngine(capture) {
  const pIdol = PIdols.getById(capture.pIdolId);
  const stage = IdolRoad.resolveStage(
    Stages.getById(capture.stageId),
    capture.pIdolId,
  );
  assert.equal(stage.type, "idolRoad");
  assert.equal(stage.plan, pIdol.plan);

  // The stage's turn counts are the ones the game dealt. Turns added during
  // the stage (ターン追加) come after them and take the last turn's type.
  const counts = { vocal: 0, dance: 0, visual: 0 };
  const turnCount = Object.values(stage.turnCounts).reduce((a, b) => a + b);
  for (const type of capture.turnTypes.slice(0, turnCount)) counts[type]++;
  for (const type of capture.turnTypes.slice(turnCount)) {
    assert.equal(type, capture.turnTypes[turnCount - 1], "added turn type");
  }
  assert.deepEqual(stage.turnCounts, counts, "turn counts");

  const typeMultipliers = {};
  for (const [type, percent] of Object.entries(capture.displayedPercents)) {
    typeMultipliers[type] = percent / 100;
  }
  const idol = new IdolConfig({
    params: [0, 0, 0, capture.initial.stamina],
    pItemIds: capture.pItemIds,
    skillCardIdGroups: [capture.deckCardIds],
  });
  const engine = new StageEngine({
    idol,
    defaultCardIds: [],
    typeMultipliers,
    stage: new StageConfig(stage),
  });
  engine.turnManager.generateTurnTypes = () => [...capture.turnTypes];
  return engine;
}

// The hand the game dealt, by card id: a copy that is not removed or held.
// The engine must have dealt as many cards as the game did (応援 draws,
// 手札減少); the ones it dealt that the game didn't go back to the deck.
// Puts the cards the next turn draws on top of the deck before the turn ends,
// so its start effects (発動予約's upgradeHand) act on them, as
// contestFidelity.mjs does. One copy per id, not yet removed, held or being
// played; a card still in hand would go back to the deck when it is reshuffled.
// If a card can't be found, nothing is stacked and the hand is swapped in.
function stackDeck(state, cardIds, playing) {
  const picked = [];
  for (const id of cardIds) {
    const card = state[S.cardMap].findIndex(
      (c, i) =>
        isFixtureCard(c, id) &&
        !state[S.removedCards].includes(i) &&
        !state[S.heldCards].includes(i) &&
        i != playing &&
        !picked.includes(i),
    );
    if (card < 0) return undefined;
    picked.push(card);
  }
  for (const pile of [S.handCards, S.deckCards, S.discardedCards]) {
    state[pile] = state[pile].filter((c) => !picked.includes(c));
  }
  // The deck draws from its end.
  state[S.deckCards].push(...[...picked].reverse());
  return picked;
}

function supplyHand(state, cardIds, turn, stacked) {
  const dealt = state[S.handCards];
  assert.equal(dealt.length, cardIds.length, `turn ${turn}: cards dealt`);
  // The stacked cards were dealt: keep them, with whatever the turn's start
  // did to them.
  if (stacked && dealt.every((c) => stacked.includes(c))) return dealt;
  const hand = [];
  for (const cardId of cardIds) {
    const card = state[S.cardMap].findIndex(
      (c, index) =>
        isFixtureCard(c, cardId) &&
        !state[S.removedCards].includes(index) &&
        !state[S.heldCards].includes(index) &&
        !hand.includes(index),
    );
    assert.ok(card >= 0, `no copy of card ${cardId} left`);
    hand.push(card);
  }
  for (const pile of [S.handCards, S.deckCards, S.discardedCards]) {
    state[pile] = state[pile].filter((c) => !hand.includes(c));
  }
  state[S.deckCards].push(...dealt.filter((c) => !hand.includes(c)));
  state[S.handCards] = hand;
  return hand;
}

// A turn flagged engineDraws is dealt by the engine itself, from the deck as
// the earlier turns left it: nothing is stacked for it, and the hand the
// engine dealt must be the game's, as a multiset of card ids.
function checkEngineDraw(state, cardIds, turn) {
  const dealt = state[S.handCards].map((c) => fixtureCardOf(state[S.cardMap][c]));
  assert.deepEqual(
    [...dealt].sort(compareFixtureCards),
    [...cardIds].sort(compareFixtureCards),
    `turn ${turn}: engine draw`,
  );
  return state[S.handCards];
}

function replay(capture, play) {
  const engine = createEngine(capture);
  let state = engine.startStage(engine.getInitialState());
  engine.logger.disable();
  for (const [field, value] of Object.entries(capture.initial)) {
    assert.equal(state[S[field]], value, `initial ${field}`);
  }

  let stacked;
  for (const [i, action] of play.actions.entries()) {
    const turn = i + 1;
    const next = play.actions[i + 1];
    const hand = action.engineDraws
      ? checkEngineDraw(state, action.handCardIds, turn)
      : supplyHand(state, action.handCardIds, turn, stacked);
    stacked = undefined;
    // Cards a play draws mid-turn (ティーパーティ's スキルカードを引く), as
    // the game showed them: put copies on top of the deck so the engine
    // draws the same ones, as trainingFidelity.mjs does.
    for (const cardId of [...(action.drawnCardIds ?? [])].reverse()) {
      const drawn = state[S.cardMap].findIndex(
        (c, index) =>
          isFixtureCard(c, cardId) &&
          !state[S.removedCards].includes(index) &&
          !state[S.heldCards].includes(index) &&
          !hand.includes(index),
      );
      assert.ok(drawn >= 0, `turn ${turn}: no copy of card ${cardId} left to draw`);
      for (const pile of [S.deckCards, S.discardedCards]) {
        state[pile] = state[pile].filter((c) => c != drawn);
      }
      state[S.deckCards].push(drawn);
    }
    // A turn with スキルカード使用数追加 plays more than one card from the
    // hand it was dealt. One that skips plays its cards first, if any, then
    // ends the turn with a play left (スキルカード未使用).
    const plays = action.plays || (action.skip ? [] : [action]);
    for (const [j, { cardId, name }] of plays.entries()) {
      assert.equal(skillCardOf(fixtureCard(cardId)).name, name);
      const card = state[S.handCards].find((c) =>
        isFixtureCard(state[S.cardMap][c], cardId),
      );
      assert.ok(engine.isCardUsable(state, card), `turn ${turn}: usable`);
      if (next && !next.engineDraws && !action.skip && j == plays.length - 1) {
        stacked = stackDeck(state, next.handCardIds, card);
      }
      state = engine.useCard(state, card);
      if (j < plays.length - 1 || action.skip) {
        assert.equal(state[S.turnsElapsed], turn - 1, `turn ${turn}: extra play`);
      }
    }
    if (action.skip) {
      if (next && !next.engineDraws) stacked = stackDeck(state, next.handCardIds);
      state = engine.endTurn(state);
    }
    assert.equal(state[S.turnsElapsed], turn);
    for (const [field, value] of Object.entries(action.expected)) {
      assert.equal(
        state[S[field]],
        value,
        `turn ${turn} ${field} (${action.capture})`,
      );
    }
  }
}

for (const capture of hasIngameFixtures ? FIXTURES.map(loadIngameFixture) : []) {
  for (const play of capture.plays) {
    test(`in-game ${capture.stage}: ${play.id}`, () => replay(capture, play));
  }
}
