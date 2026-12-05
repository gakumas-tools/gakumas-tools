import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PENDING_LISTING_KEY,
  PENDING_SHARE_KEY,
  isSignInReturn,
  keepPendingListing,
  keepPendingShare,
  listReturnUrl,
  shareReturnUrl,
  takePendingListing,
  takePendingShare,
} from "../../../../gakumas-tools/utils/pendingListing.js";

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map,
  };
}

const run = {
  id: "r1",
  loadout: { stageId: 208, skillCardIdGroups: [[1, 2]] },
  stats: { median: 12345 },
  derived: { pIdolId: 168 },
};

test("a run kept before sign-in comes back once, for its stage", () => {
  const storage = memoryStorage();
  assert.ok(keepPendingListing(storage, run, 208, 1000));
  assert.deepEqual(takePendingListing(storage, "208", 2000), run);
  assert.equal(takePendingListing(storage, "208", 2000), null);
  assert.equal(storage.map.has(PENDING_LISTING_KEY), false);
});

test("a kept run for another stage, or too old, isn't offered and is dropped", () => {
  const storage = memoryStorage();
  keepPendingListing(storage, run, 208, 0);
  assert.equal(takePendingListing(storage, 209, 1000), null);
  assert.equal(storage.map.has(PENDING_LISTING_KEY), false);
  keepPendingListing(storage, run, 208, 0);
  assert.equal(takePendingListing(storage, 208, 31 * 60 * 1000), null);
});

test("nothing kept, bad JSON or blocked storage give null", () => {
  const storage = memoryStorage();
  assert.equal(takePendingListing(storage, 208), null);
  storage.setItem(PENDING_LISTING_KEY, "{");
  assert.equal(takePendingListing(storage, 208), null);
  const blocked = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
    removeItem() {},
  };
  assert.equal(keepPendingListing(blocked, run, 208), false);
  assert.equal(takePendingListing(blocked, 208), null);
});

test("the return URL keeps the loadout in the query and marks the return", () => {
  assert.equal(
    listReturnUrl("https://gktools.ris.moe/en/simulator?stage=208&cards=1-2"),
    "/en/simulator?stage=208&cards=1-2&list=1",
  );
  assert.equal(
    listReturnUrl("https://gktools.ris.moe/simulator"),
    "/simulator?list=1",
  );
});

test("a run kept for sharing is kept apart from one kept for listing", () => {
  const storage = memoryStorage();
  keepPendingShare(storage, run, 208, 1000);
  assert.equal(takePendingListing(storage, 208, 2000), null);
  assert.deepEqual(takePendingShare(storage, 208, 2000), run);
  assert.equal(storage.map.has(PENDING_SHARE_KEY), false);
  keepPendingShare(storage, run, 208, 0);
  assert.equal(takePendingShare(storage, 208, 31 * 60 * 1000), null);
});

test("the share return URL marks a share return, and only one kind at a time", () => {
  assert.equal(
    shareReturnUrl("https://gktools.ris.moe/en/simulator?stage=208&list=1"),
    "/en/simulator?stage=208&share=1",
  );
  assert.equal(
    listReturnUrl("https://gktools.ris.moe/en/simulator?share=1&stage=208"),
    "/en/simulator?stage=208&list=1",
  );
  assert.ok(isSignInReturn(new URLSearchParams("stage=1&share=1")));
  assert.ok(isSignInReturn(new URLSearchParams("list=1")));
  assert.equal(isSignInReturn(new URLSearchParams("cards=1-2")), false);
  assert.equal(isSignInReturn(null), false);
});
