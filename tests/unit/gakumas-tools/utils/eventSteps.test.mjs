import { test } from "node:test";
import assert from "node:assert/strict";
import { getEvent } from "../../../../gakumas-tools/utils/events.js";
import {
  MAX_SIGNED_OUT_STEPS_PER_DAY,
  MAX_STEPS_PER_DAY,
  stepEvent,
} from "../../../../gakumas-tools/utils/eventSteps.js";

// Just enough of a MongoDB collection for the step counts.
function fakeDb() {
  const docs = new Map();
  return {
    docs,
    collection: () => ({
      async updateOne({ _id }, { $inc, $setOnInsert }, { upsert }) {
        let doc = docs.get(_id);
        if (!doc && upsert) docs.set(_id, (doc = { _id, ...$setOnInsert }));
        for (const [k, v] of Object.entries($inc)) doc[k] = (doc[k] ?? 0) + v;
      },
      async findOne({ _id }) {
        return docs.get(_id) ?? null;
      },
    }),
  };
}

const one = getEvent("1");
const two = getEvent("2");
const before = new Date("2026-11-30T00:00:00Z");
const during = new Date("2026-12-02T00:00:00Z");
// A step that says which seed and loadout it was given.
const seen = [];
const fakeStep = async (event, loadout, answers, use) => {
  seen.push({ use, loadout });
  return answers[0] === "bad"
    ? { error: "unusableCard", at: 0 }
    : answers.length < 2
      ? { prompt: { type: "CARD_SELECTION" }, logs: [] }
      : { score: 123, logs: [] };
};

test("a step answers with the next prompt, or the score at the end, never the seed", async () => {
  const db = fakeDb();
  const step = await stepEvent(db, one, { userId: "u1", answers: [], now: during, step: fakeStep });
  assert.deepEqual(step, { prompt: { type: "CARD_SELECTION" }, logs: [] });
  const end = await stepEvent(db, one, { userId: "u1", answers: [0, null], now: during, step: fakeStep });
  assert.deepEqual(end, { score: 123, logs: [] });
  const refused = await stepEvent(db, one, { userId: "u1", answers: ["bad"], now: during, step: fakeStep });
  assert.deepEqual(refused, { error: "Refused: unusableCard", status: 422, at: 0 });
});

test("before the event opens, play is on its practice seed", async () => {
  const db = fakeDb();
  seen.length = 0;
  await stepEvent(db, one, { address: "a", answers: [], now: before, step: fakeStep });
  await stepEvent(db, one, { address: "a", answers: [], now: during, step: fakeStep });
  assert.deepEqual(seen.map((s) => s.use), ["practice", "event"]);
});

test("each account, or address signed out, may take so many steps a day", async () => {
  const db = fakeDb();
  const day = (who, now) =>
    db.docs.get(`${who}:${now.toISOString().slice(0, 10)}`);
  db.docs.set(`user:u1:2026-12-02`, { count: MAX_STEPS_PER_DAY - 1 });
  db.docs.set(`address:a:2026-12-02`, { count: MAX_SIGNED_OUT_STEPS_PER_DAY - 1 });
  const go = (who) => stepEvent(db, one, { ...who, answers: [], now: during, step: fakeStep });
  assert.ok((await go({ userId: "u1" })).prompt);
  assert.equal((await go({ userId: "u1" })).status, 429);
  assert.ok((await go({ address: "a" })).prompt);
  assert.equal((await go({ address: "a" })).status, 429);
  // Another account, another address, or the next day, steps again.
  assert.ok((await go({ userId: "u2" })).prompt);
  assert.ok((await go({ address: "b" })).prompt);
  const tomorrow = new Date("2026-12-03T00:00:00Z");
  assert.ok((await stepEvent(db, one, { userId: "u1", answers: [], now: tomorrow, step: fakeStep })).prompt);
  assert.equal(day("user:u1", tomorrow).count, 1);
});

test("a step plays the event's loadout, or the checked one the player brings", async () => {
  const db = fakeDb();
  seen.length = 0;
  const twoOpen = new Date("2026-12-09T00:00:00Z");
  const brought = structuredClone(one.loadout);
  assert.equal(
    (await stepEvent(db, one, { userId: "u1", answers: [], loadout: brought, now: during, step: fakeStep })).status,
    400,
  );
  assert.ok((await stepEvent(db, two, { userId: "u1", answers: [], loadout: brought, now: twoOpen, step: fakeStep })).prompt);
  assert.equal(seen.at(-1).loadout.supportBonus, two.supportBonus);
  const over = { ...brought, params: [9999, 0, 0, 30] };
  assert.deepEqual(
    await stepEvent(db, two, { userId: "u1", answers: [], loadout: over, now: twoOpen, step: fakeStep }),
    { error: "Invalid loadout: param", status: 400 },
  );
  assert.equal((await stepEvent(db, null, { answers: [] })).status, 404);
  assert.equal((await stepEvent(db, one, { userId: "u1", answers: "x", now: during, step: fakeStep })).status, 400);
});
