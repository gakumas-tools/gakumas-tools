import { test } from "node:test";
import assert from "node:assert/strict";
import {
  customizationCandidates,
  customizationKey,
  inferCustomizations,
  predictBadges,
} from "../../../../gakumas-tools/utils/inferCustomizations.js";

const SEISHIN_TOUITSU = 752;
const SONZAIKAN = 117;
const KYAKKOU = 762;
const KIMAGURE_HEART = 713;
const OKKINA_ONIGIRI = 273;
const WAKUWAKU = 129;
const HACHIKU = 597;
const HABATAKE = 780;
const SEKAIICHI = 619;
const HIGH_TOUCH = 34;
const HIYAKU = 78;
const SPURT = 372;
const CHOKOGAKUREKI = 196;
const TREND_LEADER = 550;
const TEGAKI = 176;
const TEGAKI_PLUS = 177;
const MOTIVATION_PLUS = 553;

test("predicts the badges of an uncustomized card", () => {
  assert.deepEqual(predictBadges(SEISHIN_TOUITSU), {
    dot: 0,
    score: null,
    genki: 8,
    cost: 3,
    icon: "concentration",
  });
});

test("adds appended score and genki growth to the badges", () => {
  assert.deepEqual(predictBadges(SEISHIN_TOUITSU, { 3: 1, 59: 1 }), {
    dot: 2,
    score: 6,
    genki: 12,
    cost: 3,
    icon: "concentration",
  });
});

test("puts an added effect's icon at the bottom", () => {
  assert.equal(predictBadges(HACHIKU).icon, "lasting");
  assert.equal(predictBadges(HACHIKU, { 14: 1 }).icon, "goodCondition");
});

test("shows card effects after actions, and no icon for resets", () => {
  assert.equal(predictBadges(HABATAKE).icon, "growth");
  assert.equal(predictBadges(SEKAIICHI).icon, "scaling");
});

// Checked against each card's art in gk-img and the account's memory screens.
test("shows the scaling icon for a conditional score gain", () => {
  assert.equal(predictBadges(HIYAKU).icon, "scaling");
  assert.equal(predictBadges(SPURT).icon, "scaling");
});

test("shows the scaling icon for setting the card's score multiplier", () => {
  assert.equal(predictBadges(HIGH_TOUCH).icon, "scaling");
});

test("shows the genki icon for a conditional genki gain", () => {
  assert.equal(predictBadges(CHOKOGAKUREKI).icon, "genki");
});

test("shows each icon once per line", () => {
  assert.equal(predictBadges(TREND_LEADER).icon, "growth");
});

test("breaks ties with the closest candidate icon", () => {
  const badges = {
    dot: 2,
    score: null,
    genki: null,
    cost: 2,
    icon: { perfectCondition: 0.05, goodCondition: 0.1, lasting: 0.4 },
  };
  for (const c11n of customizationCandidates(HACHIKU, badges)) {
    assert.equal(c11n[14], 1);
  }
});

test("sums appended genki into the shown genki", () => {
  assert.equal(predictBadges(KIMAGURE_HEART, { 27: 1 }).genki, 7);
});

test("shows one genki gain for a card that gains it twice", () => {
  // 手書きのメッセージ gains 9 twice and shows 9; its + shows 10.
  assert.equal(predictBadges(TEGAKI).genki, 9);
  assert.equal(predictBadges(TEGAKI_PLUS).genki, 10);
});

test("shows the constant part of a scaling gain", () => {
  assert.equal(predictBadges(OKKINA_ONIGIRI).genki, 2);
});

test("reduces typed costs", () => {
  assert.equal(predictBadges(SONZAIKAN, { 31: 1 }).cost, 0);
});

test("picks the only combination matching the shown badges", () => {
  const badges = { dot: 2, score: 6, genki: 8, cost: 3 };
  assert.deepEqual(inferCustomizations(SEISHIN_TOUITSU, badges), {
    3: 1,
    54: 1,
  });
});

test("ignores badges that couldn't be read", () => {
  const unread = { dot: 1, score: null, genki: null, cost: undefined };
  assert.equal(customizationCandidates(KYAKKOU, unread).length, 2);
  assert.deepEqual(inferCustomizations(KYAKKOU, { ...unread, cost: 2 }), {
    17: 1,
  });
});

test("keeps every combination the badges can't tell apart", () => {
  const badges = { dot: 2, score: null, genki: null, cost: 3 };
  assert.deepEqual(customizationCandidates(WAKUWAKU, badges), [
    { 36: 1, 56: 1 },
    { 56: 2 },
  ]);
});

test("puts the look-alike players save most first", () => {
  // Without them, {57: 2} would load first; saves put {36: 1, 43: 1} there.
  assert.deepEqual(customizationCandidates(MOTIVATION_PLUS, { dot: 2 }), [
    { 36: 1, 43: 1 },
    { 36: 1, 57: 1 },
    { 57: 2 },
    { 43: 1, 57: 1 },
  ]);
});

test("keys a combination by its ids in text order", () => {
  assert.equal(customizationKey({ 56: 1, 36: 1 }), "36x156x1");
  assert.equal(customizationKey({ 100: 1, 99: 2, 4: 0 }), "100x199x2");
  assert.equal(customizationKey({}), "");
});

test("drops a contradicting badge before giving up", () => {
  const badges = { dot: 1, score: 99, genki: null, cost: 0 };
  assert.deepEqual(inferCustomizations(SONZAIKAN, badges), { 31: 1 });
});

test("returns no customizations without a dot", () => {
  assert.deepEqual(inferCustomizations(SEISHIN_TOUITSU, { dot: 0 }), {});
});

test("handles customizations that patch an existing effect", () => {
  // 107 (成長変更) on 一番高い星+ (451) is an op:"patch" with a delta and
  // no effect of its own.
  const ICHIBAN_TAKAI_HOSHI = 451;
  const badges = predictBadges(ICHIBAN_TAKAI_HOSHI, { 107: 1 });
  assert.ok(
    customizationCandidates(ICHIBAN_TAKAI_HOSHI, badges).some(
      (c11n) => c11n[107] === 1,
    ),
  );
  assert.doesNotThrow(() => inferCustomizations(ICHIBAN_TAKAI_HOSHI, badges));
});

test("仕切り直し and 全身全霊 show no draw icon, so +1 is their bottom icon", () => {
  for (const id of [160, 161, 438, 439]) {
    assert.equal(predictBadges(id).icon, "cardUses");
  }
  // アイドル宣言's drawCard(2) shows the draw icon.
  assert.equal(predictBadges(98).icon, "draw");
});

test("手札強化 shows the same card icon as a draw (ティーパーティ)", () => {
  // The memory screen shows +1 and two identical card icons on ティーパーティ+.
  assert.equal(predictBadges(252).icon, "draw");
  assert.equal(predictBadges(253).icon, "draw");
});
