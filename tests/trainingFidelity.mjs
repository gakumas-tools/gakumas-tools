import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Customizations,
  PDrinks,
  ProduceExams,
  deserializeEffectSequence,
} from "gakumas-data";
import {
  IdolConfig,
  StageConfig,
  StageEngine,
  S,
  G,
  isSameSkillCard,
  skillCardLogEntity,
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

const FIXTURES = [
  "produce-exam-mao-hif-r1-477-to-turn7",
  "training-lesson-perfect-stop",
  "training-exam-impression",
  "training-exam-motivation",
  "training-lesson-cost-reduction",
  "training-lesson-flat-cost-reduction",
  "training-lesson-full-power",
  "training-lesson-strength",
  "training-lesson-preservation",
  "training-exam-full-power",
  "training-exam-strength",
  "training-lesson-anomaly",
  "training-lesson-growth",
  "training-lesson-good-condition",
  "training-lesson-concentration",
  "training-lesson-impression",
  "training-lesson-motivation",
  "training-exam-good-condition",
  "training-exam-concentration",
  "training-lesson-sense",
  "training-lesson-logic",
  "produce-exam-impression",
  "produce-exam-good-condition",
  "produce-exam-good-condition-on-midterm-row",
  "produce-exam-impression-on-midterm-row",
  "produce-exam-impression-final",
  "produce-exam-impression-final-r9",
  "produce-exam-impression-final-r9b",
  "produce-exam-preservation-final",
  "produce-exam-preservation-midterm",
  "produce-exam-leisure-stamina",
  "produce-exam-preservation-midterm-passed",
  "produce-exam-misuzu-run2-midterm",
  "produce-exam-misuzu-run2-final",
  "produce-exam-misuzu-run2-midterm-passed",
  "produce-exam-misuzu-run2-final-to-turn9",
  "produce-exam-misuzu-run2-final-to-11658",
  "produce-exam-impression-final-r10",
  "produce-exam-impression-final-r10b",
  "produce-exam-impression-final-r11",
  "produce-exam-impression-final-r11b",
  "produce-exam-impression-final-r12",
  "produce-exam-impression-final-r13",
  "produce-exam-impression-final-r13b",
  "produce-exam-impression-final-r13c",
  "produce-exam-impression-final-r13d",
  "produce-exam-impression-final-r14",
  "produce-exam-impression-final-r14b",
  "produce-exam-impression-final-r14c",
  "produce-exam-impression-final-r14d",
  "produce-exam-impression-final-r15",
  "produce-exam-impression-final-r15b",
  "produce-exam-impression-final-r15c",
  "produce-exam-impression-final-r15d",
  "produce-exam-impression-final-r16",
  "produce-exam-impression-final-r16b",
  "produce-exam-impression-final-r16c",
  "produce-exam-impression-final-r16d",
  "produce-exam-impression-final-r18d",
  "produce-exam-impression-final-r19d",
  "produce-exam-impression-final-r20d",
  "produce-exam-impression-final-r23d",
  "produce-exam-impression-final-r24c",
  "produce-exam-impression-final-r25b",
  "produce-exam-impression-final-r25c",
  "produce-exam-misuzu-drink-midturn",
  "produce-exam-misuzu-g1256-final-to-turn2",
  "produce-exam-misuzu-g1337-final2-to-turn9",
  "produce-exam-misuzu-g1337-final2-to-turn11",
  "produce-exam-suzuka-g1358-final-to-turn12",
  "produce-exam-misuzu-g1436-final-retry-to-turn8",
  "produce-exam-misuzu-g1436-final-retry",
  "produce-exam-misuzu-g1436-final-to-turn11",
  "produce-exam-misuzu-g1436-final",
  "produce-exam-misuzu-g1436-final-exam5",
  "produce-exam-misuzu-g1690-final",
  "produce-exam-misuzu-g1690-final-exam4",
  "produce-exam-misuzu-g1731-final-exam4",
  "produce-exam-sena-g1738-final-exam6",
  "produce-exam-chinami-g1738-final-exam7",
  "produce-exam-sumika-g1738-final-exam8",
  "produce-exam-hiro-g1738-final-exam9",
  "produce-exam-hiro-g1757-final-exam9-t11",
  "produce-exam-misuzu-g1731-midterm-exam3",
  "produce-exam-kanae-g1800-midterm-exam14",
  "produce-exam-kanae-g1868-midterm-exam10",
  "produce-exam-kanae-g1868-final-exam11",
  "produce-exam-kanae-g1877-final-exam15",
  "produce-exam-saki-g2286-tops-s1-exam16",
  "produce-exam-saki-g2300-tops3-skip-exam16",
  "produce-exam-saki-g2300-tops3-plus3-to-turn4",
  "produce-exam-misuzu-g1729-midterm-exam13",
  "produce-exam-sumika-g1367-midterm-exam12",
  "produce-exam-saki-hif-r2-ranked-to-turn2",
  "produce-exam-saki-hif-r2-ranked-to-turn10",
  "produce-exam-saki-hif-r2-ranked-abilities-to-turn10",
  "produce-exam-saki-hif-r2-ranked-abilities-to-turn11",
  "produce-exam-saki-hif-r2-ranked-abilities-to-turn11-play9",
  "produce-exam-saki-hif-r2-ranked-abilities-to-end",
  "produce-exam-tsubame-hif-r2-ranked-to-turn2",
  "produce-exam-tsubame-hif-r2-ranked-to-turn4-play2",
  "produce-exam-tsubame-hif-r2-ranked-to-turn4-play3",
  "produce-exam-tsubame-hif-r2-ranked-to-turn5",
  "produce-exam-tsubame-hif-r2-ranked-to-turn6",
  "produce-exam-tsubame-hif-r2-ranked-to-turn11",
  "produce-exam-tsubame-hif-r2-ranked-pitems-to-turn4-play2",
  "produce-exam-chinami-hif-r2-ranked-to-turn2",
  "produce-exam-chinami-hif-r2-ranked-to-turn3",
  "produce-exam-chinami-hif-r2-ranked-to-turn5",
  "produce-exam-chinami-hif-r2-ranked-to-turn9-play1",
  "produce-exam-chinami-hif-r2-ranked-to-end",
  "produce-exam-chinami-hif-r2-ranked-to-final-play",
  "produce-exam-saki-wf-hif-r1-to-turn2-play2",
  "produce-exam-saki-wf-hif-r1-to-turn2",
  "produce-exam-saki-wf-hif-r2-to-turn1",
  "produce-exam-kotone-hif-r2-to-turn4",
  "produce-exam-kotone-hif-r1-to-turn1-play3",
  "produce-exam-lilja-hif-r2-to-turn1-play3",
  "produce-exam-lilja-hif-r2-to-turn2-play1",
  "produce-exam-lilja-hif-r2-to-turn6",
  "produce-exam-saki-gr-hif-r1-to-turn2",
  "produce-exam-saki-gr-hif-r1-to-turn3-play1",
  "produce-exam-sena-hif-r1-ranked-to-turn6-play2",
  "produce-exam-sena-hif-r1-ranked-to-turn10",
  "produce-exam-saki-gr-hif-r2-to-turn2-play1",
  "produce-exam-lilja-hif-r1-to-turn2-play5",
  "produce-exam-saki-wf-hif-r2-to-turn3-play3",
  "produce-exam-saki-gr-hif-r1-to-turn4-play2",
  "produce-exam-saki-gr-hif-r1-to-turn5-play1",
  "produce-exam-kotone-hif-r1-to-turn4",
  "produce-exam-lilja-hif-r1-to-turn2-play8",
  "produce-exam-temari-hif-r1-i632-to-turn5-play2",
  "produce-exam-temari-hif-r1-motibe-to-turn6",
  "produce-exam-temari-hif-r1-ranked-to-turn4-play3",
  "produce-exam-temari-hif-r2-i632-to-turn4-play2",
  "produce-exam-temari-hif-r2-ranked-to-turn8-play2",
  "produce-exam-temari-hif-r2-growth-to-turn8",
  "produce-exam-temari-hif-r2-habataki-to-turn8",
  "produce-exam-saki-hif-r1-i634-to-turn2-play1",
  "produce-exam-saki-hif-r2-i634-to-turn1-play1",
  "produce-exam-saki-hif-r1-i694-to-turn4",
  "produce-exam-saki-hif-r2-i694-to-turn5",
  "produce-exam-lilja-hif-r1-i574-to-turn5",
  "produce-exam-lilja-hif-r2-i574-to-turn3",
  "produce-exam-saki-hif-r1-i630-to-turn1-play1",
  "produce-exam-saki-hif-r2-i630-to-turn1",
  "produce-exam-saki-hif-r1-i635-to-turn1",
  "produce-exam-saki-hif-r2-i635-to-turn1",
  "produce-exam-misuzu-hif-r2-i695-to-turn2-play1",
  "produce-exam-misuzu-hif-r1-i695-to-turn2-play3",
  "produce-exam-misuzu-hif-r1-i695-to-turn2-play2",
  "produce-exam-kotone-hif-r1-exam-start",
  "produce-exam-kotone-hif-r2-exam-start",
  "produce-exam-lilja-hif-r1-exam-start",
  "produce-exam-tsubame-hif-r2-ranked-to-turn7",
  "produce-exam-ume-hif-r2-daydream-to-turn13",
  "produce-exam-saki-hif-r1-lip-to-turn7",
  "produce-exam-saki-hif-r1-lip-to-turn9",
  "produce-exam-sena-hif-r1-yume-to-turn2",
  "produce-exam-ume-hif-r2-daydream-to-turn11",
  "produce-exam-ume-hif-r1-ranked-to-end",
  "produce-exam-ume-hif-r35-ranked-to-turn6",
  "produce-exam-ume-hif-r35-ranked-to-turn7",
  "produce-exam-china-hif-r1-ranked-to-turn9",
  "produce-exam-ume-hif-r35-seijo-to-turn4",
  "produce-exam-lilja-hif-r1-l10-to-turn4",
  "produce-exam-lilja-hif-r2-l11-to-turn4",
  "produce-exam-temari-hif-r2-19607",
  "produce-exam-temari-hif-r2-24-to-turn7",
];

// Captures of a produce exam that has a ProduceExams row replay through
// that row (its gifts) and the turn order the game showed, the way the
// simulator would run them, instead of a stage built from the capture.
// A fixture names its row with examId; these older ones are listed here.
const PRODUCE_EXAM_IDS = {
  "produce-exam-impression-final-r9": 1,
  "produce-exam-impression-final-r9b": 1,
  "produce-exam-impression-final-r10": 1,
  "produce-exam-impression-final-r10b": 1,
  "produce-exam-impression-final-r11": 1,
  "produce-exam-impression-final-r11b": 1,
  "produce-exam-impression-final-r12": 1,
  "produce-exam-impression-final-r13": 1,
  "produce-exam-impression-final-r13b": 1,
  "produce-exam-impression-final-r13c": 1,
  "produce-exam-impression-final-r13d": 1,
  "produce-exam-impression-final-r14": 1,
  "produce-exam-impression-final-r14b": 1,
  "produce-exam-impression-final-r14c": 1,
  "produce-exam-impression-final-r14d": 1,
  "produce-exam-impression-final-r15": 1,
  "produce-exam-impression-final-r15b": 1,
  "produce-exam-impression-final-r15c": 1,
  "produce-exam-impression-final-r15d": 1,
  "produce-exam-impression-final-r16": 1,
  "produce-exam-impression-final-r16b": 1,
  "produce-exam-impression-final-r16c": 1,
  "produce-exam-impression-final-r16d": 1,
  "produce-exam-impression-final-r18d": 1,
  "produce-exam-impression-final-r19d": 1,
  "produce-exam-impression-final-r20d": 1,
  "produce-exam-impression-final-r23d": 1,
  "produce-exam-impression-final-r24c": 1,
  "produce-exam-impression-final-r25b": 1,
  "produce-exam-impression-final-r25c": 1,
};

function getStage(capture) {
  const examId = capture.examId ?? PRODUCE_EXAM_IDS[capture.fixture];
  if (!examId) {
    const stage = {
      type: "capturedTraining",
      turnCount: capture.turnTypes.length,
      passScore: capture.passScore,
      effects: (capture.stageEffects ?? []).flatMap((e) =>
        deserializeEffectSequence(e.effect),
      ),
    };
    // A stage that ends at a score goes through StageConfig, as the
    // simulator builds it, so the score it stops at reaches the engine
    // the same way.
    return capture.passScore
      ? new StageConfig({ ...stage, turnTypes: capture.turnTypes })
      : stage;
  }
  const exam = ProduceExams.getById(examId);
  assert.ok(exam, `no produce exam row ${examId}`);
  return new StageConfig({ ...exam, turnTypes: capture.turnTypes });
}

function getTypeMultipliers(capture) {
  if (capture.replayMultipliers) return capture.replayMultipliers;

  const typeMultipliers = {};
  for (const [type, percent] of Object.entries(capture.displayedPercents)) {
    typeMultipliers[type] = percent / 100;
  }
  return typeMultipliers;
}

function createEngine(capture, play) {
  const cardIds = capture.drawCardIds ?? [
    ...play.actions.flatMap((action) =>
      // earlierCopy: the copy an earlier action supplied, raised since, so
      // it adds none (one-copy cards like 200%スマイル keep only one).
      action.skip || action.fromHand || action.earlierCopy
        ? []
        : action.fromDrink
          ? (action.handCardIds ?? []).filter(
              (id) => !isFixtureCard(fixtureCard(id), action.cardId),
            )
          : [
              ...(action.handCardIds ?? [action.cardId]),
              ...(action.drawnCardIds ?? []),
            ],
    ),
    // Cards the game drew but that were never played (nextTurnDraw).
    ...(capture.extraCardIds ?? []),
  ];
  // IdolConfig drops a customization it doesn't know, so check them here.
  for (const [cardId, value] of Object.entries(capture.cardCustomizations ?? {})) {
    assert.ok(cardIds.includes(Number(cardId)), `customized ${cardId} not in deck`);
    if (Array.isArray(value)) {
      const copies = cardIds.filter((id) => id == cardId).length;
      assert.equal(value.length, copies, `customized ${cardId}: one entry per copy`);
    }
    for (const c11n of [value].flat()) {
      for (const [id, level] of Object.entries(c11n)) {
        assert.ok(Customizations.getById(id), `no customization ${id}`);
        assert.ok(level > 0, `customization ${id} level ${level}`);
      }
    }
  }
  // A copy's customization: an array value gives one per copy, in deck order.
  const seen = {};
  const c11nOf = (id) => {
    // cardCustomizations is keyed by id: a ++ card has none of its own.
    if (fixtureCard(id).level) return undefined;
    const value = capture.cardCustomizations?.[id];
    if (!Array.isArray(value)) return value;
    seen[id] = (seen[id] ?? 0) + 1;
    return value[seen[id] - 1];
  };
  const idol = new IdolConfig({
    // maxStamina: the run's max 体力 when the exam starts below it (a
    // produce exam starts at the 体力 the run had), so heals cap there.
    params: [0, 0, 0, capture.maxStamina ?? capture.initial.stamina],
    startStamina: capture.initial.stamina,
    pItemIds: capture.pItemIds ?? [],
    // engineDrinks: the drinks are held and drunk through the engine.
    pDrinkIds: capture.engineDrinks ? capture.pDrinkIds : undefined,
    skillCardIdGroups: [cardIds],
    // cardCustomizations: { "<cardId>": { "<customizationId>": level } },
    // the カスタマイズ the game showed on that card (カスタマイズ詳細),
    // applied to every copy of the id. When the copies differ, the value is
    // an array with one entry per copy ({} for an uncustomized one), and each
    // action names its copy's customization (action.customizations).
    customizationGroups: [cardIds.map(c11nOf)],
    // memoryAbilities: [{ text, capture, effects }], each メモリーアビリティ
    // the game showed for the loadout's memories, word for word in text,
    // and the effect string it reads as.
    memoryAbilities: (capture.memoryAbilities ?? []).map((a) => {
      assert.ok(a.text && a.capture && a.effects, "memory ability fields");
      return a.effects;
    }),
  });
  const engine = new StageEngine({
    idol,
    defaultCardIds: [],
    typeMultipliers: getTypeMultipliers(capture),
    stage: getStage(capture),
  });
  if (!PRODUCE_EXAM_IDS[capture.fixture]) {
    engine.turnManager.generateTurnTypes = () => [...capture.turnTypes];
  }
  return engine;
}

// The customization of a cardMap entry, as { "<customizationId>": level }
// with nothing for none, so it can be compared with a capture's.
function c11nKey(c11n) {
  return JSON.stringify(
    Object.entries(c11n ?? {})
      .filter(([, level]) => level)
      .map(([id, level]) => [String(id), level])
      .sort(),
  );
}

// c11n: only a copy with exactly this customization ({} = none) matches.
function findCopy(state, cardId, hand, c11n) {
  return state[S.cardMap].findIndex(
    (c, index) =>
      isFixtureCard(c, cardId) &&
      (c11n === undefined || c11nKey(c.c11n) == c11nKey(c11n)) &&
      !state[S.removedCards].includes(index) &&
      !state[S.heldCards].includes(index) &&
      !hand.includes(index),
  );
}

function supplyHand(state, action, heldCard) {
  if (action.useReturnedHeldCard) return [heldCard];
  // fromHand: the copy the engine already has in hand (drawn via
  // nextTurnDraw and raised there), not a fresh one.
  if (action.fromHand) {
    const card = state[S.handCards].find(
      (c) =>
        isFixtureCard(state[S.cardMap][c], action.cardId) &&
        (action.customizations === undefined ||
          c11nKey(state[S.cardMap][c].c11n) == c11nKey(action.customizations)),
    );
    assert.ok(card !== undefined, `no card ${action.cardId} in hand`);
    return [card];
  }

  const hand = [];
  // customizations: the played copy's カスタマイズ, so the copy supplied for
  // action.cardId is the one the game played. handCustomizations: one per
  // handCardIds entry (null = any copy), for a copy that stays in hand.
  let named = action.customizations;
  for (const [i, cardId] of (action.handCardIds ?? [action.cardId]).entries()) {
    let c11n = action.handCustomizations?.[i] ?? undefined;
    if (isFixtureCard(fixtureCard(cardId), action.cardId)) {
      c11n ??= named;
      named = undefined;
    }
    let card = findCopy(state, cardId, hand, c11n);
    assert.ok(card >= 0, `no copy of card ${cardId} left`);
    // A copy the engine already drew, if it's the same as the one found, so
    // the copy left in the deck is the one the game left there.
    const same = JSON.stringify(state[S.cardMap][card]);
    const drawn = state[S.handCards].find(
      (c) => !hand.includes(c) && JSON.stringify(state[S.cardMap][c]) == same,
    );
    if (drawn !== undefined) card = drawn;
    hand.push(card);
  }
  return hand;
}

function putInHand(state, hand, wholeHand) {
  // The cards the engine drew that the game's hand doesn't show: the game
  // never drew them, so they go back to the 山札, where effects that look
  // there (a memory ability or 夏夜に咲く思い出+ moving a 眠気 to 除外) find
  // them. That needs the game's whole hand (handCardIds). An action that names
  // only the played card leaves the rest of the hand unknown: the engine's
  // draw stands in for it, and turn-start effects (ダメダメクッキング+'s
  // upgradeHand) have already acted on that stand-in, so it leaves every pile
  // except for extra copies of the cards it names (both 眠気 against the
  // game's one), which still go back.
  const named = (c) =>
    hand.some((h) => isSameSkillCard(state[S.cardMap][h], state[S.cardMap][c]));
  const extra = state[S.handCards].filter(
    (c) => !hand.includes(c) && (wholeHand || named(c)),
  );
  for (const pile of [S.handCards, S.deckCards, S.discardedCards]) {
    state[pile] = state[pile].filter((c) => !hand.includes(c));
  }
  state[S.deckCards].unshift(...extra);
  state[S.handCards] = hand;
}

// A P-drink, as the game used it. One that puts a random card in the hand
// (初星スペシャル青汁) puts the card the game showed, picked through the
// strategy's pickRandomNewCard as Manual play picks it: the card must be one
// the effect can add.
function drinkAsCaptured(engine, state, drink) {
  const pDrink = PDrinks.getById(drink.id);
  assert.equal(pDrink.name, drink.name);
  const strategy = engine.strategy;
  let picks = 0;
  if (drink.addsCardId) {
    strategy.pickRandomNewCard = (s, ids) => {
      picks++;
      const index = ids.indexOf(drink.addsCardId);
      assert.ok(index >= 0, `${drink.addsCardId} can't be added by ${drink.name}`);
      return index;
    };
  }
  try {
    engine.effectManager.triggerEffects(state, pDrink.actions);
    if (drink.addsCardId) assert.equal(picks, 1, `${drink.name} added no card`);
  } finally {
    delete strategy.pickRandomNewCard;
  }
}

// engineDrinks: each drink is drunk through the engine, from those held,
// at the point the game showed (before the action it's listed on).
function drinkThroughEngine(engine, state, drinks) {
  for (const drink of drinks) {
    assert.equal(PDrinks.getById(drink.id).name, drink.name);
    const index = engine.getHeldPDrinks(state).indexOf(drink.id);
    assert.ok(index >= 0, `P-drink ${drink.name} not held`);
    state = engine.usePDrink(state, index);
  }
  return state;
}

// The cards a hold puts in 保留, in the order the ログ lists them:
// hold.selectedIds when the play holds more than one (本領発揮: 「…」を捨札から
// 1枚保留に移動, twice), else hold.selectedId.
function heldIds(hold) {
  return hold.selectedIds ?? [hold.selectedId];
}

function holdAsCaptured(hold, onHold) {
  return {
    pickCardsToHold(state, candidates, count, optional) {
      assert.ok(hold, "held a card the capture didn't");
      const ids = heldIds(hold);
      if (hold.selectedIds) {
        // A choice of up to count cards (…を最大2枚): the game's pick may
        // be fewer only when the choice is optional.
        assert.ok(ids.length <= count, `held ${ids.length} of ${count}`);
        assert.ok(optional || ids.length == count, `held ${ids.length} of ${count}`);
      } else {
        assert.equal(count, 1);
        assert.equal(optional, false);
      }
      const candidateIds = candidates.map((c) => fixtureCardOf(state[S.cardMap][c]));
      // No candidateIds: the game showed which card went to 保留 but not
      // the order it offered them in (a hold from 山札/捨札, e.g. ほっと緑茶).
      // Pick it by id; copies that differ (growth, customizations) can't be
      // told apart, so they fail rather than guess.
      if (hold.candidateIds) {
        assert.deepEqual(candidateIds, hold.candidateIds);
      }
      const choices = [];
      for (const id of ids) {
        const open = candidates
          .map((c, i) => i)
          .filter(
            (i) => !choices.includes(i) && isFixtureCard(fixtureCard(candidateIds[i]), id),
          );
        assert.ok(open.length > 0, `no ${id} to hold`);
        if (!hold.candidateIds) {
          const entries = new Set(
            open.map((i) => JSON.stringify(state[S.cardMap][candidates[i]])),
          );
          assert.equal(entries.size, 1, `copies of ${id} differ`);
        }
        choices.push(open[0]);
        onHold(candidates[open[0]]);
      }
      return choices;
    },
  };
}

// useFree: { selectedIds }, the cards a 使用準備 played (高みへ羽ばたく一番星:
// 「…」を使用準備), picked by id from the piles the engine offers.
function useFreeAsCaptured(useFree, onUse) {
  return {
    pickCardsToUseFree(state, cards, num = 1) {
      assert.ok(useFree, "used a card the capture didn't");
      const ids = useFree.selectedIds;
      assert.ok(ids.length <= num, `used ${ids.length} of ${num}`);
      const choices = [];
      for (const id of ids) {
        const open = cards
          .map((c, i) => i)
          .filter((i) => !choices.includes(i) && isFixtureCard(state[S.cardMap][cards[i]], id));
        assert.ok(open.length > 0, `no ${id} to use`);
        choices.push(open[0]);
      }
      onUse();
      return choices;
    },
  };
}

// grow.selectedIds: the cards a pick grows (恩に報いる一番星: 「…」を成長 for
// each card the player chose, up to 2), by id, in the order the ログ lists
// them. The pick can come at a turn's start, so it is answered on the action
// whose play or skip ends the turn before it.
function growAsCaptured(grow, onGrow) {
  return {
    pickCardsToGrow(state, candidates, count, optional) {
      assert.ok(grow, "grew cards by a pick the capture didn't");
      const ids = grow.selectedIds;
      assert.ok(ids.length <= count, `grew ${ids.length} of ${count}`);
      assert.ok(optional || ids.length == count, `grew ${ids.length} of ${count}`);
      const candidateIds = candidates.map((c) => fixtureCardOf(state[S.cardMap][c]));
      const choices = [];
      for (const id of ids) {
        const open = candidates
          .map((c, i) => i)
          .filter(
            (i) => !choices.includes(i) && isFixtureCard(fixtureCard(candidateIds[i]), id),
          );
        assert.ok(open.length > 0, `no ${id} to grow`);
        // Copies that differ (growth, customizations) can't be told apart
        // from the ログ's name, so they fail rather than guess.
        const entries = new Set(
          open.map((i) => JSON.stringify(state[S.cardMap][candidates[i]])),
        );
        assert.equal(entries.size, 1, `copies of ${id} differ`);
        choices.push(open[0]);
      }
      onGrow();
      return choices;
    },
  };
}

// toTop.selectedIds: the cards a pick moves to the 山札 top (好きを集める一番星:
// 「…」を山札から1枚山札の一番上に移動 for each card the player chose), by id,
// in the order the ログ lists them, so the last is on top.
// toHand.selectedIds: the cards a pick moves to the hand (初星黒酢:
// 「…」を山札から1枚手札に移動), by id, in the order the ログ lists them.
function movedAsCaptured(method, where, move, onMove) {
  return {
    [method](state, candidates, count, optional) {
      assert.ok(move, `moved cards to ${where} by a pick the capture didn't`);
      const ids = move.selectedIds;
      assert.ok(ids.length <= count, `moved ${ids.length} of ${count}`);
      assert.ok(optional || ids.length == count, `moved ${ids.length} of ${count}`);
      const candidateIds = candidates.map((c) => fixtureCardOf(state[S.cardMap][c]));
      const choices = [];
      for (const id of ids) {
        const open = candidates
          .map((c, i) => i)
          .filter(
            (i) => !choices.includes(i) && isFixtureCard(fixtureCard(candidateIds[i]), id),
          );
        assert.ok(open.length > 0, `no ${id} to move to ${where}`);
        // Copies that differ (growth, customizations) can't be told apart
        // from the ログ's name, so they fail rather than guess.
        const entries = new Set(
          open.map((i) => JSON.stringify(state[S.cardMap][candidates[i]])),
        );
        assert.equal(entries.size, 1, `copies of ${id} differ`);
        choices.push(open[0]);
      }
      onMove();
      return choices;
    },
  };
}

function toTopAsCaptured(toTop, onMove) {
  return movedAsCaptured("pickCardsToMoveToTopOfDeck", "the 山札 top", toTop, onMove);
}

function toHandAsCaptured(toHand, onMove) {
  return movedAsCaptured("pickCardsToMoveToHand", "the hand", toHand, onMove);
}

// removedFrom: the pile each random 除外 of the action takes its card from
// (止められない想い: ランダムな山札か捨札の眠気を除外に移動; the ログ names it,
// 「眠気」を山札から1枚除外に移動), in order: "deck", "discard" or "hand".
// The engine's random pick is answered with a copy from that pile. Returns
// the undo, which also checks every captured removal happened.
const REMOVE_PILES = { deck: S.deckCards, discard: S.discardedCards, hand: S.handCards };
function removeAsCaptured(engine, removedFrom, turn) {
  if (!removedFrom) return () => {};
  const manager = engine.cardManager;
  const remove = manager.removeCardByTarget;
  let removes = 0;
  manager.removeCardByTarget = function (s, targetRule) {
    const name = removedFrom[removes++];
    const pile = REMOVE_PILES[name];
    assert.ok(pile, `turn ${turn}: random 除外 ${removes} not captured (${name})`);
    const strategy = engine.strategy;
    const had = Object.hasOwn(strategy, "pickRandomCard");
    const pick = strategy.pickRandomCard;
    strategy.pickRandomCard = (st, cards) => {
      const at = cards.findIndex((c) => st[pile].includes(c));
      assert.ok(at >= 0, `turn ${turn}: nothing to 除外 from the ${name}`);
      return at;
    };
    try {
      return remove.call(this, s, targetRule);
    } finally {
      if (had) strategy.pickRandomCard = pick;
      else delete strategy.pickRandomCard;
    }
  };
  return () => {
    delete manager.removeCardByTarget;
    assert.equal(removes, removedFrom.length, `turn ${turn}: random 除外 from a pile`);
  };
}

function replay(capture, play) {
  const engine = createEngine(capture, play);
  const initialState = engine.getInitialState();
  initialState[S.genki] = capture.initial.genki;
  if (capture.drawCardIds) {
    const deck = [];
    for (const cardId of capture.drawCardIds) {
      const card = findCopy(initialState, cardId, deck);
      assert.ok(card >= 0, `no copy of card ${cardId} left`);
      deck.push(card);
    }
    initialState[S.deckCards] = deck.reverse();
  }
  // initialGrowth: { "<cardId>": { "g.score": n } }, growth the ログ shows
  // the cards already had when the exam started (the 成長 lines before turn
  // 1, e.g. from a P-item), added to every copy of the id.
  for (const [cardId, growth] of Object.entries(capture.initialGrowth ?? {})) {
    const copies = initialState[S.cardMap]
      .map((entry, card) => (isFixtureCard(entry, cardId) ? card : -1))
      .filter((card) => card >= 0);
    assert.ok(copies.length > 0, `grown ${cardId} not in deck`);
    for (const card of copies) {
      const entry = initialState[S.cardMap][card];
      const next = { ...entry, growth: { ...entry.growth } };
      for (const [field, value] of Object.entries(growth)) {
        assert.ok(field in G, `no growth field ${field}`);
        next.growth[G[field]] = (next.growth[G[field]] ?? 0) + value;
      }
      initialState[S.cardMap][card] = next;
    }
  }
  let state = engine.startStage(initialState);
  engine.logger.disable();

  // afterStageStart: the state the ログ shows once turn 1 has started, when a
  // start-of-turn P-item (e.g. 星のリトルプリンス) has already changed it.
  for (const [field, value] of Object.entries(
    capture.afterStageStart ?? capture.initial,
  )) {
    assert.equal(state[S[field]], value, `initial ${field}`);
  }

  let heldCard;
  for (let [i, action] of play.actions.entries()) {
    const turn = i + 1;
    // A drink before the play (初星黒酢: 「…」を山札から手札に移動) picks
    // too: answer it from this action's capture, not the last one's.
    let toTops = 0;
    let toHands = 0;
    engine.strategy = {
      ...engine.strategy,
      ...toTopAsCaptured(action.toTop, () => toTops++),
      ...toHandAsCaptured(action.toHand, () => toHands++),
    };
    if (capture.engineDrinks && action.drinksBefore) {
      state = drinkThroughEngine(engine, state, action.drinksBefore);
      action = { ...action, drinksBefore: undefined };
    }
    let grows = 0;
    const onGrow = () => grows++;
    let freeUses = 0;
    const onUseFree = () => freeUses++;
    const unremove = removeAsCaptured(engine, action.removedFrom, turn);
    if (action.skip) {
      engine.strategy = {
        ...holdAsCaptured(undefined, () => {}),
        ...growAsCaptured(action.grow, onGrow),
        ...useFreeAsCaptured(action.useFree, onUseFree),
        ...toTopAsCaptured(undefined, () => {}),
        ...toHandAsCaptured(undefined, () => {}),
      };
      // Drinks taken on a turn whose card play was skipped.
      for (const drink of action.drinksBefore ?? []) {
        const pDrink = PDrinks.getById(drink.id);
        assert.equal(pDrink.name, drink.name);
        engine.effectManager.triggerEffects(state, pDrink.actions);
      }
      state = engine.endTurn(state);
      unremove();
      assert.equal(state[S.turnsElapsed], action.turnsElapsed ?? turn);
      assert.equal(grows, action.grow ? 1 : 0, `turn ${turn} grow picks`);
      assert.equal(freeUses, action.useFree ? 1 : 0, `turn ${turn} 使用準備 picks`);
      for (const [field, value] of Object.entries(action.expected)) {
        assert.equal(state[S[field]], value, `turn ${turn} ${field} (skip)`);
      }
      continue;
    }
    assert.equal(skillCardOf(fixtureCard(action.cardId)).name, action.name);

    // drinksBeforeHand: drinks the game showed before the hand the play
    // came from (ミックススムージー redraws the hand), so they act on the
    // engine's hand before the captured one is supplied.
    for (const drink of action.drinksBeforeHand ?? []) {
      const pDrink = PDrinks.getById(drink.id);
      assert.equal(pDrink.name, drink.name);
      engine.effectManager.triggerEffects(state, pDrink.actions);
    }

    let hand;
    if (capture.drawCardIds) {
      hand = state[S.handCards];
      const cardIds = hand.map((c) => fixtureCardOf(state[S.cardMap][c]));
      assert.deepEqual(
        cardIds,
        action.handCardIds,
        `turn ${turn} hand (${action.handCapture})`,
      );
    } else if (action.fromDrink) {
      // The card a drink just put in the hand, with the hand the game showed
      hand = supplyHand(state, {
        handCardIds: (action.handCardIds ?? []).filter(
          (id) => !isFixtureCard(fixtureCard(id), action.cardId),
        ),
      });
      putInHand(state, hand, action.handCardIds !== undefined);
      // drinkDrawnCardIds: the cards the drinks draw, as the ログ shows them
      // (センブリソーダ: 「…」を1枚山札から引いた), put on top of the 山札
      // first so the drinks draw those copies.
      for (const cardId of [...(action.drinkDrawnCardIds ?? [])].reverse()) {
        const drawn = findCopy(state, cardId, state[S.handCards]);
        assert.ok(drawn >= 0, `turn ${turn}: no copy of card ${cardId} left for the drink to draw`);
        for (const pile of [S.deckCards, S.discardedCards]) {
          state[pile] = state[pile].filter((c) => c != drawn);
        }
        state[S.deckCards].push(drawn);
      }
      for (const drink of action.drinksBefore ?? []) {
        drinkAsCaptured(engine, state, drink);
      }
      hand = state[S.handCards];
    } else {
      hand = supplyHand(state, action, heldCard);
      putInHand(state, hand, action.handCardIds !== undefined);
    }
    const played = (c) =>
      isFixtureCard(state[S.cardMap][c], action.cardId) &&
      (action.customizations === undefined ||
        c11nKey(state[S.cardMap][c].c11n) == c11nKey(action.customizations));
    const card = action.useReturnedHeldCard
      ? heldCard
      : action.fromDrink
        ? hand.findLast(played)
        : hand.find(played);
    assert.ok(card !== undefined, `turn ${turn}: no ${action.cardId} in hand as played`);
    for (const [field, value] of Object.entries(action.growthBefore ?? {})) {
      assert.equal(
        state[S.cardMap][card].growth[G[field]],
        value,
        `turn ${turn} ${field} (${action.growthCapture})`,
      );
    }

    // スキルカードサポート, as many levels as the card showed badges.
    for (let n = 0; n < (action.supportUpgrades ?? 0); n++) {
      engine.cardManager.supportUpgrade(state, card);
    }

    // hold.from: the pile the ログ says the held card came from (ほっと緑茶:
    // 「スターライト」を捨札から1枚保留に移動). The harness supplies hands
    // itself, so the engine's piles don't hold what the game's did: put a
    // copy of the card in that pile before the drink.
    if (action.hold?.from) {
      assert.ok(!action.fromDrink, `turn ${turn}: hold.from with fromDrink`);
      const pile = { deck: S.deckCards, discarded: S.discardedCards }[
        action.hold.from
      ];
      assert.ok(pile, `turn ${turn}: hold.from ${action.hold.from}`);
      const placed = [];
      for (const id of heldIds(action.hold)) {
        const copy = findCopy(state, id, [...hand, ...placed]);
        assert.ok(copy >= 0, `turn ${turn}: no ${id} to hold`);
        for (const p of [S.deckCards, S.discardedCards]) {
          state[p] = state[p].filter((c) => c != copy);
        }
        state[pile].push(copy);
        placed.push(copy);
      }
    }
    let holds = 0;
    engine.strategy = {
      ...holdAsCaptured(action.hold, (held) => {
        holds++;
        heldCard = held;
      }),
      ...growAsCaptured(action.grow, onGrow),
      ...useFreeAsCaptured(action.useFree, onUseFree),
      ...toTopAsCaptured(action.toTop, () => toTops++),
      ...toHandAsCaptured(action.toHand, () => toHands++),
    };
    // Cards the play draws, as the game showed them: put copies on top of
    // the deck so the engine draws the same ones.
    for (const cardId of [...(action.drawnCardIds ?? [])].reverse()) {
      const drawn = findCopy(state, cardId, hand);
      assert.ok(drawn >= 0, `no copy of card ${cardId} left to draw`);
      for (const pile of [S.deckCards, S.discardedCards]) {
        state[pile] = state[pile].filter((c) => c != drawn);
      }
      state[S.deckCards].push(drawn);
    }
    // redrawnCardIds: cards the play draws after its drawnCardIds empty the
    // 山札 and the 捨札 is shuffled into it (a card discarded earlier in the
    // same play can come back, as after 仕切り直し+). The rest of the 山札
    // goes to the 捨札 first, so the drawn cards are all that's left, and
    // the reshuffle puts the named cards on top in the order drawn.
    let recycle;
    if (action.redrawnCardIds) {
      const top = action.drawnCardIds ?? [];
      const keep = state[S.deckCards].slice(state[S.deckCards].length - top.length);
      const rest = state[S.deckCards].filter((c) => !keep.includes(c));
      state[S.discardedCards].push(...rest);
      state[S.deckCards] = keep;
      const manager = engine.cardManager;
      recycle = manager.recycleDiscards;
      let reshuffles = 0;
      manager.recycleDiscards = function (s) {
        recycle.call(this, s);
        reshuffles++;
        assert.equal(reshuffles, 1, `turn ${turn}: one reshuffle`);
        for (const cardId of [...action.redrawnCardIds].reverse()) {
          const at = s[S.deckCards].findLastIndex(
            (c) => isFixtureCard(s[S.cardMap][c], cardId),
          );
          assert.ok(at >= 0, `turn ${turn}: no ${cardId} in 捨札 to redraw`);
          const [copy] = s[S.deckCards].splice(at, 1);
          s[S.deckCards].push(copy);
        }
      };
    }
    // movedCardIds: the cards a play moves to the 山札 top at random
    // (天賦の才+: 「…」を山札から1枚山札の一番上に移動), in the order the ログ
    // lists them, so the last is on top. The engine's random pick is answered,
    // as Manual play answers it, with those copies: from the 山札 where it has
    // one.
    let moves = 0;
    if (action.movedCardIds) {
      const moveToTop = engine.cardManager.moveToTopOfDeckByTarget;
      engine.cardManager.moveToTopOfDeckByTarget = function (s, targetRule, num = 1) {
        assert.equal(num, action.movedCardIds.length, `turn ${turn}: cards moved`);
        return moveToTop.call(this, s, targetRule, num);
      };
      engine.strategy.pickRandomCard = (s, cards) => {
        const cardId = action.movedCardIds[moves++];
        assert.ok(cardId != null, `turn ${turn}: more random moves than captured`);
        const match = (c) => isFixtureCard(s[S.cardMap][c], cardId);
        const inDeck = cards.findIndex((c) => match(c) && s[S.deckCards].includes(c));
        const pick = inDeck >= 0 ? inDeck : cards.findIndex(match);
        assert.ok(pick >= 0, `turn ${turn}: no ${cardId} to move to the 山札 top`);
        return pick;
      };
    }
    if (!action.fromDrink) {
      for (const drink of action.drinksBefore ?? []) {
        drinkAsCaptured(engine, state, drink);
      }
    }
    if (action.playedName) {
      assert.equal(
        skillCardOf(state[S.cardMap][card]).name,
        action.playedName,
        `turn ${turn}: played as`,
      );
    }
    // nextTurnDraw: the hand the ログ shows the next turn drawing, put on
    // top of the deck so start-of-turn effects (発動予約) act on it.
    // { cardId, fromHand }: a card in this turn's hand, unplayed, that the
    // next turn draws again. It can only be drawn after the turn ends and
    // discards the hand, so then the whole draw goes on top of the deck at
    // that discard, and its copies are found there.
    const placeNextTurnDraw = (s, hand) => {
      const drawn = [];
      for (const entry of action.nextTurnDraw) {
        const cardId = entry.cardId ?? entry;
        const copy = findCopy(s, cardId, [...drawn, ...hand]);
        assert.ok(copy >= 0, `turn ${turn}: no copy of card ${cardId} to draw`);
        // { cardId, supportUpgrades }: スキルカードサポート raised it as it
        // was drawn (the badge on the card in hand).
        for (let n = 0; n < (entry.supportUpgrades ?? 0); n++) {
          engine.cardManager.supportUpgrade(s, copy);
        }
        drawn.push(copy);
      }
      for (const pile of [S.deckCards, S.discardedCards]) {
        s[pile] = s[pile].filter((c) => !drawn.includes(c));
      }
      s[S.deckCards].push(...[...drawn].reverse());
    };
    let discardHand;
    let placed = false;
    if (action.nextTurnDraw) {
      const inHand = action.nextTurnDraw.some((entry) => entry.fromHand);
      if (inHand) {
        const manager = engine.cardManager;
        discardHand = manager.discardHand;
        manager.discardHand = function (s) {
          discardHand.call(this, s);
          if (!placed) placeNextTurnDraw(s, []);
          placed = true;
        };
      } else {
        placeNextTurnDraw(state, [card]);
        placed = true;
      }
    }
    // scoreBeforeTurnEnd: the score the HUD showed after the play, before
    // the turn-end effects (好印象 and the like) add theirs. The play may end
    // the turn itself, so it's read as the turn starts to end.
    let scoreBeforeTurnEnd;
    const turnEnd = engine.turnManager.endTurn;
    if (action.scoreBeforeTurnEnd != null) {
      engine.turnManager.endTurn = function (s) {
        scoreBeforeTurnEnd ??= s[S.score];
        return turnEnd.call(this, s);
      };
    }
    assert.ok(engine.isCardUsable(state, card), `turn ${turn}: usable`);
    try {
      state = engine.useCard(state, card);
    } finally {
      if (action.scoreBeforeTurnEnd != null) delete engine.turnManager.endTurn;
      if (recycle) delete engine.cardManager.recycleDiscards;
      if (action.movedCardIds) {
        delete engine.cardManager.moveToTopOfDeckByTarget;
        delete engine.strategy.pickRandomCard;
      }
      if (discardHand) delete engine.cardManager.discardHand;
    }
    unremove();
    assert.ok(!action.nextTurnDraw || placed, `turn ${turn}: the turn ended, for nextTurnDraw`);
    assert.equal(moves, action.movedCardIds?.length ?? 0, `turn ${turn}: random moves to the 山札 top`);
    if (action.scoreBeforeTurnEnd != null) {
      assert.equal(
        scoreBeforeTurnEnd ?? state[S.score],
        action.scoreBeforeTurnEnd,
        `turn ${turn} score before turn end (${action.capture})`,
      );
    }

    assert.equal(holds, action.hold ? heldIds(action.hold).length : 0);
    assert.equal(grows, action.grow ? 1 : 0, `turn ${turn} grow picks`);
    assert.equal(freeUses, action.useFree ? 1 : 0, `turn ${turn} 使用準備 picks`);
    assert.equal(toTops, action.toTop ? 1 : 0, `turn ${turn} picks to the 山札 top`);
    assert.equal(toHands, action.toHand ? 1 : 0, `turn ${turn} picks to the hand`);
    assert.equal(state[S.turnsElapsed], action.turnsElapsed ?? turn, `action ${turn} turnsElapsed`);
    if (action.heldCardIds) {
      const heldIds = state[S.heldCards].map((c) => fixtureCardOf(state[S.cardMap][c]));
      assert.deepEqual(heldIds, action.heldCardIds);
    }
    if (action.returnedHeldCardId) {
      assert.ok(
        isFixtureCard(state[S.cardMap][heldCard], action.returnedHeldCardId),
        "returned held card",
      );
      assert.ok(state[S.handCards].includes(heldCard), "held card in hand");
    }
    for (const [field, value] of Object.entries(action.expected)) {
      // removedCardIds: the ids in 除外 after the turn, sorted, as the ログ
      // shows cards moved there (e.g. 「眠気」 from 山札 to 除外).
      if (field == "removedCardIds") {
        const ids = state[S.removedCards]
          .map((c) => fixtureCardOf(state[S.cardMap][c]))
          .sort(compareFixtureCards);
        assert.deepEqual(ids, value, `turn ${turn} 除外 (${action.capture})`);
        continue;
      }
      // handCardIds: the ids in the 手札 after the play, sorted, as the ログ
      // shows the cards drawn.
      if (field == "handCardIds") {
        const ids = state[S.handCards]
          .map((c) => fixtureCardOf(state[S.cardMap][c]))
          .sort(compareFixtureCards);
        assert.deepEqual(ids, value, `turn ${turn} 手札 (${action.capture})`);
        continue;
      }
      assert.ok(field in S, `turn ${turn}: no field ${field}`);
      assert.equal(
        state[S[field]],
        value,
        `turn ${turn} ${field} (${action.capture})`,
      );
    }
  }

  if (play.terminalAttribute !== undefined) {
    const attribute =
      capture.initialAttribute + Math.min(state[S.score], capture.targetGain);
    assert.equal(attribute, play.terminalAttribute, "terminal attribute");
  }
}

for (const capture of hasIngameFixtures
  ? FIXTURES.map((name) => ({ ...loadIngameFixture(name), fixture: name }))
  : []) {
  for (const play of capture.plays) {
    test(`in-game ${capture.stage}: ${play.id}`, () => replay(capture, play));
  }
}
