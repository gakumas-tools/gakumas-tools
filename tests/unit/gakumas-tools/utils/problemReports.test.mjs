import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CRASHES_PER_DAY,
  CRASHES_TOTAL_PER_DAY,
  MAX_TEXT_LENGTH,
  PROBLEM_REPORTS,
  REPORT_INTERVAL_MS,
  REPORTS_PER_DAY,
  SIGNED_OUT_PER_DAY,
  submitReport,
  validateReport,
  waitFor,
} from "../../../../gakumas-tools/utils/problemReports.js";

// Just enough of a MongoDB collection: find on equal fields, $ne and createdAt $gte, insertOne.
function fakeDb() {
  const docs = [];
  return {
    docs,
    collection(name) {
      assert.equal(name, PROBLEM_REPORTS);
      return {
        find(filter) {
          const found = docs.filter((doc) =>
            Object.entries(filter).every(([key, want]) =>
              key == "createdAt"
                ? doc.createdAt >= want.$gte
                : want && typeof want == "object" && "$ne" in want
                  ? doc[key] !== want.$ne
                  : doc[key] === want,
            ),
          );
          return { toArray: async () => found };
        },
        async insertOne(doc) {
          docs.push(doc);
          return { insertedId: `id${docs.length}` };
        },
      };
    },
  };
}

const user = { id: "123", name: "player" };
const body = { text: " The S57 stage misses its first-turn effect ", url: "/simulator?stage=57", locale: "en" };

test("a report keeps its trimmed text, the page, the locale and the loadout", () => {
  const context = { loadout: { stageId: 57 } };
  assert.deepEqual(validateReport({ ...body, context }).report, {
    text: "The S57 stage misses its first-turn effect",
    url: "/simulator?stage=57",
    locale: "en",
    context,
  });
});

test("a report needs text, a path on this site, and a small object for context", () => {
  assert.equal(validateReport({ ...body, text: "   " }).error, "Missing text");
  assert.equal(validateReport({ ...body, text: "x".repeat(MAX_TEXT_LENGTH + 1) }).error, "Text too long");
  assert.equal(validateReport({ ...body, url: "https://evil.example/" }).error, "Invalid url");
  assert.equal(validateReport({ ...body, url: "//evil.example/" }).error, "Invalid url");
  assert.equal(validateReport({ ...body, context: [1] }).error, "Invalid context");
  assert.equal(validateReport({ ...body, context: { big: "x".repeat(40_000) } }).error, "Context too large");
  assert.equal(validateReport({ ...body, locale: "<script>" }).report.locale, null);
  assert.equal(validateReport(null).error, "Invalid body");
});

test("one report every five minutes, and ten a day", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  assert.equal(waitFor([], now), 0);
  assert.equal(waitFor([now - 60_000], now), REPORT_INTERVAL_MS - 60_000);
  assert.equal(waitFor([now - REPORT_INTERVAL_MS], now), 0);
  const ten = Array.from({ length: REPORTS_PER_DAY }, (_, i) => now - 23 * 3_600_000 + i * 3_600_000);
  assert.equal(waitFor(ten, now), 3_600_000);
});

test("a signed-in player's report is kept with their name, and a second one soon after waits", async () => {
  const db = fakeDb();
  const now = new Date("2026-12-03T12:00:00Z");
  assert.deepEqual(await submitReport(db, user, body, { commit: "abc" }, now), { id: "id1" });
  assert.equal(db.docs[0].userId, "123");
  assert.equal(db.docs[0].name, "player");
  assert.equal(db.docs[0].commit, "abc");
  assert.equal(db.docs[0].context, null);
  const again = await submitReport(db, user, body, {}, new Date(now.getTime() + 60_000));
  assert.equal(again.status, 429);
  assert.equal(again.wait, REPORT_INTERVAL_MS - 60_000);
  assert.equal((await submitReport(db, { id: "456" }, body, {}, now)).id, "id2");
  assert.equal((await submitReport(db, user, { ...body, text: "" }, {}, now)).status, 400);
});

test("a signed-out report is kept with only the address's hash, and waits like a signed-in one", async () => {
  const db = fakeDb();
  const now = new Date("2026-12-05T12:00:00Z");
  assert.deepEqual(await submitReport(db, null, body, {}, now), { error: "Unauthorized", status: 401 });
  assert.deepEqual(await submitReport(db, null, body, { ipHash: "a" }, now), { id: "id1" });
  assert.equal(db.docs[0].userId, null);
  assert.equal(db.docs[0].name, null);
  assert.equal(db.docs[0].ipHash, "a");
  const again = await submitReport(db, null, body, { ipHash: "a" }, new Date(now.getTime() + 60_000));
  assert.equal(again.status, 429);
  assert.equal(again.wait, REPORT_INTERVAL_MS - 60_000);
  // Another address, and a signed-in player on the same address, aren't held by it.
  assert.equal((await submitReport(db, null, body, { ipHash: "b" }, now)).id, "id2");
  assert.equal((await submitReport(db, user, body, { ipHash: "a" }, now)).id, "id3");
});

test("signed-out reports stop for the day at the cap; signed-in ones still go through", async () => {
  const db = fakeDb();
  const now = new Date("2026-12-05T12:00:00Z");
  for (let i = 0; i < SIGNED_OUT_PER_DAY; i++) {
    assert.ok((await submitReport(db, null, body, { ipHash: `ip${i}` }, now)).id);
  }
  assert.deepEqual(await submitReport(db, null, body, { ipHash: "new" }, now), {
    error: "Too many reports",
    status: 429,
    wait: null,
  });
  assert.ok((await submitReport(db, user, body, { ipHash: "new" }, now)).id);
  const tomorrow = new Date(now.getTime() + 24 * 3_600_000 + 1);
  assert.ok((await submitReport(db, null, body, { ipHash: "new" }, tomorrow)).id);
});

const crash = {
  text: "Crash: TypeError: Cannot read properties of undefined (reading 'id')",
  url: "/ja/simulator?stage=221",
  locale: "ja",
  crash: true,
  context: { stack: ["at a (https://gktools.ris.moe/_next/static/chunks/1.js:1:2)"] },
};

test("a crash report is kept marked as one; a feedback report can't claim other values", () => {
  assert.equal(validateReport(crash).report.crash, true);
  assert.equal("crash" in validateReport({ ...body, crash: "yes" }).report, false);
});

test("crash reports have their own caps and never hold up a player's feedback", async () => {
  const db = fakeDb();
  const now = new Date("2026-12-24T12:00:00Z");
  for (let i = 0; i < CRASHES_PER_DAY; i++) {
    assert.ok((await submitReport(db, null, crash, { ipHash: "a" }, now)).id);
  }
  assert.equal((await submitReport(db, null, crash, { ipHash: "a" }, now)).status, 429);
  // Feedback right after a crash goes through, and its five minutes don't hold crashes.
  assert.ok((await submitReport(db, null, body, { ipHash: "a" }, now)).id);
  assert.ok((await submitReport(db, user, crash, {}, now)).id);
  assert.ok((await submitReport(db, user, body, {}, now)).id);
  assert.equal(db.docs.filter((doc) => doc.crash).length, CRASHES_PER_DAY + 1);
});

test("crash reports stop for the day at their total, and don't use the signed-out feedback cap", async () => {
  const db = fakeDb();
  const now = new Date("2026-12-24T12:00:00Z");
  for (let i = 0; i < CRASHES_TOTAL_PER_DAY; i++) {
    assert.ok((await submitReport(db, null, crash, { ipHash: `ip${i}` }, now)).id);
  }
  assert.equal((await submitReport(db, user, crash, {}, now)).status, 429);
  for (let i = 0; i < SIGNED_OUT_PER_DAY; i++) {
    assert.ok((await submitReport(db, null, body, { ipHash: `ip${i}` }, now)).id);
  }
});
