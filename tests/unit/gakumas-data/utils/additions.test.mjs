import assert from "node:assert/strict";
import test from "node:test";
import {
  dateAdditions,
  formatAdditions,
  jstDate,
} from "../../../../packages/gakumas-data/utils/additions.js";

const DAYS = [
  { date: "2026-12-07", skillCards: [1], pItems: [], pIdols: [5], stages: [] },
];
const ROWS = {
  skillCards: [{ id: 1 }, { id: 2, upgraded: true }, { id: 3, upgraded: false }],
  pItems: [{ id: 10 }],
  pIdols: [{ id: 5 }],
  stages: [],
};

test("undated base rows go in a new entry in front", () => {
  const { days, added } = dateAdditions(DAYS, ROWS, "2026-12-08");
  assert.deepEqual(added, { skillCards: [3], pItems: [10], pIdols: [], stages: [] });
  assert.deepEqual(days, [
    { date: "2026-12-08", skillCards: [3], pItems: [10], pIdols: [], stages: [] },
    DAYS[0],
  ]);
});

test("a second run the same day adds to that day's entry", () => {
  const { days } = dateAdditions(DAYS, ROWS, "2026-12-07");
  assert.equal(days.length, 1);
  assert.deepEqual(days[0], {
    date: "2026-12-07",
    skillCards: [1, 3],
    pItems: [10],
    pIdols: [5],
    stages: [],
  });
});

test("nothing new changes nothing", () => {
  const rows = { ...ROWS, skillCards: [{ id: 1 }], pItems: [] };
  const { days, added } = dateAdditions(DAYS, rows, "2026-12-08");
  assert.equal(added, null);
  assert.equal(days, DAYS);
});

test("preview stages and skipped ids wait for their own day", () => {
  const rows = {
    skillCards: [{ id: 3 }, { id: 4 }],
    pItems: [{ id: 10 }, { id: 11 }],
    pIdols: [{ id: 6 }],
    stages: [{ id: 20, preview: false }, { id: 21, preview: true }],
  };
  const skip = { skillCards: new Set([4]), pItems: new Set([11]) };
  const { added } = dateAdditions(DAYS, rows, "2026-12-08", skip);
  assert.deepEqual(added, {
    skillCards: [3],
    pItems: [10],
    pIdols: [6],
    stages: [20],
  });
});

test("a date before the newest entry is refused", () => {
  assert.throws(() => dateAdditions(DAYS, ROWS, "2026-12-06"));
});

test("dates are JST and the file keeps one entry a line", () => {
  assert.equal(jstDate(new Date("2026-12-07T15:00:00Z")), "2026-12-08");
  assert.equal(jstDate(new Date("2026-12-07T14:59:59Z")), "2026-12-07");
  assert.equal(formatAdditions(DAYS), `[\n${JSON.stringify(DAYS[0])}\n]\n`);
});
