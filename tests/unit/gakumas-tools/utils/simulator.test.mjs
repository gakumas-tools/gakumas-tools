import { test } from "node:test";
import assert from "node:assert/strict";
import { GRAPHED_FIELDS } from "gakumas-engine";
import {
  accumulateCardUsage,
  mergeCardUsage,
  bucketScores,
  createGraphAverage,
  mergeGraphDatas,
  structureLogs,
} from "../../../../gakumas-tools/utils/simulator.js";

const graph = (values) =>
  Object.fromEntries(GRAPHED_FIELDS.map((field) => [field, values]));

test("graph merge weighs each worker by its runs per turn", () => {
  const { graphData, graphRunCounts } = mergeGraphDatas(
    [graph([10, 20, 30]), graph([40, 50])],
    [
      [3, 3, 1],
      [1, 1],
    ]
  );
  assert.deepEqual(graphRunCounts, [4, 4, 1]);
  assert.deepEqual(graphData[GRAPHED_FIELDS[0]], [17.5, 27.5, 30]);
});

test("graph merge of single runs is their plain mean", () => {
  const { graphData, graphRunCounts } = mergeGraphDatas([
    graph([1, 2]),
    graph([3]),
  ]);
  assert.deepEqual(graphRunCounts, [2, 1]);
  assert.deepEqual(graphData[GRAPHED_FIELDS[0]], [2, 2]);
});

test("a graph average read early keeps its values as runs are added", () => {
  const average = createGraphAverage();
  average.add(graph([10]));
  const early = average.result();
  average.add(graph([30, 40]));
  assert.deepEqual(early.graphRunCounts, [1]);
  assert.deepEqual(early.graphData[GRAPHED_FIELDS[0]], [10]);
  assert.deepEqual(average.result().graphData[GRAPHED_FIELDS[0]], [20, 40]);
});

test("score buckets list in ascending order with no bucket below 0", () => {
  const { bucketedScores, bucketSize } = bucketScores([0, 500, 1500, 3200]);
  const keys = Object.keys(bucketedScores).map(Number);
  assert.deepEqual(
    keys,
    [...keys].sort((a, b) => a - b),
  );
  assert.ok(keys.every((k) => k >= 0));
  assert.equal(
    Object.values(bucketedScores).reduce((a, b) => a + b, 0),
    4,
  );
  assert.ok(bucketSize > 0);
});

test("a card played, drawn again and played again counts two draws", () => {
  const hand = (ids, selectedIndex) => ({
    logType: "hand",
    data: { handCards: ids.map((id) => ({ id })), selectedIndex },
  });
  const cardUsage = {};
  accumulateCardUsage(
    [
      { logType: "startTurn" },
      hand([757, 132, 21], 0),
      hand([132, 21, 757], 2),
    ],
    cardUsage,
  );
  const usage = Object.values(cardUsage.turns[0]).find((u) => u.id === 757);
  assert.deepEqual([usage.use, usage.draw], [2, 2]);
});

test("re-showing the same hand doesn't count extra draws", () => {
  const cardUsage = {};
  accumulateCardUsage(
    [
      { logType: "startTurn" },
      {
        logType: "hand",
        data: { handCards: [{ id: 1 }, { id: 2 }], selectedIndex: null },
      },
      {
        logType: "hand",
        data: { handCards: [{ id: 1 }, { id: 2 }], selectedIndex: 0 },
      },
    ],
    cardUsage,
  );
  const usage = Object.values(cardUsage.turns[0]).find((u) => u.id === 1);
  assert.deepEqual([usage.use, usage.draw], [1, 1]);
});

test("the log drops an effect block that changed nothing, keeping the card played", () => {
  const card = { type: "skillCard", id: 279 };
  const counterStep = { type: "skillCard", id: 934, idx: 0, primary: true };
  const drink = { type: "pDrink", id: 1 };
  const diff = { logType: "diff", data: { field: 3, prev: 52, next: 48 } };
  const logs = [
    { logType: "entityStart", data: card },
    diff,
    { logType: "entityStart", data: counterStep },
    { logType: "entityEnd", data: counterStep },
    { logType: "entityEnd", data: card },
    { logType: "entityStart", data: { type: "skillCard", id: 17 } },
    { logType: "entityEnd", data: { type: "skillCard", id: 17 } },
    { logType: "entityStart", data: drink },
    { logType: "entityEnd", data: drink },
  ];
  assert.deepEqual(structureLogs(logs), [
    { logType: "group", entity: card, childLogs: [diff] },
    { logType: "group", entity: { type: "skillCard", id: 17 }, childLogs: [] },
    { logType: "group", entity: drink, childLogs: [] },
  ]);
});

test("a ++ card (its + card's id at level 2) counts apart from the + card", () => {
  const cardUsage = {};
  accumulateCardUsage(
    [
      { logType: "startTurn" },
      {
        logType: "hand",
        data: {
          handCards: [{ id: 87 }, { id: 87, level: 2 }, { id: 155 }],
          selectedIndex: 1,
        },
      },
    ],
    cardUsage,
  );
  const usage = Object.values(cardUsage.turns[0])
    .filter((u) => u.id === 87)
    .map(({ level, use, draw }) => ({ level, use, draw }));
  assert.deepEqual(usage, [
    { level: undefined, use: 0, draw: 1 },
    { level: 2, use: 1, draw: 1 },
  ]);
});

test("each card counts the runs that used it and their scores, per turn and per run", () => {
  const hand = (ids, selectedIndex) => ({
    logType: "hand",
    data: { handCards: ids.map((id) => ({ id })), selectedIndex },
  });
  const cardUsage = {};
  // Run 1 (score 100): card 1 on both turns. Run 2 (score 40): card 2 only.
  accumulateCardUsage(
    [
      { logType: "startTurn" },
      hand([1, 2], 0),
      { logType: "startTurn" },
      hand([1, 2], 0),
    ],
    cardUsage,
    100,
  );
  accumulateCardUsage(
    [{ logType: "startTurn" }, hand([1, 2], 1)],
    cardUsage,
    40,
  );
  const key1 = JSON.stringify({ id: 1, c: null });
  const key2 = JSON.stringify({ id: 2, c: null });
  assert.equal(cardUsage.totalScore, 140);
  assert.deepEqual(
    [cardUsage.turns[0][key1].runs, cardUsage.turns[0][key1].runScore],
    [1, 100],
  );
  assert.deepEqual(
    [cardUsage.turns[1][key1].runs, cardUsage.turns[1][key1].runScore],
    [1, 100],
  );
  // A run that used card 1 on two turns is one run.
  assert.deepEqual(cardUsage.byRun[key1], { id: 1, c: null, runs: 1, runScore: 100 });
  assert.deepEqual(cardUsage.byRun[key2], { id: 2, c: null, runs: 1, runScore: 40 });
  // Drawn but not used: no runs.
  assert.equal(cardUsage.turns[0][key2].runs, 1);
  assert.equal(cardUsage.turns[1][key2].runs, undefined);
});

test("workers' card run scores add up when merged", () => {
  const hand = (ids, selectedIndex) => ({
    logType: "hand",
    data: { handCards: ids.map((id) => ({ id })), selectedIndex },
  });
  const a = {};
  const b = {};
  accumulateCardUsage([{ logType: "startTurn" }, hand([1], 0)], a, 10);
  accumulateCardUsage([{ logType: "startTurn" }, hand([1], 0)], b, 30);
  accumulateCardUsage([{ logType: "startTurn" }, hand([1], null)], b, 5);
  const merged = mergeCardUsage(mergeCardUsage({}, a), b);
  const key = JSON.stringify({ id: 1, c: null });
  assert.equal(merged.numRuns, 3);
  assert.equal(merged.totalScore, 45);
  assert.deepEqual([merged.turns[0][key].runs, merged.turns[0][key].runScore], [2, 40]);
  assert.deepEqual([merged.byRun[key].runs, merged.byRun[key].runScore], [2, 40]);
  assert.deepEqual([merged.turns[0][key].use, merged.turns[0][key].draw], [2, 3]);
});
