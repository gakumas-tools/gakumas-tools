import {
  IdolConfig,
  IdolStageConfig,
  StageConfig,
  StageEngine,
  StagePlayer,
  STRATEGIES,
  resetRand,
} from "gakumas-engine";
import { takeTurn } from "./runStats";

// An event is a stage played by hand on one fixed seed, so every entrant
// gets the same draws. An entry is the list of answers the player gave to
// manual play's prompts, in order: never a score. The site replays those
// answers on the event's seed and keeps the score its own replay reaches,
// so an entry can't claim a score its choices don't make.
//
// An answer is what manual play's prompt took:
// - a card choice: the hand card's index into the play's cards (one of the
//   usable ones), null to end the turn, or { pDrink: i } to drink held
//   P-drink i;
// - a selection (hold, move to hand, move to top of deck, use free): the
//   indices picked from the cards it offered.
// Setting the hand or values to the game's ({ setHand }, { setValues })
// isn't a choice the stage gives, so an entry with one is refused.

// More answers than any stage's turns could take.
export const MAX_ANSWERS = 2000;

const SELECTION_TYPES = new Set([
  "HOLD_SELECTION",
  "MOVE_TO_HAND_SELECTION",
  "MOVE_TO_TOP_OF_DECK_SELECTION",
  "USE_CARD_FREE_SELECTION",
]);

class RefusedPlay extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
}

/**
 * Whether `answer` is one the prompt `decision` could take, as manual play
 * offers it. Returns the reason it isn't, or null.
 */
export function answerProblem(decision, answer, engine) {
  if (decision.type == "CARD_SELECTION") {
    if (answer === null) return null;
    if (Number.isInteger(answer)) {
      return decision.usableCards.includes(answer) ? null : "unusableCard";
    }
    if (
      answer &&
      typeof answer == "object" &&
      Object.keys(answer).length == 1 &&
      Number.isInteger(answer.pDrink)
    ) {
      return engine.canUsePDrink(decision.state, answer.pDrink)
        ? null
        : "unusablePDrink";
    }
    return "notAChoice";
  }
  if (SELECTION_TYPES.has(decision.type)) {
    if (!Array.isArray(answer)) return "notASelection";
    const picked = new Set(answer);
    if (
      picked.size != answer.length ||
      answer.some((i) => !Number.isInteger(i) || i < 0 || i >= decision.cards.length)
    ) {
      return "notASelection";
    }
    const count = decision.optional
      ? answer.length <= decision.num
      : answer.length == decision.num;
    return count ? null : "wrongSelectionCount";
  }
  return "unknownPrompt";
}

/**
 * Wraps manual play's input callback so every answer the player gives is
 * pushed onto `answers`, and an answer the event wouldn't take (setting the
 * hand or values) is never passed on: the prompt is asked again.
 */
export function recordingCallback(inputCallback, answers) {
  return async function record(decision) {
    for (;;) {
      const answer = await inputCallback(decision);
      if (answer?.setHand || answer?.setValues) continue;
      answers.push(answer);
      return answer;
    }
  };
}

function eventEngine(stage, loadout) {
  if (stage?.type == "linkContest") throw new RefusedPlay("linkContest");
  const config = new IdolStageConfig(
    new IdolConfig(loadout),
    new StageConfig(stage),
    !!loadout.enterPercents,
  );
  return new StageEngine(config, null);
}

/**
 * Plays `stage` with `loadout` on `seed`, giving manual play's prompts the
 * answers in `answers`, in order. { score, logs } if every answer is legal
 * where it's given and the stage ends exactly when they run out; otherwise
 * { error, at }, `at` being the index of the answer refused (or
 * answers.length if the stage needed more).
 *
 * The engine's random stream is global, so this must not run alongside
 * another simulation: replayEntry takes its turn for it.
 */
export async function replayAnswers({ stage, loadout, seed, answers }) {
  if (!Array.isArray(answers) || answers.length > MAX_ANSWERS) {
    return { error: "badAnswers", at: 0 };
  }
  if (!Number.isSafeInteger(seed)) return { error: "badSeed", at: 0 };
  let cursor = 0;
  try {
    const engine = eventEngine(stage, loadout);
    const strategy = new STRATEGIES.ManualStrategy(engine, async (decision) => {
      if (cursor >= answers.length) throw new RefusedPlay("shortLog");
      const answer = answers[cursor];
      const problem = answerProblem(decision, answer, engine);
      if (problem) throw new RefusedPlay(problem);
      cursor++;
      return answer;
    });
    engine.strategy = strategy;
    resetRand(seed);
    const result = await new StagePlayer(engine, strategy).play();
    if (cursor != answers.length) return { error: "longLog", at: cursor };
    if (!Number.isFinite(result?.score)) return { error: "noScore", at: cursor };
    return { score: result.score, logs: result.logs };
  } catch (error) {
    if (error instanceof RefusedPlay) return { error: error.reason, at: cursor };
    return { error: "couldNotPlay", at: cursor };
  }
}

/**
 * The score the site gives an entry: its answers replayed on the event's
 * seed, taking turns with the server's other simulations. { score } or
 * { error, at }.
 */
export function replayEntry(event, loadout, answers) {
  return takeTurn(async () => {
    const { score, error, at } = await replayAnswers({
      stage: event.stage,
      loadout,
      seed: event.seed,
      answers,
    });
    return error ? { error, at } : { score };
  });
}
