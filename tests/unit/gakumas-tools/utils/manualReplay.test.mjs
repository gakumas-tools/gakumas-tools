import { test } from "node:test";
import assert from "node:assert/strict";
import {
  IdolConfig,
  IdolStageConfig,
  S,
  StageConfig,
  StageEngine,
  StagePlayer,
  STRATEGIES,
  resetRand,
} from "gakumas-engine";
import { Stages } from "gakumas-data";
import {
  newManualSeed,
  replayingCallback,
} from "../../../../gakumas-tools/utils/manualReplay.js";
import { loadoutFromQuery } from "../../../lib.mjs";

// The loadout eventReplay's tests play (seed1-001 on its own contest stage):
// 覚悟+ and 潜在能力+ ask which card to hold, and three P-drinks, so a play
// has every kind of prompt.
const loadout = loadoutFromQuery(
  "stage=95&support_bonus=0.04&params=1246-3942-798-36&items=132-82-53&cards=1-307-784-777-175-398_535-253-801-265-281-91&customizations=-e33x1---e7x1-_-e27x1e36x1----",
);
loadout.skillCardIdGroups[1].push(445, 417, 445, 417);
loadout.customizationGroups[1].push({}, {}, {}, {});
loadout.pDrinkIds = [1, 2, 3];
const stage = Stages.getById(95);

// A player who drinks the first P-drink at its first chance, sets the hand
// to the deck's first cards at the third card prompt and 好調 to 3 at the
// fifth, takes the last usable card (ending the turn when none is), and
// picks the first cards each selection offers.
function player() {
  let cardPrompts = 0;
  let drank = false;
  return async (decision) => {
    if (decision.type == "CARD_SELECTION") {
      cardPrompts++;
      if (cardPrompts == 3) {
        const n = decision.state[S.handCards].length;
        return { setHand: decision.state[S.deckCards].slice(0, n) };
      }
      if (cardPrompts == 5) return { setValues: { goodConditionTurns: 3 } };
      if (!drank && decision.pDrinks.length) {
        drank = true;
        return { pDrink: 0 };
      }
      return decision.usableCards.at(-1) ?? null;
    }
    const num = Math.min(decision.num, decision.cards.length);
    return [...Array(num).keys()];
  };
}

// Plays the stage on `seed`, replaying `replay` and then asking `ask`, as
// the simulator's manual play does. Each prompt is kept as it was shown
// (its type and state), with every answer given.
async function play(seed, replay, ask) {
  const engine = new StageEngine(
    new IdolStageConfig(new IdolConfig(loadout), new StageConfig(stage), false),
    null,
  );
  const prompts = [];
  const answers = [];
  const shown = async (decision) => {
    prompts.push(JSON.stringify([decision.type, decision.state]));
    return ask(decision);
  };
  const strategy = new STRATEGIES.ManualStrategy(
    engine,
    replayingCallback(shown, replay, answers),
  );
  engine.strategy = strategy;
  resetRand(seed);
  const { score } = await new StagePlayer(engine, strategy).play();
  return { score, answers, prompts };
}

const SEED = 1234567;

test("undo stops at the prompt before, as it was the first time", async () => {
  const first = await play(SEED, [], player());
  const { answers, prompts } = first;
  assert.equal(prompts.length, answers.length);
  assert.ok(answers.some((a) => a?.pDrink === 0));
  assert.ok(answers.some((a) => a?.setHand));
  assert.ok(answers.some((a) => a?.setValues));
  assert.ok(answers.some(Array.isArray));

  for (const kept of answers.keys()) {
    // Undo back to `kept` answers: the next prompt is the one the player
    // answered with answers[kept], with the same hand, draws and values.
    let reached = null;
    let i = kept;
    await play(SEED, answers.slice(0, kept), async (decision) => {
      reached ??= JSON.stringify([decision.type, decision.state]);
      return answers[i++];
    });
    assert.equal(reached, prompts[kept], `undo to ${kept} answers`);
  }
});

test("after an undo, giving the same answers again plays out the same", async () => {
  const first = await play(SEED, [], player());
  const kept = Math.floor(first.answers.length / 2);
  let i = kept;
  const again = await play(
    SEED,
    first.answers.slice(0, kept),
    async () => first.answers[i++],
  );
  assert.equal(again.score, first.score);
  assert.deepEqual(again.answers, first.answers);
});

test("a play on another seed draws differently", async () => {
  const first = await play(SEED, [], player());
  const other = await play(SEED + 1, [], player());
  assert.notEqual(other.prompts[0], first.prompts[0]);
});

test("a new play's seed is a whole number in the seeded RNG's range", () => {
  for (let i = 0; i < 100; i++) {
    const seed = newManualSeed();
    assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32);
  }
});
