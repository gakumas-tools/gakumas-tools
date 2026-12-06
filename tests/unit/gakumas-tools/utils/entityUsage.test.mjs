import { test } from "node:test";
import assert from "node:assert/strict";
import { PItems, SkillCards } from "gakumas-data";
import { EntityTypes } from "../../../../gakumas-tools/utils/entities.js";
import {
  entityUsage,
  indexEntityUsage,
} from "../../../../gakumas-tools/utils/entityUsage.js";

const SKILL_CARD = EntityTypes.SKILL_CARD;
const P_ITEM = EntityTypes.P_ITEM;

// A support card and its + form, another card, and a support P-item.
const support = (data) =>
  data.getAll().filter((e) => e.sourceType == "support" && !e.upgraded);
const [cardX, cardY] = support(SkillCards);
const cardXPlus = SkillCards.getAll().find(
  (c) => c.upgraded && c.name == `${cardX.name}+`,
);
const [item] = support(PItems);

const run = (account, pIdolId, stageId, cards, items = []) => ({
  account,
  pIdolId,
  stageId,
  pItemIds: items,
  skillCardIdGroups: [cards],
});

// Newest first, as listRecentRuns gives them.
const runs = [
  run(1, 163, 218, [cardX.id]),
  run(2, 164, 218, [{ id: cardXPlus.id, level: 2 }, cardY.id], [item.id]),
  run(1, 165, 219, [cardX.id, cardY.id]),
  run(3, 163, 219, [cardXPlus.id], [item.id]),
  run(4, 164, 218, [cardY.id]),
];

test("entityUsage needs a few players", () => {
  const index = indexEntityUsage(runs);
  assert.equal(index.players, 4);
  assert.equal(entityUsage(index, P_ITEM, item.id), null);
  assert.deepEqual(entityUsage(index, SKILL_CARD, cardY.id), {
    players: 3,
    total: 4,
    pIdols: [
      { id: 164, count: 2 },
      { id: 165, count: 1 },
    ],
    stages: [
      { id: 218, count: 2 },
      { id: 219, count: 1 },
    ],
  });
  assert.equal(entityUsage(null, SKILL_CARD, cardX.id), null);
  assert.equal(entityUsage(index, "P_DRINK", cardX.id), null);
});

test("a card and its + form count as one, each player once with their newest run", () => {
  const index = indexEntityUsage(runs);
  const usage = {
    players: 3,
    total: 4,
    // Account 1's newest run with it is on 218 with 163, not 219 with 165.
    pIdols: [
      { id: 163, count: 2 },
      { id: 164, count: 1 },
    ],
    stages: [
      { id: 218, count: 2 },
      { id: 219, count: 1 },
    ],
  };
  assert.deepEqual(entityUsage(index, SKILL_CARD, cardX.id), usage);
  assert.deepEqual(entityUsage(index, SKILL_CARD, cardXPlus.id), usage);
  assert.equal(entityUsage(index, P_ITEM, item.id, { min: 2 }).players, 2);
});

test("only so many players' runs go into a card's tally", () => {
  const index = indexEntityUsage(runs, { maxPlayers: 2 });
  assert.deepEqual(entityUsage(index, SKILL_CARD, cardX.id, { min: 2 }), {
    players: 2,
    total: 4,
    pIdols: [
      { id: 163, count: 1 },
      { id: 164, count: 1 },
    ],
    stages: [{ id: 218, count: 2 }],
  });
});

test("runs without an account, stages without a page and bad ids are left out", () => {
  const index = indexEntityUsage([
    run(null, 163, 218, [cardX.id]),
    run(1, 163, 999999, [cardX.id, -1, "x", 0]),
    run(2, null, 218, [cardX.id]),
    run(3, 163, 218, [cardX.id]),
  ]);
  assert.deepEqual(entityUsage(index, SKILL_CARD, cardX.id), {
    players: 3,
    total: 3,
    pIdols: [{ id: 163, count: 2 }],
    stages: [{ id: 218, count: 2 }],
  });
});
