import { test } from "node:test";
import assert from "node:assert/strict";
import { StageEngine, StagePlayer, STRATEGIES, resetRand, IdolConfig, IdolStageConfig, StageConfig } from "gakumas-engine";
import {
  MAX_ENTRIES_PER_DAY,
  getMyEntry,
  listEventBoard,
  submitEntry,
} from "../../../../gakumas-tools/utils/eventEntries.js";
import { recordingCallback } from "../../../../gakumas-tools/utils/eventReplay.js";
import { EVENTS, eventStatus, getEvent } from "../../../../gakumas-tools/utils/events.js";

// Just enough of a MongoDB collection for these queries.
function matches(doc, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (value && typeof value == "object" && "$ne" in value) return doc[key] !== value.$ne;
    if (value && typeof value == "object" && "$gt" in value) return doc[key] != null && doc[key] > value.$gt;
    return doc[key] === value;
  });
}

function fakeDb() {
  const collections = {};
  return {
    collections,
    collection: (name) =>
      (collections[name] ??= {
        docs: [],
        async findOne(filter) {
          return this.docs.find((doc) => matches(doc, filter)) ?? null;
        },
        async insertOne(doc) {
          if (this.docs.some((d) => d._id === doc._id)) throw { code: 11000 };
          this.docs.push({ ...doc });
        },
        async updateOne(filter, { $set }) {
          const doc = this.docs.find((d) => matches(d, filter));
          if (doc) Object.assign(doc, $set);
          return { matchedCount: doc ? 1 : 0 };
        },
        async countDocuments(filter) {
          return this.docs.filter((doc) => matches(doc, filter)).length;
        },
        find(filter) {
          let found = this.docs.filter((doc) => matches(doc, filter));
          const cursor = {
            sort(spec) {
              found = [...found].sort((a, b) => {
                for (const [key, dir] of Object.entries(spec)) {
                  if (a[key] < b[key]) return -dir;
                  if (a[key] > b[key]) return dir;
                }
                return 0;
              });
              return cursor;
            },
            limit(n) {
              found = found.slice(0, n);
              return cursor;
            },
            toArray: async () => found,
          };
          return cursor;
        },
      }),
  };
}

const event = {
  ...EVENTS[0],
  opensAt: "2026-12-01T00:00:00Z",
  closesAt: "2026-12-08T00:00:00Z",
};
const during = new Date("2026-12-02T00:00:00Z");

// A replay that scores an entry by its first answer, for the storage rules.
const fakeReplay = async (_event, _loadout, answers) =>
  answers[0] === "bad" ? { error: "unusableCard", at: 0 } : { score: answers[0] };

test("an entry keeps the account's best score, from the replay alone", async () => {
  const db = fakeDb();
  const opts = { name: "Mao", now: during, replay: fakeReplay };
  assert.deepEqual(await submitEntry(db, event, "u1", [500], opts), { score: 500, best: 500, improved: true });
  assert.deepEqual(await submitEntry(db, event, "u1", [300], opts), { score: 300, best: 500, improved: false });
  assert.deepEqual(await submitEntry(db, event, "u1", [700], opts), { score: 700, best: 700, improved: true });
  const mine = await getMyEntry(db, event.id, "u1");
  assert.equal(mine.score, 700);
  assert.deepEqual(mine.answers, [700]);
  assert.equal(mine.tries, 3);
  assert.equal(db.collections.eventEntries.docs.length, 1);
});

test("a refused entry stores nothing but counts toward the day", async () => {
  const db = fakeDb();
  const result = await submitEntry(db, event, "u1", ["bad"], { now: during, replay: fakeReplay });
  assert.equal(result.status, 422);
  assert.equal(result.at, 0);
  assert.equal(await getMyEntry(db, event.id, "u1").then((e) => e.score), null);
  assert.deepEqual(await listEventBoard(db, event.id), []);
});

test("entering needs an account, an open event and answers", async () => {
  const db = fakeDb();
  const opts = { now: during, replay: fakeReplay };
  assert.equal((await submitEntry(db, event, null, [1], opts)).status, 401);
  assert.equal((await submitEntry(db, null, "u1", [1], opts)).status, 404);
  assert.equal((await submitEntry(db, event, "u1", [], opts)).status, 400);
  assert.equal((await submitEntry(db, event, "u1", "1", opts)).status, 400);
  for (const now of [new Date("2026-11-30T00:00:00Z"), new Date("2026-12-08T00:00:00Z")]) {
    assert.equal((await submitEntry(db, event, "u1", [1], { ...opts, now })).status, 409);
  }
});

test("each account may enter so many times a day", async () => {
  const db = fakeDb();
  const opts = { now: during, replay: fakeReplay };
  for (let i = 0; i < MAX_ENTRIES_PER_DAY; i++) {
    assert.ok(!(await submitEntry(db, event, "u1", [i], opts)).error);
  }
  assert.equal((await submitEntry(db, event, "u1", [9999], opts)).status, 429);
  const nextDay = { ...opts, now: new Date("2026-12-03T00:00:00Z") };
  assert.equal((await submitEntry(db, event, "u1", [9999], nextDay)).score, 9999);
});

test("the board ranks each account's best, under its name, first to reach a tie first", async () => {
  const db = fakeDb();
  const at = (h) => ({ replay: fakeReplay, now: new Date(during.getTime() + h * 3600e3) });
  await submitEntry(db, event, "u1", [500], { ...at(0), name: "A" });
  await submitEntry(db, event, "u2", [800], { ...at(1), name: " B " });
  await submitEntry(db, event, "u3", [500], { ...at(2), name: "" });
  await submitEntry(db, event, "u1", [400], { ...at(3), name: "A" });
  const board = await listEventBoard(db, event.id);
  assert.deepEqual(
    board.map(({ rank, name, score }) => [rank, name, score]),
    [[1, "B", 800], [2, "A", 500], [3, null, 500]],
  );
  assert.equal((await getMyEntry(db, event.id, "u3")).rank, 2);
  assert.equal(await getMyEntry(db, event.id, "u9"), null);
  // Nothing on the board says who the account is.
  assert.ok(board.every((row) => !("userId" in row) && !("answers" in row)));
});

test("event 1 is playable by hand and its play replays to its score", async () => {
  const one = getEvent("1");
  assert.equal(eventStatus(one, new Date("2026-11-30T00:00:00Z")), "upcoming");
  const engine = new StageEngine(
    new IdolStageConfig(new IdolConfig(one.loadout), new StageConfig(one.stage), false),
    null,
  );
  const answers = [];
  const strategy = new STRATEGIES.ManualStrategy(
    engine,
    recordingCallback(async (d) =>
      d.type == "CARD_SELECTION"
        ? (d.usableCards[0] ?? null)
        : [...Array(Math.min(d.num, d.cards.length)).keys()],
    answers),
  );
  engine.strategy = strategy;
  resetRand(one.seed);
  const { score } = await new StagePlayer(engine, strategy).play();
  assert.ok(score > 0);

  const db = fakeDb();
  const open = { ...one, opensAt: "2026-01-01T00:00:00Z", closesAt: "2027-01-01T00:00:00Z" };
  const result = await submitEntry(db, open, "u1", answers, { now: during });
  assert.equal(result.score, score);
});

test("every event's stage effects parse and its times are in order", () => {
  for (const e of EVENTS) {
    assert.ok(e.stage.effects.length > 0, e.id);
    assert.ok(new Date(e.opensAt) < new Date(e.closesAt), e.id);
    assert.ok(Number.isSafeInteger(e.seed), e.id);
  }
  assert.equal(new Set(EVENTS.map((e) => e.id)).size, EVENTS.length);
});

test("an event that takes your own loadout checks it, replays on it and shows it with your best", async () => {
  const two = getEvent("2");
  const open = { ...two, opensAt: "2026-01-01T00:00:00Z", closesAt: "2027-01-01T00:00:00Z" };
  const mine = structuredClone(getEvent("1").loadout);
  const opts = { now: during, replay: fakeReplay };
  const db = fakeDb();
  assert.match((await submitEntry(db, open, "u1", [1], opts)).error, /Invalid loadout: shape/);
  const tooStrong = structuredClone(mine);
  tooStrong.params[3] = 999;
  assert.match(
    (await submitEntry(db, open, "u1", [1], { ...opts, loadout: tooStrong })).error,
    /Invalid loadout: stamina/,
  );
  // A fixed-loadout event takes none.
  assert.equal((await submitEntry(db, event, "u1", [1], { ...opts, loadout: mine })).status, 400);

  // Played by hand on the event's seed with the loadout as it will be
  // replayed, then entered: the replay reaches the same score.
  const { loadout } = (await import("../../../../gakumas-tools/utils/eventLoadout.js")).eventLoadout(open, mine);
  const engine = new StageEngine(
    new IdolStageConfig(new IdolConfig(loadout), new StageConfig(open.stage), false),
    null,
  );
  const answers = [];
  const strategy = new STRATEGIES.ManualStrategy(
    engine,
    recordingCallback(async (d) =>
      d.type == "CARD_SELECTION"
        ? (d.usableCards.at(-1) ?? null)
        : [...Array(Math.min(d.num, d.cards.length)).keys()],
    answers),
  );
  engine.strategy = strategy;
  resetRand(open.seed);
  const { score } = await new StagePlayer(engine, strategy).play();
  assert.ok(score > 0);
  const result = await submitEntry(db, open, "u2", answers, { now: during, loadout: mine, name: "B" });
  assert.equal(result.score, score);
  const [row] = await listEventBoard(db, open.id);
  assert.equal(row.score, score);
  assert.deepEqual(row.loadout.skillCardIdGroups, loadout.skillCardIdGroups);
  assert.equal(row.loadout.supportBonus, open.supportBonus);
  assert.deepEqual((await getMyEntry(db, open.id, "u2")).loadout, row.loadout);
});
