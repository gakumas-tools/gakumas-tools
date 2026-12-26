import { test } from "node:test";
import assert from "node:assert/strict";
import { HIDDEN_CARD_IDS, SkillCards } from "gakumas-data";
import {
  ADDITIONS_PER_PAGE,
  additionsMark,
  additionsSince,
  additionsPage,
  newestNames,
  resolveAdditions,
} from "../../../../gakumas-tools/utils/additions.js";
import ADDITIONS from "../../../../packages/gakumas-data/json/additions.json" with { type: "json" };

const baseCard = SkillCards.getAll().find(
  (c) => !c.upgraded && !HIDDEN_CARD_IDS.has(c.id),
);
const upgradedCard = SkillCards.getAll().find((c) => c.upgraded);
const hiddenCard = [...HIDDEN_CARD_IDS][0];

test("a listed day keeps its base entities, not upgraded or hidden ones", () => {
  const days = resolveAdditions([
    {
      date: "2026-01-02",
      skillCards: [baseCard.id, upgradedCard.id, hiddenCard, 999999],
    },
  ]);
  const day = days.find((d) => d.date == "2026-01-02");
  assert.deepEqual(
    day.skillCards.map((c) => c.id),
    [baseCard.id],
  );
});

test("what the list doesn't name goes first, undated", () => {
  const [first] = resolveAdditions([]);
  assert.equal(first.date, null);
  assert.ok(first.skillCards.some((c) => c.id == baseCard.id));
  assert.ok(first.skillCards.every((c) => !c.upgraded));
});

test("an empty day is left out", () => {
  const days = resolveAdditions([{ date: "2026-01-03", skillCards: [hiddenCard] }]);
  assert.ok(!days.some((d) => d.date == "2026-01-03"));
});

// A release's new rows aren't listed until a day is added for them: they
// show as "just added" meanwhile, so nothing here waits on the list.
test("the shipped list has one entry a day, newest first", () => {
  const dates = ADDITIONS.map((d) => d.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.equal(new Set(dates).size, dates.length);
});

test("pages hold ADDITIONS_PER_PAGE days and clamp the page asked", () => {
  const days = Array.from({ length: ADDITIONS_PER_PAGE + 3 }, (_, i) => ({ date: String(i) }));
  assert.deepEqual(additionsPage(days, 1).days.length, ADDITIONS_PER_PAGE);
  assert.deepEqual(additionsPage(days, 2).days.map((d) => d.date), ["20", "21", "22"]);
  assert.equal(additionsPage(days, 99).page, 2);
  assert.equal(additionsPage(days, NaN).page, 1);
  assert.equal(additionsPage([], 1).pages, 1);
});

const day = (date, ids = {}) => ({
  date,
  pIdols: (ids.pIdols || []).map((id) => ({ id })),
  skillCards: (ids.skillCards || []).map((id) => ({ id })),
  pItems: (ids.pItems || []).map((id) => ({ id })),
  stages: (ids.stages || []).map((id) => ({ id })),
});

test("the mark is the newest day and what's still undated", () => {
  const days = [
    day(null, { skillCards: [5] }),
    day("2026-12-07", { skillCards: [1] }),
    day("2026-12-03", { stages: [2] }),
  ];
  assert.deepEqual(additionsMark(days), {
    date: "2026-12-07",
    seen: ["skillCards:5"],
  });
});

test("a first visit counts nothing", () => {
  assert.equal(additionsSince([day("2026-12-07", { pItems: [1] })], null), null);
});

test("counts days after the mark and new undated entries", () => {
  const days = [
    day(null, { skillCards: [9], pItems: [8] }),
    day("2026-12-20", { pIdols: [3], skillCards: [4, 5], stages: [6] }),
    day("2026-12-07", { skillCards: [1] }),
  ];
  const counts = additionsSince(days, { date: "2026-12-07", seen: [] });
  assert.deepEqual(counts, {
    pIdols: 1,
    skillCards: 3,
    pItems: 1,
    stages: 1,
    previews: 0,
    total: 6,
  });
});

test("counts how many of the new entries are announced previews", () => {
  const days = [
    { ...day(null), skillCards: [{ id: 9, preview: true }], pIdols: [{ id: 2, preview: true }] },
    day("2026-12-20", { skillCards: [4] }),
  ];
  const counts = additionsSince(days, { date: "2026-12-07", seen: ["pIdols:2"] });
  assert.equal(counts.total, 2);
  assert.equal(counts.previews, 1);
});

test("an entry seen undated isn't counted again once it gets its day", () => {
  const before = [day(null, { skillCards: [4] }), day("2026-12-07", { skillCards: [1] })];
  const mark = additionsMark(before);
  const after = [day("2026-12-26", { skillCards: [4, 7] }), day("2026-12-07", { skillCards: [1] })];
  assert.equal(additionsSince(after, mark).skillCards, 1);
  assert.equal(additionsSince(before, mark).total, 0);
});

test("newestNames lists the newest day's P-idols, then cards and P-items, once each", () => {
  const card = (id, name) => ({ id, name });
  const days = [
    {
      date: "2026-01-02",
      pIdols: [{ id: 1 }],
      skillCards: [card(2, "A"), card(3, "A"), card(4, "B")],
      pItems: [card(5, "C"), card(6, "D")],
      stages: [],
    },
    { date: "2026-01-01", pIdols: [{ id: 9 }], skillCards: [], pItems: [], stages: [] },
  ];
  const label = (p) => `P${p.id}`;
  assert.deepEqual(newestNames(days, label), ["P1", "A", "B", "C"]);
  assert.deepEqual(newestNames(days, label, 2), ["P1", "A"]);
  assert.deepEqual(newestNames([], label), []);
});
