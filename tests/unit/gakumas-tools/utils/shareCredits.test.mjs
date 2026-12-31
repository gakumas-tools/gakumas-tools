import { test } from "node:test";
import assert from "node:assert/strict";
import { SHARE_CREDITS, setShareCredit } from "../../../../gakumas-tools/utils/shareCredits.js";
import { SHARE_OPENS, shareKey } from "../../../../gakumas-tools/utils/shareOpens.js";

// Two collections in memory, with the few calls setShareCredit makes.
function memoryDb({ opens = [] } = {}) {
  const data = {
    [SHARE_OPENS]: new Map(opens.map((doc) => [doc._id, doc])),
    [SHARE_CREDITS]: new Map(),
  };
  const matches = (doc, filter) =>
    Object.entries(filter).every(([k, v]) => doc[k] === v);
  return {
    data,
    collection(name) {
      const docs = data[name];
      assert.ok(docs, name);
      return {
        async findOne(filter) {
          return [...docs.values()].find((doc) => matches(doc, filter)) ?? null;
        },
        async deleteOne(filter) {
          for (const [id, doc] of docs) if (matches(doc, filter)) docs.delete(id);
        },
        async updateOne(filter, update, { upsert } = {}) {
          assert.equal(upsert, true);
          if (!docs.has(filter._id)) docs.set(filter._id, { _id: filter._id, ...update.$setOnInsert });
        },
      };
    },
  };
}

const query = "stage=1&cards=1-2";
const key = shareKey("simulator", new URLSearchParams(query));
const now = new Date("2026-12-31T00:00:00Z");
const ume = { userId: "u1", name: "Ume", ipHash: "ip-ume", now };

test("a never-opened link is credited to the first signed-in player to share it", async () => {
  const db = memoryDb();
  assert.deepEqual(await setShareCredit(db, { ...ume, query, credit: true }), { status: 200, credited: true });
  assert.deepEqual(db.data[SHARE_CREDITS].get(key), { _id: key, userId: "u1", name: "Ume", at: now });
  // The same loadout in another order is the same link, and stays Ume's.
  const other = { userId: "u2", name: "Saki", ipHash: "ip-ume", now };
  assert.deepEqual(
    await setShareCredit(db, { ...other, query: "cards=1-2&stage=1&lang=ja", credit: true }),
    { status: 200, credited: false },
  );
  assert.equal(db.data[SHARE_CREDITS].get(key).name, "Ume");
});

test("a link someone else opened first can't be credited to whoever passes it on", async () => {
  const db = memoryDb({ opens: [{ _id: key, ipHashes: ["ip-other", "ip-ume"] }] });
  assert.deepEqual(await setShareCredit(db, { ...ume, query, credit: true }), { status: 200, credited: false });
  assert.equal(db.data[SHARE_CREDITS].size, 0);
});

test("link-preview unfurls (no opener) don't stop the credit", async () => {
  const db = memoryDb({ opens: [{ _id: key, unfurls: 2 }] });
  assert.deepEqual(await setShareCredit(db, { ...ume, query, credit: true }), { status: 200, credited: true });
});

test("the maker's own opens don't stop their credit", async () => {
  const db = memoryDb({ opens: [{ _id: key, ipHashes: ["ip-ume", "ip-other"] }] });
  assert.deepEqual(await setShareCredit(db, { ...ume, query, credit: true }), { status: 200, credited: true });
});

test("taking a credit back removes only the player's own", async () => {
  const db = memoryDb();
  await setShareCredit(db, { ...ume, query, credit: true });
  await setShareCredit(db, { userId: "u2", name: "Saki", ipHash: "x", query, credit: false });
  assert.equal(db.data[SHARE_CREDITS].size, 1);
  assert.deepEqual(await setShareCredit(db, { ...ume, query, credit: false }), { status: 200, credited: false });
  assert.equal(db.data[SHARE_CREDITS].size, 0);
});

test("names are cut to length; links with no loadout are refused", async () => {
  const db = memoryDb();
  await setShareCredit(db, { ...ume, name: "a".repeat(200), query, credit: true });
  assert.equal(db.data[SHARE_CREDITS].get(key).name.length, 64);
  for (const bad of ["stage=1", "", null, 5, "cards=" + "1".repeat(16_001)]) {
    assert.equal((await setShareCredit(db, { ...ume, query: bad, credit: true })).status, 400);
  }
});
