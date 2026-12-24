import { test } from "node:test";
import assert from "node:assert/strict";
import { countMonthly } from "../../../../gakumas-tools/utils/countUse.js";

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
}

test("a browser counts once a month, and again the next month", () => {
  const sent = [];
  globalThis.fetch = async (url, init) => sent.push(JSON.parse(init.body).event);
  const store = memoryStorage();
  assert.equal(countMonthly("simulatorUser", new Date("2026-11-03T00:00:00Z"), store), true);
  assert.equal(countMonthly("simulatorUser", new Date("2026-11-29T00:00:00Z"), store), false);
  assert.equal(store.getItem("countedMonth:simulatorUser"), "2026-11");
  assert.equal(countMonthly("simulatorUser", new Date("2026-12-01T00:00:00Z"), store), true);
  assert.equal(store.getItem("countedMonth:simulatorUser"), "2026-12");
  assert.deepEqual(sent, [
    "simulatorUser",
    "simulatorUser",
    "simulatorUserReturning",
  ]);
});

test("a browser that skipped a month isn't counted as returning", () => {
  const sent = [];
  globalThis.fetch = async (url, init) => sent.push(JSON.parse(init.body).event);
  const store = memoryStorage();
  countMonthly("simulatorUser", new Date("2026-10-31T23:59:59Z"), store);
  countMonthly("simulatorUser", new Date("2026-12-01T00:00:00Z"), store);
  assert.deepEqual(sent, ["simulatorUser", "simulatorUser"]);
});

test("January returns from December across the year", () => {
  const sent = [];
  globalThis.fetch = async (url, init) => sent.push(JSON.parse(init.body).event);
  const store = memoryStorage();
  countMonthly("simulatorUser", new Date("2026-12-31T23:00:00Z"), store);
  countMonthly("simulatorUser", new Date("2027-01-01T00:00:00Z"), store);
  assert.deepEqual(sent, [
    "simulatorUser",
    "simulatorUser",
    "simulatorUserReturning",
  ]);
});

test("without storage it doesn't count, so the count never runs high", () => {
  const broken = { getItem() { throw new Error("denied"); }, setItem() {} };
  assert.equal(countMonthly("simulatorUser", new Date(), broken), false);
});

test("a browser keeps how it first came to the simulator", async () => {
  const { simulatorEntry } = await import("../../../../gakumas-tools/utils/countUse.js");
  const store = memoryStorage();
  assert.equal(simulatorEntry("shared", store), "shared");
  assert.equal(simulatorEntry("plain", store), "shared");
  const ran = memoryStorage();
  ran.setItem("countedMonth:simulatorUser", "2026-12");
  assert.equal(simulatorEntry("dex", ran), "earlier");
  assert.equal(simulatorEntry("nowhere", memoryStorage()), null);
  const broken = { getItem() { throw new Error("denied"); }, setItem() {} };
  assert.equal(simulatorEntry("plain", broken), null);
});

test("weekly: once a week per browser under its entry, Returning the next week", async () => {
  const { countWeekly } = await import("../../../../gakumas-tools/utils/countUse.js");
  const sent = [];
  globalThis.fetch = async (url, init) => sent.push(JSON.parse(init.body).event);
  const store = memoryStorage();
  // Thu W52, Sun W52, Mon W53 (2026 has 53 weeks), Fri 2027-01-08 (2027-W01).
  assert.equal(countWeekly("Visitor", "shared", new Date("2026-12-24T12:00:00Z"), store), true);
  assert.equal(countWeekly("Visitor", "shared", new Date("2026-12-27T23:59:00Z"), store), false);
  assert.equal(countWeekly("Visitor", "shared", new Date("2026-12-28T00:00:00Z"), store), true);
  assert.equal(countWeekly("Visitor", "shared", new Date("2027-01-08T00:00:00Z"), store), true);
  assert.deepEqual(sent, [
    "simulatorWeekVisitorShared",
    "simulatorWeekVisitorShared",
    "simulatorWeekVisitorSharedReturning",
    "simulatorWeekVisitorShared",
    "simulatorWeekVisitorSharedReturning",
  ]);
});

test("weekly: a skipped week isn't returning, and Visitor and User count apart", async () => {
  const { countWeekly } = await import("../../../../gakumas-tools/utils/countUse.js");
  const sent = [];
  globalThis.fetch = async (url, init) => sent.push(JSON.parse(init.body).event);
  const store = memoryStorage();
  countWeekly("User", "dex", new Date("2026-12-10T00:00:00Z"), store);
  countWeekly("Visitor", "dex", new Date("2026-12-10T00:00:00Z"), store);
  countWeekly("User", "dex", new Date("2026-12-24T00:00:00Z"), store);
  assert.deepEqual(sent, [
    "simulatorWeekUserDex",
    "simulatorWeekVisitorDex",
    "simulatorWeekUserDex",
  ]);
});

test("weekly: without an entry or storage it doesn't count", async () => {
  const { countWeekly } = await import("../../../../gakumas-tools/utils/countUse.js");
  assert.equal(countWeekly("User", null, new Date(), memoryStorage()), false);
  const broken = { getItem() { throw new Error("denied"); }, setItem() {} };
  assert.equal(countWeekly("User", "plain", new Date(), broken), false);
});
