import { test } from "node:test";
import assert from "node:assert/strict";
import { PItems, Stages } from "gakumas-data";
import { IdolConfig } from "gakumas-engine";
import {
  FALLBACK_STAGE,
  getSimulatorUrl,
  getStage,
  knownStageId,
  loadoutFromSearchParams,
  loadoutToSearchParams,
  loadoutsFromSearchParams,
  loadoutsToSearchParams,
} from "gakumas-loadout";

const UNKNOWN_ID = 999999;
const knownStage = Stages.getAll()[0];
const customStage = { ...FALLBACK_STAGE, name: "Mine" };

const loadout = loadoutFromSearchParams(new URLSearchParams());

const roundTrip = (supportBonus) =>
  loadoutFromSearchParams(
    new URLSearchParams(
      loadoutToSearchParams({ ...loadout, supportBonus }).toString(),
    ),
  ).supportBonus;

test("getStage resolves known, custom and missing stages", () => {
  assert.equal(getStage(knownStage.id), knownStage);
  assert.equal(getStage("custom", customStage), customStage);
  assert.equal(getStage(null), FALLBACK_STAGE);
});

test("getStage falls back for an unknown stage id", () => {
  assert.equal(getStage(UNKNOWN_ID), FALLBACK_STAGE);
});

test("knownStageId drops unknown ids", () => {
  assert.equal(knownStageId(knownStage.id), knownStage.id);
  assert.equal(knownStageId("custom"), "custom");
  assert.equal(knownStageId(UNKNOWN_ID), null);
  assert.equal(knownStageId(undefined), null);
});

test("loadoutFromSearchParams drops an unknown stage id", () => {
  const loadout = loadoutFromSearchParams(
    new URLSearchParams(`stage=${UNKNOWN_ID}`)
  );
  assert.equal(loadout.stageId, null);
  assert.ok(loadout.hasDataFromParams);
});

test("getSimulatorUrl has no URL for a stage it can't resolve", () => {
  assert.equal(getSimulatorUrl({ ...loadout, stageId: UNKNOWN_ID }, []), null);
  assert.match(getSimulatorUrl(loadout, [loadout]), /stage=/);
});

test("support bonus survives a URL round trip", () => {
  for (const supportBonus of [0, 0.1, 0.25]) {
    assert.equal(roundTrip(supportBonus), supportBonus);
  }
});

test("a missing support bonus loads as the default", () => {
  assert.equal(loadout.supportBonus, 0.1);
  assert.equal(roundTrip(null), 0.1);
});

test("percentage input survives a URL round trip", () => {
  const percents = { ...loadout, enterPercents: true };
  const restored = loadoutFromSearchParams(loadoutToSearchParams(percents));
  assert.equal(restored.enterPercents, true);
  const linked = loadoutsFromSearchParams(
    loadoutsToSearchParams([percents, percents]),
  );
  assert.ok(linked.every((l) => l.enterPercents));
});

test("a URL without enter_percents=1 loads raw stats", () => {
  assert.equal(loadoutToSearchParams(loadout).has("enter_percents"), false);
  for (const query of ["", "enter_percents=0", "enter_percents=true"]) {
    const params = new URLSearchParams(query);
    assert.equal(loadoutFromSearchParams(params).enterPercents, false);
  }
});

test("a URL with only enter_percents=1 counts as URL data", () => {
  const params = new URLSearchParams("enter_percents=1");
  assert.ok(loadoutFromSearchParams(params).hasDataFromParams);
});

test("an unreadable support bonus loads as none", () => {
  for (const value of ["abc", ""]) {
    const params = new URLSearchParams({ support_bonus: value });
    assert.equal(loadoutFromSearchParams(params).supportBonus, null);
  }
});

test("a malformed link phase is skipped and the others still load", () => {
  const params = loadoutsToSearchParams([
    loadout,
    { ...loadout, params: [100, 200, 300, 40] },
  ]);
  params.append("loadout", "%");
  params.append("loadout", "%E0%A4%A");
  const restored = loadoutsFromSearchParams(
    new URLSearchParams(params.toString()),
  );
  assert.deepEqual(
    restored.map((l) => l.params),
    [loadout.params, [100, 200, 300, 40]],
  );
});

test("unknown card and item ids load as empty slots", () => {
  const item = PItems.getAll()[0];
  const params = new URLSearchParams({
    stage: "187",
    items: `${item.id}-${UNKNOWN_ID}-0`,
    cards: `25-${UNKNOWN_ID}-0`,
    customizations: "65x1-65x1-",
  });
  const restored = loadoutFromSearchParams(params);
  assert.deepEqual(restored.pItemIds, [item.id, 0, 0]);
  assert.deepEqual(restored.skillCardIdGroups, [[25, 0, 0]]);
  assert.deepEqual(restored.customizationGroups, [[{ 65: 1 }, {}, {}]]);
  assert.doesNotThrow(() => new IdolConfig(restored));
});

test("a URL loads only the customizations each card can have", () => {
  const params = new URLSearchParams({
    stage: "187",
    cards: "25-25-1",
    customizations: "65x1-65x10e21x1-65x1",
  });
  assert.deepEqual(loadoutFromSearchParams(params).customizationGroups, [
    [{ 65: 1 }, {}, {}],
  ]);
});

test("empty customization slots keep later cards' customizations in place", () => {
  const source = {
    ...loadout,
    skillCardIdGroups: [[25, 25, 25]],
    customizationGroups: [[null, { 65: 1 }, undefined]],
  };
  const restored = loadoutFromSearchParams(loadoutToSearchParams(source));
  assert.deepEqual(restored.customizationGroups, [[{}, { 65: 1 }, {}]]);
});

test("P-drinks round-trip in the URL for produce exams only", () => {
  const exam = loadoutFromSearchParams(
    new URLSearchParams(`stage=exam-1&drinks=5-${UNKNOWN_ID}-18-11`),
  );
  assert.deepEqual(exam.pDrinkIds, [5, 0, 18]);
  const params = loadoutToSearchParams(exam);
  assert.equal(params.get("drinks"), "5-0-18");
  assert.deepEqual(
    loadoutFromSearchParams(new URLSearchParams(params.toString())).pDrinkIds,
    [5, 0, 18],
  );

  const none = loadoutFromSearchParams(new URLSearchParams("stage=exam-1"));
  assert.deepEqual(none.pDrinkIds, [0, 0, 0]);
  assert.equal(loadoutToSearchParams(none).has("drinks"), false);

  const contest = loadoutFromSearchParams(
    new URLSearchParams(`stage=${knownStage.id}&drinks=5-11-18`),
  );
  assert.deepEqual(contest.pDrinkIds, [0, 0, 0]);
  assert.equal(
    loadoutToSearchParams({ ...contest, pDrinkIds: [5, 11, 18] }).has("drinks"),
    false,
  );
});

test("P-drink turns round-trip; missing or 0 is auto, and a set turn 1 stays set", () => {
  const exam = loadoutFromSearchParams(
    new URLSearchParams("stage=exam-1&drinks=5-11-18&drink_turns=1-11-x"),
  );
  assert.deepEqual(exam.pDrinkTurns, [1, 11, 0]);
  assert.equal(loadoutToSearchParams(exam).get("drink_turns"), "1-11-0");

  // Links made before auto with every drink on turn 1 had no drink_turns.
  const auto = loadoutFromSearchParams(
    new URLSearchParams("stage=exam-1&drinks=5-11"),
  );
  assert.deepEqual(auto.pDrinkTurns, [0, 0, 0]);
  assert.equal(loadoutToSearchParams(auto).has("drink_turns"), false);

  const pinnedFirst = loadoutFromSearchParams(
    new URLSearchParams("stage=exam-1&drinks=5-11&drink_turns=1-0"),
  );
  assert.deepEqual(pinnedFirst.pDrinkTurns, [1, 0, 0]);
  assert.equal(loadoutToSearchParams(pinnedFirst).get("drink_turns"), "1-0-0");

  // An empty slot's turn isn't kept.
  const emptySlot = loadoutToSearchParams({
    ...auto,
    pDrinkIds: [5, 0, 0],
    pDrinkTurns: [3, 7, 0],
  });
  assert.equal(emptySlot.get("drink_turns"), "3-0-0");
});

test("a produce exam's start 体力 round-trips; other stages drop it", () => {
  const exam = loadoutFromSearchParams(
    new URLSearchParams("stage=exam-1&params=500-500-500-32&start_stamina=26"),
  );
  assert.equal(exam.startStamina, 26);
  assert.equal(loadoutToSearchParams(exam).get("start_stamina"), "26");
  assert.equal(new IdolConfig(exam).startStamina, 26);

  const atMax = loadoutFromSearchParams(
    new URLSearchParams("stage=exam-1&start_stamina=x"),
  );
  assert.equal(atMax.startStamina, null);
  assert.equal(loadoutToSearchParams(atMax).has("start_stamina"), false);

  const contest = loadoutFromSearchParams(
    new URLSearchParams(`stage=${Stages.getAll()[0].id}&start_stamina=26`),
  );
  assert.equal(contest.startStamina, null);
  assert.equal(
    loadoutToSearchParams({ ...contest, startStamina: 26 }).has(
      "start_stamina",
    ),
    false,
  );
});

test("a lesson round-trips its turns, lines, % and start 体力", () => {
  const loadout = loadoutFromSearchParams(
    new URLSearchParams(
      "stage=lesson&turns=da-da-da-da-da-da&clear=165&bonus=17&start_stamina=20&params=100-100-100-30",
    ),
  );
  assert.equal(loadout.stageId, "lesson");
  assert.deepEqual(loadout.customStage, {
    turnTypes: Array(6).fill("dance"),
    clearScore: 165,
    bonusPercent: 17,
  });
  assert.equal(loadout.startStamina, 20);
  const stage = getStage(loadout.stageId, loadout.customStage);
  // No Perfect shown: the lesson stops at CLEAR.
  assert.equal(stage.passScore, 165);
  const params = loadoutToSearchParams(loadout);
  assert.equal(params.get("turns"), "da-da-da-da-da-da");
  assert.equal(params.get("clear"), "165");
  assert.equal(params.get("perfect"), null);
  assert.equal(params.get("bonus"), "17");
});

test("a lesson drops lines it can't use and stops at Perfect when shown", () => {
  const loadout = loadoutFromSearchParams(
    new URLSearchParams("stage=lesson&clear=abc&perfect=80&bonus=-3"),
  );
  assert.deepEqual(loadout.customStage, {
    turnTypes: Array(12).fill("vocal"),
    perfectScore: 80,
  });
  assert.equal(getStage("lesson", loadout.customStage).passScore, 80);
  assert.equal(getStage("lesson", { clearScore: 40, perfectScore: 80 }).passScore, 80);
  assert.equal(getStage("lesson", {}).passScore, undefined);
});
