import { test } from "node:test";
import assert from "node:assert/strict";
import { HIDDEN_CARD_IDS, SkillCards } from "gakumas-data";
import {
  ADDITIONS_PER_PAGE,
  additionsPage,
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
