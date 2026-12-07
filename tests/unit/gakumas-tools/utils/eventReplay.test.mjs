import { test } from "node:test";
import assert from "node:assert/strict";
import {
  StagePlayer,
  STRATEGIES,
  resetRand,
} from "gakumas-engine";
import { Stages } from "gakumas-data";
import {
  answerProblem,
  recordingCallback,
  replayAnswers,
  publicDecision,
  replayEntry,
  stepAnswers,
  stepEntry,
} from "../../../../gakumas-tools/utils/eventReplay.js";
import { eventSeed } from "../../../../gakumas-tools/utils/eventSeed.js";
import { simulateRunStats } from "../../../../gakumas-tools/utils/runStats.js";
import { loadoutFromQuery } from "../../../lib.mjs";

// A loadout from the regression suite (seed1-001), on its own contest stage,
// with 覚悟+ and 潜在能力+ (each asks which card to hold) and three P-drinks,
// so a play has every kind of answer.
const loadout = loadoutFromQuery(
  "stage=95&support_bonus=0.04&params=1246-3942-798-36&items=132-82-53&cards=1-307-784-777-175-398_535-253-801-265-281-91&customizations=-e33x1---e7x1-_-e27x1e36x1----",
);
loadout.skillCardIdGroups[1].push(445, 417, 445, 417);
loadout.customizationGroups[1].push({}, {}, {}, {});
loadout.pDrinkIds = [1, 2, 3];
const stage = Stages.getById(95);
const event = { id: "test", stage, seed: 4242 };
// The seed the site plays the event on.
const seed = eventSeed(event);

// A player who takes the last usable card in hand (ending the turn when
// none is), the first P-drink at its first chance, and the first cards each
// selection offers: what the browser's manual play records for them.
async function playByHand(seed, { fewerPicks = false } = {}) {
  const { StageEngine, IdolConfig, IdolStageConfig, StageConfig } =
    await import("gakumas-engine");
  const engine = new StageEngine(
    new IdolStageConfig(new IdolConfig(loadout), new StageConfig(stage), false),
    null,
  );
  const answers = [];
  let drank = false;
  const player = async (decision) => {
    if (decision.type == "CARD_SELECTION") {
      if (!drank && decision.pDrinks.length) {
        drank = true;
        return { pDrink: 0 };
      }
      return decision.usableCards.at(-1) ?? null;
    }
    const num = Math.min(decision.num, decision.cards.length);
    return [...Array(fewerPicks && decision.optional ? 0 : num).keys()];
  };
  const strategy = new STRATEGIES.ManualStrategy(
    engine,
    recordingCallback(player, answers),
  );
  engine.strategy = strategy;
  resetRand(seed);
  const { score } = await new StagePlayer(engine, strategy).play();
  return { score, answers };
}

test("an entry's answers replayed on the event's seed score what the player's play scored", async () => {
  const played = await playByHand(seed);
  assert.ok(played.answers.length > 10);
  assert.ok(played.answers.some((a) => a?.pDrink === 0));
  assert.ok(played.answers.some(Array.isArray));
  assert.ok(played.score > 0);
  const replayed = await replayEntry(event, loadout, played.answers);
  assert.deepEqual(replayed, { score: played.score });
});

test("the same answers get the same score each time, whatever ran between", async () => {
  const { answers } = await playByHand(seed);
  const first = await replayEntry(event, loadout, answers);
  Math.random();
  await simulateRunStats(loadout, { numRuns: 200 });
  const [second, third] = await Promise.all([
    replayEntry(event, loadout, answers),
    replayEntry(event, loadout, answers),
    simulateRunStats(loadout, { numRuns: 200 }),
  ]);
  assert.deepEqual(second, first);
  assert.deepEqual(third, first);
});

test("an entry is scored by its replay, never by a score it sends", async () => {
  const { answers, score } = await playByHand(seed);
  // Whatever rides along with the answers, only they reach the replay.
  const forged = { answers, score: score * 10 };
  const replayed = await replayEntry(event, loadout, forged.answers);
  assert.equal(replayed.score, score);
});

test("a log that stops before the stage ends is refused", async () => {
  const { answers } = await playByHand(seed);
  const short = answers.slice(0, -1);
  assert.deepEqual(await replayEntry(event, loadout, short), {
    error: "shortLog",
    at: short.length,
  });
});

test("a log with answers left after the stage ends is refused", async () => {
  const { answers } = await playByHand(seed);
  const result = await replayEntry(event, loadout, [...answers, null]);
  assert.deepEqual(result, { error: "longLog", at: answers.length });
});

test("a card that isn't usable there, or a made-up answer, is refused where it's given", async () => {
  const { answers } = await playByHand(seed);
  const at = answers.findIndex((a) => Number.isInteger(a));
  for (const bad of [999, -1, 1.5, "0", { card: 0 }, { setHand: [0] }]) {
    const forged = [...answers];
    forged[at] = bad;
    const result = await replayEntry(event, loadout, forged);
    assert.equal(result.at, at, `answer ${JSON.stringify(bad)}`);
    assert.ok(result.error, `answer ${JSON.stringify(bad)}`);
    assert.equal(result.score, undefined);
  }
});

test("a selection the prompt didn't offer is refused where it's given", async () => {
  const { answers } = await playByHand(seed);
  const at = answers.findIndex(Array.isArray);
  for (const bad of [[], [0, 1], [99], [-1], 0, null]) {
    const forged = [...answers];
    forged[at] = bad;
    const result = await replayEntry(event, loadout, forged);
    assert.equal(result.at, at, `answer ${JSON.stringify(bad)}`);
    assert.equal(result.score, undefined);
  }
});

test("the same answers on another seed don't replay the play", async () => {
  const { answers, score } = await playByHand(seed);
  const other = await replayEntry({ ...event, seed: event.seed + 1 }, loadout, answers);
  assert.ok(other.error || other.score != score);
});

test("a link contest, a bad seed or a huge log is refused", async () => {
  assert.equal(
    (await replayAnswers({ stage: { ...stage, type: "linkContest" }, loadout, seed: 1, answers: [] })).error,
    "linkContest",
  );
  assert.equal(
    (await replayAnswers({ stage, loadout, seed: 1.5, answers: [] })).error,
    "badSeed",
  );
  assert.equal(
    (await replayAnswers({ stage, loadout, seed: 1, answers: Array(5000).fill(null) })).error,
    "badAnswers",
  );
});

test("selections take exactly the number asked, or up to it when optional", () => {
  const decision = { type: "HOLD_SELECTION", cards: [3, 4, 5], num: 2, optional: false };
  assert.equal(answerProblem(decision, [0, 2]), null);
  assert.equal(answerProblem(decision, [0]), "wrongSelectionCount");
  assert.equal(answerProblem(decision, [0, 0]), "notASelection");
  assert.equal(answerProblem(decision, [0, 3]), "notASelection");
  assert.equal(answerProblem({ ...decision, optional: true }, []), null);
  assert.equal(answerProblem({ ...decision, optional: true }, [0, 1, 2]), "wrongSelectionCount");
  assert.equal(answerProblem({ type: "RANDOM_SELECTION" }, []), "unknownPrompt");
  assert.equal(answerProblem({ type: "NEW_CARD_SELECTION" }, []), "unknownPrompt");
});

test("the cards to grow (恩に報いる一番星: up to 2) are a selection like the others", () => {
  const decision = { type: "GROW_SELECTION", cards: [3, 4, 5], num: 2, optional: true };
  assert.equal(answerProblem(decision, [0, 2]), null);
  assert.equal(answerProblem(decision, []), null);
  assert.equal(answerProblem(decision, [0, 1, 2]), "wrongSelectionCount");
  assert.equal(answerProblem(decision, [3]), "notASelection");
});

test("recording leaves out setting the hand or values and asks again", async () => {
  const given = [{ setHand: [1] }, { setValues: { score: 1e9 } }, 7];
  const answers = [];
  const record = recordingCallback(async () => given.shift(), answers);
  assert.equal(await record({ type: "CARD_SELECTION" }), 7);
  assert.deepEqual(answers, [7]);
});

test("the seed played is the event's own mixed with the site's secret, and practice has another", () => {
  assert.ok(Number.isSafeInteger(seed));
  assert.notEqual(seed, event.seed);
  assert.equal(eventSeed(event), seed);
  assert.notEqual(eventSeed(event, "practice"), seed);
  assert.notEqual(eventSeed({ ...event, id: "other" }), seed);
  const secret = process.env.NEXTAUTH_SECRET;
  process.env.NEXTAUTH_SECRET = "another site";
  try {
    assert.notEqual(eventSeed(event), seed);
  } finally {
    if (secret == null) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = secret;
  }
});

test("stepping a play prompt by prompt reaches the score its replay gets, showing no deck", async () => {
  const played = await playByHand(seed);
  const kinds = new Set();
  for (let i = 0; i < played.answers.length; i++) {
    const step = await stepAnswers({ stage, loadout, seed, answers: played.answers.slice(0, i) });
    assert.ok(step.prompt, `prompt ${i}`);
    kinds.add(step.prompt.type);
    assert.equal(step.logs.at(-1).isPending, true);
    if (step.prompt.type != "CARD_SELECTION") {
      // Of the stage's state, only the cards the prompt offers.
      const { state } = step.prompt;
      assert.deepEqual(Object.keys(state), [String(Object.keys(state)[0])]);
      assert.deepEqual(
        Object.keys(Object.values(state)[0]).map(Number).sort(),
        [...step.prompt.cards].sort(),
      );
    } else {
      assert.equal(step.prompt.state, undefined);
    }
  }
  assert.ok(kinds.has("CARD_SELECTION") && kinds.has("HOLD_SELECTION"), [...kinds].join());
  const end = await stepAnswers({ stage, loadout, seed, answers: played.answers });
  assert.equal(end.score, played.score);
  assert.equal(end.prompt, undefined);
  // stepEntry plays the event's seed.
  const last = await stepEntry(event, loadout, played.answers);
  assert.equal(last.score, played.score);
});

test("a step refuses an answer the prompt didn't offer", async () => {
  const { answers } = await playByHand(seed);
  const result = await stepAnswers({ stage, loadout, seed, answers: [...answers.slice(0, 2), 99] });
  assert.deepEqual(result.error && [result.error, result.at], ["unusableCard", 2]);
});

test("a card prompt shows the hand and what's usable, never the stage's state", () => {
  const state = [];
  state[7] = "deck order";
  const shown = publicDecision({
    type: "CARD_SELECTION",
    state,
    handCards: [0, 2],
    usableCards: [2],
    pDrinks: [],
    plan: "sense",
    maxStamina: 30,
  });
  assert.deepEqual(Object.keys(shown).sort(), [
    "fixedDraws", "handCards", "maxStamina", "pDrinks", "plan", "type", "usableCards",
  ]);
  assert.equal(JSON.stringify(shown).includes("deck order"), false);
});
