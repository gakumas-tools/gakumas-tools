import assert from "node:assert/strict";
import { test } from "node:test";
import { Stages } from "gakumas-data";
import { IdolConfig, StageEngine, S, skillCardOf } from "gakumas-engine";
import {
  fixtureCard,
  fixtureCardOf,
  hasIngameFixtures,
  isFixtureCard,
  loadIngameFixture,
} from "./ingameFixtures.mjs";

const FIXTURES = [
  "contest-rehearsal-s55-temari",
  "contest-rehearsal-s55-seika",
  "contest-rehearsal-s55-kotone",
  "contest-rehearsal-s55-temari-2",
  "contest-rehearsal-s55-seika-2",
  "contest-rehearsal-s55-kotone-2",
  "contest-rehearsal-s55-tsubame-2",
  "contest-rehearsal-s55-misuzu",
  "contest-rehearsal-s55-misuzu-2",
  "contest-rehearsal-s55-sena",
  "contest-rehearsal-s55-sena-2",
  "contest-rehearsal-s55-sena-3",
  "contest-rehearsal-s55-sena-4",
  "contest-rehearsal-s55-sena-5",
  "contest-rehearsal-s55-sena-6",
  "contest-rehearsal-s55-saki",
  "contest-rehearsal-s55-saki-2",
  "contest-rehearsal-s55-ume",
  "contest-rehearsal-s55-ume-3663",
  "contest-rehearsal-s55-ume-3663-2",
  "contest-rehearsal-s55-ume-3663-3",
  "contest-rehearsal-s55-ume-3663-4",
  "contest-rehearsal-s55-ume-3663-5",
  "contest-rehearsal-s55-kotone-4866",
  "contest-rehearsal-s55-kotone-4536",
  "contest-rehearsal-s55-seika-5469",
  "contest-rehearsal-s55-seika-5469-2",
  "contest-rehearsal-s55-seika-5469-3",
  "contest-rehearsal-s55-seika-5469-4",
  "contest-rehearsal-s55-seika-5415",
  "contest-rehearsal-s55-seika-5415-2",
  "contest-rehearsal-s55-seika-5415-3",
  "contest-rehearsal-s55-kotone-5334-alone",
  "contest-rehearsal-s55-kotone-5334-alone-2",
  "contest-rehearsal-s55-kotone-5334-alone-3",
  "contest-rehearsal-s55-kotone-5334-alone-4",
  "contest-rehearsal-s55-kotone-5334-alone-5",
  "contest-rehearsal-s55-sena-7",
  "contest-rehearsal-s55-sena-8",
  "contest-rehearsal-s55-sena-9",
  "contest-rehearsal-s55-sena-10",
  "contest-rehearsal-s55-saki-3663",
  "contest-rehearsal-s55-saki-3663-2",
  "contest-rehearsal-s55-saki-3663-3",
  "contest-rehearsal-s55-saki-3663-4",
  "contest-rehearsal-s55-temari-5319",
  "contest-rehearsal-s55-temari-5319-2",
  "contest-rehearsal-s55-temari-5319-3",
  "contest-rehearsal-s55-temari-5319-4",
  "contest-rehearsal-s55-temari-5319-6",
  "contest-rehearsal-s55-temari-5319-7",
  "contest-rehearsal-s55-temari-5319-8",
  "contest-rehearsal-s55-temari-5319-9",
  "contest-rehearsal-s55-temari-5319-5",
  "contest-rehearsal-s55-temari-5613",
  "contest-rehearsal-s55-kotone-4866-2",
  "contest-rehearsal-s55-temari-5613-2",
  "contest-rehearsal-s55-temari-5613-3",
  "contest-rehearsal-s55-kotone-4866-3",
  "contest-rehearsal-s55-misuzu-rehearsal-20",
  "contest-rehearsal-s55-misuzu-rehearsal-21",
  "contest-rehearsal-s55-misuzu-rehearsal-22",
  "contest-rehearsal-s55-misuzu-rehearsal-23",
  "contest-rehearsal-s55-misuzu-rehearsal-24",
  "contest-rehearsal-s55-misuzu-rehearsal-25",
  "contest-rehearsal-s55-misuzu-rehearsal-27",
  "contest-rehearsal-s55-misuzu-rehearsal-30",
  "contest-rehearsal-s55-misuzu-rehearsal-31",
  "contest-rehearsal-s55-misuzu-rehearsal-32",
  "contest-rehearsal-s55-misuzu-rehearsal-33",
  "contest-rehearsal-s55-misuzu-rehearsal-34",
  "contest-rehearsal-s55-misuzu-rehearsal-35",
  "contest-rehearsal-s55-misuzu-rehearsal-36",
  "contest-rehearsal-s55-misuzu-rehearsal-37",
  "contest-rehearsal-s55-misuzu-rehearsal-38",
  "contest-rehearsal-s55-misuzu-rehearsal-39",
  "contest-rehearsal-s55-misuzu-rehearsal-40",
  "contest-rehearsal-s55-misuzu-rehearsal-41",
  "contest-rehearsal-s55-misuzu-rehearsal-105",
  "contest-rehearsal-s55-misuzu-rehearsal-111",
  "contest-rehearsal-s55-misuzu-rehearsal-113",
  "contest-rehearsal-s55-misuzu-rehearsal-114",
  "contest-rehearsal-s55-misuzu-rehearsal-116",
  "contest-rehearsal-s55-misuzu-rehearsal-118",
  "contest-rehearsal-s55-misuzu-rehearsal-119",
  "contest-rehearsal-s55-misuzu-rehearsal-121",
  "contest-rehearsal-s55-misuzu-rehearsal-147",
  "contest-rehearsal-s55-misuzu-rehearsal-164",
  "contest-rehearsal-s55-misuzu-110",
  "contest-rehearsal-s55-misuzu-112",
  "contest-rehearsal-s55-misuzu-115",
  "contest-rehearsal-s55-misuzu-117",
  "contest-rehearsal-s55-misuzu-120",
  "contest-rehearsal-s55-misuzu-131",
  "contest-rehearsal-s55-misuzu-20",
  "contest-rehearsal-s55-misuzu-22",
  "contest-rehearsal-s55-misuzu-24",
  "contest-rehearsal-s55-misuzu-25",
  "contest-rehearsal-s55-misuzu-3",
  "contest-rehearsal-s55-misuzu-36",
  "contest-rehearsal-s55-misuzu-37",
  "contest-rehearsal-s55-misuzu-42",
  "contest-rehearsal-s55-misuzu-45",
  "contest-rehearsal-s55-misuzu-46",
  "contest-rehearsal-s55-misuzu-48",
  "contest-rehearsal-s55-misuzu-50",
  "contest-rehearsal-s55-misuzu-63",
  "contest-rehearsal-s55-misuzu-7",
  "contest-rehearsal-s55-misuzu-70",
  "contest-rehearsal-s55-misuzu-75",
  "contest-rehearsal-s56-kotone-m08",
  "contest-rehearsal-s56-tsubame-m31",
  "contest-rehearsal-s56-kotone-m15",
  "contest-rehearsal-s56-misuzu-m14",
  "contest-rehearsal-s56-misuzu-m01",
  "contest-rehearsal-s56-misuzu-m01-2",
  "contest-rehearsal-s56-tsubame-m19",
  "contest-rehearsal-s56-saki-7932",
  "contest-rehearsal-s56-temari-5319-5613",
  "contest-rehearsal-s56-saki-7935-6552",
  "contest-rehearsal-s56-misuzu-5334-5364",
  "contest-rehearsal-s56-misuzu-8187-6372",
  "contest-rehearsal-s56-tsubame-5301",
  "contest-rehearsal-s56-misuzu-8187-9423",
  "contest-rehearsal-s56-misuzu-8187-6372-2",
  "contest-rehearsal-s56-saki-7932-2",
  "contest-rehearsal-s56-saki-7932-3",
  "contest-rehearsal-s56-saki-7932-4",
  "contest-rehearsal-s56-temari-5319-5613-2",
  "contest-rehearsal-s56-saki-7935-6552-2",
  "contest-rehearsal-s56-temari-5319-5613-3",
  "contest-rehearsal-s56-temari-5319-5613-4",
  "contest-rehearsal-s56-saki-7935-6552-3",
  "contest-rehearsal-s56-saki-7935-6552-4",
  "contest-rehearsal-s57-s2u1",
  "contest-rehearsal-s57-s3u1",
  "contest-rehearsal-s57-g1886-s3u1",
  "contest-rehearsal-s57-g1881-s1u1",
  "contest-rehearsal-s57-g1881-s1u2",
  "contest-rehearsal-s57-g1886-s3u2",
  "contest-rehearsal-s57-g1894-s2u1",
  "contest-rehearsal-s57-g1894-s2u2",
  "contest-rehearsal-s57-g1915-s1u1",
  "contest-rehearsal-s57-g1915-s1u2",
  "contest-rehearsal-s57-g1915-r2-s1u1",
  "contest-rehearsal-s57-g1915-r2-s1u2",
];

function getTypeMultipliers(capture) {
  const typeMultipliers = {};
  for (const [type, percent] of Object.entries(capture.displayedPercents)) {
    typeMultipliers[type] = percent / 100;
  }
  return typeMultipliers;
}

function createEngine(capture, play) {
  // One copy of each card the play names, in the order first named.
  const cardIds = [];
  for (const { cardId } of play.actions) {
    if (cardId === null) continue;
    if (!cardIds.some((id) => isFixtureCard(fixtureCard(id), cardId))) {
      cardIds.push(cardId);
    }
  }
  const idol = new IdolConfig({
    params: [0, 0, 0, capture.startingStamina ?? capture.initial.stamina],
    pItemIds: capture.pItemIds ?? [],
    skillCardIdGroups: [capture.skillCardIds ?? cardIds],
  });
  const engine = new StageEngine({
    idol,
    defaultCardIds: [],
    typeMultipliers: getTypeMultipliers(capture),
    stage: {
      type: "capturedTraining",
      turnCount: capture.turnTypes.length,
      // A contest stage's own effects, e.g. S55 stage 2's 好印象 bonus.
      effects: capture.stageId ? Stages.getById(capture.stageId).effects : [],
    },
  });
  engine.turnManager.generateTurnTypes = () => [...capture.turnTypes];
  return engine;
}

// The played card goes in hand alone, unless the action names the other cards
// in hand when it was played (inHand, from 手札情報), for effects on the hand.
function putInHand(state, card, inHand = []) {
  const cards = [card];
  for (const id of inHand) {
    const other = state[S.cardMap].findIndex(
      (c, i) =>
        isFixtureCard(c, id) &&
        !state[S.removedCards].includes(i) &&
        !cards.includes(i),
    );
    assert.ok(other >= 0, `inHand: no copy of ${id} left`);
    cards.push(other);
  }
  for (const pile of [S.handCards, S.deckCards, S.discardedCards, S.heldCards]) {
    state[pile] = state[pile].filter((c) => !cards.includes(c));
  }
  state[S.handCards] = cards;
}

// Puts the cards the next turn draws on top of the deck, so its start
// effects (e.g. upgradeHand) act on them. One copy per id, not yet removed.
function stackDeck(state, cardIds) {
  const picked = [];
  for (const id of cardIds) {
    const card = state[S.cardMap].findIndex(
      (c, i) =>
        isFixtureCard(c, id) &&
        !state[S.removedCards].includes(i) &&
        !picked.includes(i) &&
        !state[S.handCards].includes(i),
    );
    assert.ok(card >= 0, `hand: no copy of ${id} left`);
    picked.push(card);
  }
  for (const pile of [S.deckCards, S.discardedCards, S.heldCards]) {
    state[pile] = state[pile].filter((c) => !picked.includes(c));
  }
  // The deck draws from its end.
  state[S.deckCards].push(...picked.reverse());
}

function playAction(engine, state, action, turn, nextHand) {
  if (action.cardId === null) {
    if (nextHand) stackDeck(state, nextHand);
    return engine.endTurn(state);
  }

  assert.equal(skillCardOf(fixtureCard(action.cardId)).name, action.name);

  // Once-per-stage cards used twice come from two copies in the deck.
  const card = state[S.cardMap].findIndex(
    (c, i) =>
      isFixtureCard(c, action.cardId) && !state[S.removedCards].includes(i),
  );
  assert.ok(card >= 0, `${action.name} removed`);
  putInHand(state, card, action.inHand);
  if (nextHand) stackDeck(state, nextHand);
  assert.ok(engine.isCardUsable(state, card), `turn ${turn}: usable`);
  return engine.useCard(state, card);
}

function replay(capture, play) {
  const engine = createEngine(capture, play);
  let state = engine.startStage(engine.getInitialState());
  engine.logger.disable();

  for (const [field, value] of Object.entries(capture.initial)) {
    assert.equal(state[S[field]], value, `initial ${field}`);
  }

  for (const [i, action] of play.actions.entries()) {
    // One action a turn unless the action names its turn.
    const turn = action.turn ?? i + 1;
    const next = play.actions[i + 1];
    const endsTurn = !next || (next.turn ?? i + 2) != turn;
    assert.ok(i > 0 || !action.hand, "hand: not on the first turn");
    const nextHand = endsTurn ? next?.hand : undefined;
    state = playAction(engine, state, action, turn, nextHand);

    assert.equal(state[S.turnsElapsed], endsTurn ? turn : turn - 1);
    for (const [field, value] of Object.entries(action.expected)) {
      let actual = state[S[field]];
      if (field === "heldCards") {
        actual = actual.map((card) => fixtureCardOf(state[S.cardMap][card]));
      }
      assert.deepEqual(
        actual,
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
