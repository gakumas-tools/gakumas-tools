import { eventLoadout } from "./eventLoadout";
import { MAX_ANSWERS, stepEntry } from "./eventReplay";
import { eventStatus, takesOwnLoadout } from "./events";

// Manual play of an event, stepped here: the browser sends the answers so
// far and gets back only what the next prompt shows (eventReplay.js
// stepAnswers), so the seed never leaves the server. Each step replays the
// play from the start, which takes a few milliseconds, and each account (or,
// signed out, each address) may take so many steps a day: enough to play
// the day's entries many times over, too few to search the draws by script.

export const EVENT_STEPS = "eventSteps";
export const MAX_STEPS_PER_DAY = 5000;
export const MAX_SIGNED_OUT_STEPS_PER_DAY = 1000;

const utcDay = (now) => now.toISOString().slice(0, 10);

/** Counts a step for `who` today; how many it has taken, this one included. */
export async function countStep(db, who, now = new Date()) {
  const day = utcDay(now);
  const _id = `${who}:${day}`;
  const steps = db.collection(EVENT_STEPS);
  await steps.updateOne(
    { _id },
    { $inc: { count: 1 }, $setOnInsert: { who, day, createdAt: now } },
    { upsert: true },
  );
  return (await steps.findOne({ _id }))?.count ?? 1;
}

/**
 * The next step of `event`'s manual play after `answers`, for a signed-in
 * `userId` or a signed-out `address` (a pseudonym). On the event's seed once
 * it's open, and on its practice seed before. { prompt, logs } at a prompt,
 * { score, logs } when the stage ends, or { error, status, at? }.
 */
export async function stepEvent(
  db,
  event,
  {
    userId = null,
    address = null,
    answers,
    loadout: brought = null,
    now = new Date(),
    step = stepEntry,
  },
) {
  if (!event) return { error: "Not found", status: 404 };
  let loadout = event.loadout;
  if (takesOwnLoadout(event)) {
    const checked = eventLoadout(event, brought);
    if (checked.problem) {
      return { error: `Invalid loadout: ${checked.problem}`, status: 400 };
    }
    loadout = checked.loadout;
  } else if (brought != null) {
    return { error: "Event takes no loadout", status: 400 };
  }
  if (!Array.isArray(answers) || answers.length > MAX_ANSWERS) {
    return { error: "Invalid answers", status: 400 };
  }

  const who = userId ? `user:${userId}` : `address:${address ?? "unknown"}`;
  const max = userId ? MAX_STEPS_PER_DAY : MAX_SIGNED_OUT_STEPS_PER_DAY;
  if ((await countStep(db, who, now)) > max) {
    return { error: "Too many steps today", status: 429 };
  }

  const use = eventStatus(event, now) == "upcoming" ? "practice" : "event";
  const result = await step(event, loadout, answers, use);
  if (result.error) {
    return { error: `Refused: ${result.error}`, status: 422, at: result.at };
  }
  return result.prompt
    ? { prompt: result.prompt, logs: result.logs }
    : { score: result.score, logs: result.logs };
}
