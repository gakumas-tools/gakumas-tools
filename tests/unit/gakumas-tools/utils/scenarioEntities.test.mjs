import { test } from "node:test";
import assert from "node:assert/strict";
import { PDrinks, PItems, SkillCards } from "gakumas-data";
import { getStage, produceExamStageId } from "gakumas-loadout";
import {
  BASE_SOURCE_TYPES,
  pickableInStage,
  stageSourceTypes,
} from "../../../../gakumas-tools/utils/scenarioEntities.js";
import { pickablePItem } from "../../../../gakumas-tools/utils/pItemSlots.js";

const tops = getStage(produceExamStageId(16));
const hajime = getStage(produceExamStageId(1));
const contest = getStage(null);

test("TOPS rows carry sourceType tops", () => {
  assert.equal(tops.scenario, "tops");
  assert.equal(SkillCards.getById(966).sourceType, "tops");
  assert.equal(PItems.getById(720).sourceType, "tops");
  for (let id = 29; id <= 34; id++)
    assert.equal(PDrinks.getById(id).sourceType, "tops");
  assert.equal(PDrinks.getById(20).sourceType, "produce");
});

test("the filtered bank lists TOPS sources only on a TOPS exam", () => {
  assert.ok(stageSourceTypes(tops).includes("tops"));
  assert.deepEqual(stageSourceTypes(hajime), BASE_SOURCE_TYPES);
  assert.deepEqual(stageSourceTypes(contest), BASE_SOURCE_TYPES);
  assert.deepEqual(stageSourceTypes(undefined), BASE_SOURCE_TYPES);
  const sense = PDrinks.getFiltered({
    plans: ["sense", "free"],
    sourceTypes: stageSourceTypes(hajime),
  }).map((d) => d.id);
  assert.ok(sense.includes(20));
  assert.ok(!sense.includes(29));
  const topsDrinks = PDrinks.getFiltered({
    plans: ["sense", "free"],
    sourceTypes: stageSourceTypes(tops),
  }).map((d) => d.id);
  assert.ok(topsDrinks.includes(29) && topsDrinks.includes(20));
});

test("TOPS entities are pickable only on a TOPS exam, filter off too", () => {
  const card = SkillCards.getById(966);
  assert.ok(pickableInStage(card, tops));
  assert.ok(!pickableInStage(card, hajime));
  assert.ok(!pickableInStage(card, contest));
  assert.ok(pickableInStage(SkillCards.getById(1), contest));
  const item = PItems.getById(720);
  assert.ok(pickablePItem(item, true, tops));
  assert.ok(!pickablePItem(item, true, hajime));
  assert.ok(!pickablePItem(item, false));
});
