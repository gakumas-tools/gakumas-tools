import { test } from "node:test";
import assert from "node:assert/strict";
import { HIDDEN_ITEM_IDS, PItems, SkillCards } from "gakumas-data";
import { runPIdolId } from "../../../../gakumas-tools/utils/runStats.js";
import { tallyStageUsage } from "../../../../gakumas-tools/utils/stageUsage.js";

const of = (data, sourceType, n) =>
  data
    .getAll()
    .filter((e) => e.sourceType == sourceType && !e.upgraded)
    .slice(0, n)
    .map((e) => e.id);

// Two P-idols, each run naming its P-idol by its own P-item and card.
const [itemA, itemB] = PItems.getAll()
  .filter((item) => item.sourceType == "pIdol" && item.pIdolId)
  .reduce((picked, item) => {
    if (!picked.some((p) => p.pIdolId == item.pIdolId)) picked.push(item);
    return picked;
  }, [])
  .slice(0, 2);
const ownCard = (pIdolId) =>
  SkillCards.getAll().find((c) => c.sourceType == "pIdol" && c.pIdolId == pIdolId).id;
const [cardX, cardY, cardZ] = of(SkillCards, "support", 3);
const [supportItem] = of(PItems, "support", 1);
const [defaultCard] = of(SkillCards, "default", 1);

const run = (item, cards, items = []) => ({
  params: [1000, 1000, 1000, 50],
  pItemIds: [item.id, ...items],
  skillCardIdGroups: [[ownCard(item.pIdolId), defaultCard, ...cards, 0]],
});

test("tallyStageUsage needs a few players' runs", () => {
  assert.equal(tallyStageUsage([]), null);
  assert.equal(tallyStageUsage([run(itemA, [cardX]), run(itemB, [cardX])]), null);
  assert.equal(tallyStageUsage(null), null);
});

test("tallyStageUsage counts each run once per entity, most used first", () => {
  const runs = [
    run(itemA, [cardX, cardY, cardX], [supportItem]),
    run(itemB, [cardY]),
    run(itemA, [cardY, cardZ]),
  ];
  assert.equal(runPIdolId(runs[0]), itemA.pIdolId);
  const usage = tallyStageUsage(runs);
  assert.equal(usage.runs, 3);
  assert.deepEqual(usage.pIdols, [
    { id: itemA.pIdolId, count: 2 },
    { id: itemB.pIdolId, count: 1 },
  ]);
  // cardX twice in one deck is one run; ties keep the order first seen.
  assert.deepEqual(usage.skillCards, [
    { id: cardY, count: 3 },
    { id: cardX, count: 1 },
    { id: cardZ, count: 1 },
  ]);
  // A P-idol's own P-item and cards, and the starting cards, are left out.
  assert.deepEqual(usage.pItems, [{ id: supportItem, count: 1 }]);
});

test("tallyStageUsage keeps the top of each list", () => {
  const runs = [run(itemA, [cardX, cardY, cardZ]), run(itemA, [cardY]), run(itemB, [cardZ, cardY])];
  const usage = tallyStageUsage(runs, { top: 2 });
  assert.deepEqual(usage.skillCards.map((r) => r.id), [cardY, cardZ]);
  assert.equal(tallyStageUsage(runs.slice(0, 2), { min: 2 }).runs, 2);
});

test("tallyStageUsage leaves out what the site hides", () => {
  const hidden = [...HIDDEN_ITEM_IDS][0];
  const runs = [0, 1, 2].map(() => run(itemA, [cardX], [hidden, supportItem]));
  assert.deepEqual(tallyStageUsage(runs).pItems, [{ id: supportItem, count: 3 }]);
});
