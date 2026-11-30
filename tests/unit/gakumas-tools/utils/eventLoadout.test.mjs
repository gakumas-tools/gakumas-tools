import { test } from "node:test";
import assert from "node:assert/strict";
import { Customizations, PItems, SkillCards } from "gakumas-data";
import { getParamCap, isUniqueCard } from "gakumas-engine";
import { eventLimits, eventLoadout } from "../../../../gakumas-tools/utils/eventLoadout.js";
import { getEvent } from "../../../../gakumas-tools/utils/events.js";

// Event 2 takes the player's own loadout; event 1's fixed one (an anomaly
// memory the account holds) is a legal one to bring.
const two = getEvent("2");
const brought = () => structuredClone(getEvent("1").loadout);
const problem = (loadout, event = two) => eventLoadout(event, loadout).problem;

const sense = SkillCards.getAll().find((c) => c.plan == "sense" && c.type != "trouble");
const trouble = SkillCards.getAll().find((c) => c.type == "trouble");
const producePItem = PItems.getAll().find((p) => p.sourceType == "produce");
const unique = SkillCards.getAll().find(
  (c) => c.plan == "free" && c.type != "trouble" && isUniqueCard(c),
);
// An anomaly or free card with customizations, to put in the first slot.
const customizable = SkillCards.getAll().find(
  (c) =>
    ["anomaly", "free"].includes(c.plan) &&
    c.type != "trouble" &&
    !isUniqueCard(c) &&
    c.availableCustomizations?.length,
);

test("a contest loadout within the limits is played as brought, with the event's support bonus", () => {
  const { loadout, problem } = eventLoadout(two, { ...brought(), supportBonus: 0.5, stageId: 95 });
  assert.equal(problem, undefined);
  assert.deepEqual(loadout.params, [923, 485, 837, 36]);
  assert.equal(loadout.supportBonus, two.supportBonus);
  assert.equal(loadout.stageId, null);
  assert.equal(loadout.enterPercents, false);
  assert.deepEqual(loadout.skillCardIdGroups, [[542, 430, 394, 392, 382, 70]]);
  assert.equal(loadout.pItemIds.length, 4);
});

test("params above the season's cap, or stamina outside the event's, are refused", () => {
  assert.equal(eventLimits(two).param, getParamCap(two.stage.season));
  const over = brought();
  over.params[1] = getParamCap(two.stage.season) + 1;
  assert.equal(problem(over), "param");
  const negative = brought();
  negative.params[0] = -1;
  assert.equal(problem(negative), "param");
  for (const stamina of [0, two.limits.stamina + 1]) {
    const l = brought();
    l.params[3] = stamina;
    assert.equal(problem(l), "stamina");
  }
  const atCap = brought();
  atCap.params = [eventLimits(two).param, 0, eventLimits(two).param, two.limits.stamina];
  assert.equal(problem(atCap), undefined);
});

test("only skill cards and stage P-items a contest takes, in one plan", () => {
  const withCard = (id) => {
    const l = brought();
    l.skillCardIdGroups[0][5] = id;
    return l;
  };
  assert.equal(problem(withCard(trouble.id)), "card");
  assert.equal(problem(withCard(999999)), "card");
  assert.equal(problem(withCard(sense.id)), "plan");
  const withItem = brought();
  withItem.pItemIds.push(producePItem.id);
  assert.equal(problem(withItem), "pItem");
  // A sense card alone fits a free stage, but not an anomaly one.
  const senseOnly = { ...brought(), pItemIds: [], skillCardIdGroups: [[sense.id]], customizationGroups: null };
  assert.equal(problem(senseOnly), undefined);
  assert.equal(problem(senseOnly, { ...two, stage: { ...two.stage, plan: "anomaly" } }), "plan");
});

test("a unique card twice is refused", () => {
  const l = brought();
  l.skillCardIdGroups[0][4] = unique.id;
  l.skillCardIdGroups[0][5] = unique.id;
  assert.equal(problem(l), "combination");
});

test("customizations must be ones the card offers, within their levels", () => {
  const [id] = customizable.availableCustomizations;
  const max = Customizations.getById(id).max;
  const at = (c) => {
    const l = brought();
    l.skillCardIdGroups[0][5] = customizable.id;
    l.customizationGroups[0][5] = c;
    return l;
  };
  assert.equal(problem(at({ [id]: max })), undefined);
  assert.equal(problem(at({ [id]: max + 1 })), "customization");
  assert.equal(problem(at({ 99999: 1 })), "customization");
  assert.equal(problem(at("e1x1")), "customization");
});

test("a loadout that isn't a contest loadout's shape is refused", () => {
  const cases = [
    null,
    [],
    { ...brought(), params: [1, 2, 3] },
    { ...brought(), params: [1, 2, 3, 4.5] },
    { ...brought(), pItemIds: [1, 2, 3, 4, 5] },
    { ...brought(), skillCardIdGroups: [] },
    { ...brought(), skillCardIdGroups: [[1], [2], [3]] },
    { ...brought(), skillCardIdGroups: [[1, 2, 3, 4, 5, 6, 7]] },
    { ...brought(), skillCardIdGroups: [["542"]] },
    { ...brought(), customizationGroups: [[{}], [{}]] },
  ];
  for (const l of cases) assert.equal(problem(l), "shape", JSON.stringify(l));
  assert.equal(problem({ ...brought(), skillCardIdGroups: [[0, 0]], customizationGroups: null }), "noCards");
});
