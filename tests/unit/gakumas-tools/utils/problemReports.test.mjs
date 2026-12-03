import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_TEXT_LENGTH,
  PROBLEM_REPORTS,
  REPORT_INTERVAL_MS,
  REPORTS_PER_DAY,
  submitReport,
  validateReport,
  waitFor,
} from "../../../../gakumas-tools/utils/problemReports.js";

// Just enough of a MongoDB collection: find on userId and createdAt $gte, insertOne.
function fakeDb() {
  const docs = [];
  return {
    docs,
    collection(name) {
      assert.equal(name, PROBLEM_REPORTS);
      return {
        find(filter) {
          const found = docs.filter(
            (doc) =>
              doc.userId === filter.userId &&
              doc.createdAt >= filter.createdAt.$gte,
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

test("only a signed-in player's report is kept, with their name, and a second one soon after waits", async () => {
  const db = fakeDb();
  const now = new Date("2026-12-03T12:00:00Z");
  assert.deepEqual(await submitReport(db, null, body, {}, now), { error: "Unauthorized", status: 401 });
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
