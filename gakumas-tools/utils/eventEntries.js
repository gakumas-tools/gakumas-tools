import { MAX_ENTRIES_PER_DAY, eventStatus, takesOwnLoadout } from "./events";
import { eventLoadout } from "./eventLoadout";
import { MAX_ANSWERS, replayEntry } from "./eventReplay";
import { sharerName } from "./sharedRuns";

// Entries to our own events (events.js): one per account per event, its
// best. An entry is the answers the player gave in manual play; its score is
// the one the site's replay of those answers on the event's seed reaches,
// never one the browser sends. Entering needs a signed-in account, and each
// account may send so many entries a day, which is what keeps one player
// from flooding the replay. In an event that takes the player's own
// loadout, the entry carries it too: it's checked against the event's limits,
// replayed on, and kept with the best, which the board shows.

export const EVENT_ENTRIES = "eventEntries";
export { MAX_ENTRIES_PER_DAY };
export const EVENT_BOARD_MAX = 100;
// The site's commit, which scored an entry: when it changes, an open event's
// entries are replayed again (rescoreEntries).
export const SITE_VERSION = process.env.RENDER_GIT_COMMIT || null;
// How many entries one re-score replays at most; the rest wait for the next.
export const RESCORE_MAX = 500;

const entryId = (eventId, userId) => `${eventId}:${userId}`;
const utcDay = (now) => now.toISOString().slice(0, 10);

/**
 * Enters `answers` in `event` for the user: replays them (on `loadout`, the
 * player's own, if the event takes one), and keeps the score if it beats
 * the account's best. { score, best, improved } or { error, status, at? }.
 */
export async function submitEntry(
  db,
  event,
  userId,
  answers,
  {
    loadout: brought = null,
    name = null,
    now = new Date(),
    replay = replayEntry,
    version = null,
  } = {},
) {
  if (!userId) return { error: "Unauthorized", status: 401 };
  if (!event) return { error: "Not found", status: 404 };
  if (eventStatus(event, now) != "open") {
    return { error: "Event not open", status: 409 };
  }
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
  if (!Array.isArray(answers) || !answers.length || answers.length > MAX_ANSWERS) {
    return { error: "Invalid answers", status: 400 };
  }

  const entries = db.collection(EVENT_ENTRIES);
  const _id = entryId(event.id, userId);
  const existing = await entries.findOne({ _id });
  const day = utcDay(now);
  const dayCount = existing?.day == day ? existing.dayCount : 0;
  if (dayCount >= MAX_ENTRIES_PER_DAY) {
    return { error: "Too many entries today", status: 429 };
  }
  // Counted before the replay, so refused entries count too.
  const count = { day, dayCount: dayCount + 1, updatedAt: now };
  if (!existing) {
    await entries.insertOne({
      _id,
      eventId: event.id,
      userId,
      name: sharerName(name),
      score: null,
      answers: null,
      tries: 0,
      createdAt: now,
      ...count,
    });
  } else {
    await entries.updateOne({ _id }, { $set: count });
  }

  const result = await replay(event, loadout, answers);
  if (result.error) {
    return { error: `Refused: ${result.error}`, status: 422, at: result.at };
  }
  const { score } = result;
  const best = existing?.score ?? null;
  const improved = best == null || score > best;
  const set = { name: sharerName(name), tries: (existing?.tries ?? 0) + 1 };
  if (improved) {
    Object.assign(set, {
      score,
      answers,
      loadout: takesOwnLoadout(event) ? loadout : null,
      version,
      scoredAt: now,
      rescoredFrom: null,
      rescoreError: null,
    });
  }
  await entries.updateOne({ _id }, { $set: set });
  return { score, best: improved ? score : best, improved };
}

/** The event's board: each account's best, highest first, ties by who got it first. */
export async function listEventBoard(db, eventId, limit = EVENT_BOARD_MAX) {
  const count = Math.min(Math.max(1, Math.floor(limit) || 1), EVENT_BOARD_MAX);
  const docs = await db
    .collection(EVENT_ENTRIES)
    .find(
      { eventId, score: { $ne: null } },
      {
        projection: {
          _id: 0,
          name: 1,
          score: 1,
          scoredAt: 1,
          tries: 1,
          loadout: 1,
          rescoredFrom: 1,
          rescoreError: 1,
        },
      },
    )
    .sort({ score: -1, scoredAt: 1 })
    .limit(count)
    .toArray();
  return docs.map(
    ({ name, score, scoredAt, tries, loadout, rescoredFrom, rescoreError }, i) => ({
      rank: i + 1,
      name: name ?? null,
      score,
      scoredAt,
      tries,
      loadout: loadout ?? null,
      rescoredFrom: rescoredFrom ?? null,
      rescoreError: rescoreError ?? null,
    }),
  );
}

/** The user's entry in the event, with the answers (and loadout) of their best, or null. */
export async function getMyEntry(db, eventId, userId) {
  if (!userId) return null;
  const doc = await db
    .collection(EVENT_ENTRIES)
    .findOne({ _id: entryId(eventId, userId) });
  if (!doc) return null;
  const ahead =
    doc.score == null
      ? null
      : await db
          .collection(EVENT_ENTRIES)
          .countDocuments({ eventId, score: { $gt: doc.score } });
  return {
    score: doc.score,
    rank: ahead == null ? null : ahead + 1,
    tries: doc.tries,
    answers: doc.answers,
    loadout: doc.loadout ?? null,
    rescoredFrom: doc.rescoredFrom ?? null,
    rescoreError: doc.rescoreError ?? null,
  };
}

/**
 * Replays again, on this version of the site, each best in the open `event`
 * that another version scored, so a fix to the engine mid-event reaches
 * every entry and not only the ones sent after it. Each account's best
 * answers are replayed on the loadout they were played with. A score that
 * moves keeps the one before it (rescoredFrom) for the board to show; best
 * answers that no longer replay keep their score, with the reason
 * (rescoreError), until the account enters again. Ranks keep the time each
 * best was first reached. { rescored, moved, refused }.
 */
export async function rescoreEntries(
  db,
  event,
  version,
  { now = new Date(), replay = replayEntry, max = RESCORE_MAX } = {},
) {
  const counts = { rescored: 0, moved: 0, refused: 0 };
  if (!version || !event || eventStatus(event, now) != "open") return counts;
  const entries = db.collection(EVENT_ENTRIES);
  const stale = await entries
    .find(
      { eventId: event.id, score: { $ne: null }, version: { $ne: version } },
      { projection: { _id: 1, score: 1, answers: 1, loadout: 1, scoredAt: 1 } },
    )
    .limit(max)
    .toArray();
  for (const doc of stale) {
    const loadout = takesOwnLoadout(event) ? doc.loadout : event.loadout;
    const result = loadout
      ? await replay(event, loadout, doc.answers)
      : { error: "noLoadout" };
    const set = { version, rescoredAt: now };
    if (result.error) {
      set.rescoreError = result.error;
      counts.refused++;
    } else {
      set.rescoreError = null;
      if (result.score != doc.score) {
        set.score = result.score;
        set.rescoredFrom = doc.score;
        counts.moved++;
      }
    }
    // Only if the account hasn't sent a new best meanwhile.
    await entries.updateOne(
      { _id: doc._id, scoredAt: doc.scoredAt, version: { $ne: version } },
      { $set: set },
    );
    counts.rescored++;
  }
  return counts;
}

// One re-score per event and version in this process at a time; page loads
// and board reads wait on the same one.
const rescoring = new Map();

/** rescoreEntries, run once per event and site version in this process. */
export function rescoreOnce(db, event, version = SITE_VERSION) {
  if (!version || !event || eventStatus(event) != "open") {
    return Promise.resolve(null);
  }
  const key = `${event.id}:${version}`;
  if (!rescoring.has(key)) {
    rescoring.set(
      key,
      rescoreEntries(db, event, version).catch((error) => {
        rescoring.delete(key);
        console.error("rescoreEntries", event.id, error);
        return null;
      }),
    );
  }
  return rescoring.get(key);
}
