import { test } from "node:test";
import assert from "node:assert/strict";
import { deserializeEffectSequence, ProduceExams } from "gakumas-data";
import {
  cheerEffect,
  deserializeCheers,
  effectCheer,
  effectsCheers,
  getStage,
  loadoutFromSearchParams,
  loadoutToSearchParams,
  serializeCheers,
} from "gakumas-loadout";

// Each 応援 the in-game exam fixtures give as a stage effect, with the cheer
// a player reads off the turn bar for it.
const SEEN = [
  // 初 最終試験 (花海咲季, ロジック/好印象), F01
  [
    { turn: 4, kind: "goodImpression", amount: 5, min: 1 },
    "at:startOfTurn { if:turnsElapsed==3 { if:goodImpressionTurns>=1 { goodImpressionTurns+=5 } }; limit:1 }",
  ],
  [
    { turn: 8, kind: "goodImpression", amount: 9, min: 9 },
    "at:startOfTurn { if:turnsElapsed==7 { if:goodImpressionTurns>=9 { goodImpressionTurns+=9 } }; limit:1 }",
  ],
  // 最終試験 プロ (秦谷美鈴, アノマリー/温存), GK-1436
  [
    { turn: 2, kind: "halfCost", amount: 3 },
    "at:startOfTurn { if:turnsElapsed==1 { halfCostTurns+=3 }; limit:1 }",
  ],
  [
    { turn: 4, kind: "scoreBuff", amount: 50, turns: 3 },
    "at:startOfTurn { if:turnsElapsed==3 { setScoreBuff(0.5,3) }; limit:1 }",
  ],
  [
    { turn: 6, kind: "genki", amount: 14 },
    "at:startOfTurn { if:turnsElapsed==5 { genki+=14 }; limit:1 }",
  ],
  [
    { turn: 8, kind: "stamina", amount: 10 },
    "at:startOfTurn { if:turnsElapsed==7 { stamina+=10 }; limit:1 }",
  ],
  [
    { turn: 11, kind: "scoreBuff", amount: 25, turns: 2 },
    "at:startOfTurn { if:turnsElapsed==10 { setScoreBuff(0.25,2) }; limit:1 }",
  ],
  // GK-1690
  [
    { turn: 2, kind: "halfCost", amount: 5 },
    "at:startOfTurn { if:turnsElapsed==1 { halfCostTurns+=5 }; limit:1 }",
  ],
  [
    { turn: 5, kind: "genki", amount: 10 },
    "at:startOfTurn { if:turnsElapsed==4 { genki+=10 }; limit:1 }",
  ],
];

test("each cheer is the stage effect its fixture gives, and back", () => {
  for (const [cheer, effect] of SEEN) {
    const [parsed] = deserializeEffectSequence(effect);
    assert.deepEqual(cheerEffect(cheer), parsed, effect);
    assert.deepEqual(effectCheer(parsed), cheer, effect);
  }
});

test("the exam row's 応援 read as cheers", () => {
  assert.deepEqual(effectsCheers(ProduceExams.getById(1).effects), [
    { turn: 3, kind: "genki", amount: 3 },
    { turn: 5, kind: "goodImpression", amount: 8, min: 3 },
    { turn: 8, kind: "goodImpression", amount: 11, min: 14 },
  ]);
});

test("an effect that isn't a cheer reads as none", () => {
  const [effect] = deserializeEffectSequence(
    "at:startOfTurn { if:turnsElapsed==1 { concentration+=3 }; limit:2 }",
  );
  assert.equal(effectCheer(effect), null);
  assert.equal(effectsCheers([effect]), null);
});

// 応援 with a condition in front, from the turn lists of 初 レギュラー 最終試験
// (g1727 fin) and 初 プロ 最終試験 (秦谷美鈴, g1729 fin).
const ROW_4 =
  "at:startOfTurn { if:turnsElapsed==1 { halfCostTurns+=5 }; limit:1 } at:startOfTurn { if:turnsElapsed==4 { if:preservationTimes>=1 { genki+=10 } }; limit:1 } at:startOfTurn { if:turnsElapsed==6 { if:isStrength { score+=15 } }; limit:1 }";
const ROW_5 =
  "at:startOfTurn { if:turnsElapsed==1 { halfCostTurns+=3 }; limit:1 } at:startOfTurn { if:turnsElapsed==3 { if:preservationTimes>=1 { setScoreBuff(0.5,3) } }; limit:1 } at:startOfTurn { if:turnsElapsed==5 { if:strengthTimes>=2 { genki+=14 } }; limit:1 } at:startOfTurn { if:turnsElapsed==7 { if:preservationTimes>=2 { stamina+=10 } }; limit:1 } at:startOfTurn { if:turnsElapsed==10 { if:strengthTimes>=4 { setScoreBuff(0.25,2) } }; limit:1 }";
const CHEERS_4 = [
  { turn: 2, kind: "halfCost", amount: 5 },
  { turn: 5, kind: "genki", amount: 10, cond: { on: "preservationTimes", min: 1 } },
  { turn: 7, kind: "score", amount: 15, cond: { on: "strength" } },
];
const CHEERS_5 = [
  { turn: 2, kind: "halfCost", amount: 3 },
  { turn: 4, kind: "scoreBuff", amount: 50, turns: 3, cond: { on: "preservationTimes", min: 1 } },
  { turn: 6, kind: "genki", amount: 14, cond: { on: "strengthTimes", min: 2 } },
  { turn: 8, kind: "stamina", amount: 10, cond: { on: "preservationTimes", min: 2 } },
  { turn: 11, kind: "scoreBuff", amount: 25, turns: 2, cond: { on: "strengthTimes", min: 4 } },
];

test("conditional 応援 read as cheers in full, and back", () => {
  for (const [row, cheers] of [
    [ROW_4, CHEERS_4],
    [ROW_5, CHEERS_5],
  ]) {
    const effects = deserializeEffectSequence(row);
    assert.deepEqual(effectsCheers(effects), cheers);
    assert.deepEqual(cheers.map(cheerEffect), effects);
  }
});

test("conditional cheers round-trip through the URL code", () => {
  assert.equal(serializeCheers(CHEERS_4), "2h5-5g10p1-7r15k");
  assert.equal(serializeCheers(CHEERS_5), "2h3-4s50x3p1-6g14q2-8t10p2-11s25x2q4");
  assert.deepEqual(deserializeCheers("2h5-5g10p1-7r15k", 9), CHEERS_4);
  assert.deepEqual(deserializeCheers("2h3-4s50x3p1-6g14q2-8t10p2-11s25x2q4", 12), CHEERS_5);
  assert.equal(deserializeCheers("5g10p", 9), null); // count without its min
  assert.equal(deserializeCheers("7r15k2", 9), null); // 強気の場合 has no min
  assert.equal(deserializeCheers("5i8x3p1", 9), null); // 好印象 has its own
  assert.equal(deserializeCheers("5g10p0", 9), null); // 0回以上 is no condition
});

test("cheers round-trip through the URL code", () => {
  const cheers = SEEN.slice(2, 7).map(([cheer]) => cheer);
  const code = serializeCheers(cheers);
  assert.equal(code, "2h3-4s50x3-6g14-8t10-11s25x2");
  assert.deepEqual(deserializeCheers(code, 12), cheers);
  assert.equal(serializeCheers([]), "0");
  assert.deepEqual(deserializeCheers("0", 12), []);
  assert.deepEqual(deserializeCheers("5i8x3", 11), [
    { turn: 5, kind: "goodImpression", amount: 8, min: 3 },
  ]);
});

test("a bad cheers code is no cheers, not some of them", () => {
  assert.equal(deserializeCheers(null, 11), null);
  assert.equal(deserializeCheers("", 11), null);
  assert.equal(deserializeCheers("2h3-12g5", 11), null); // past the last turn
  assert.equal(deserializeCheers("2z3", 11), null); // unknown kind
  assert.equal(deserializeCheers("4s50", 11), null); // buff without turns
  assert.equal(deserializeCheers("2g3x4", 11), null); // extra on 元気
  assert.equal(deserializeCheers("0g3", 11), null); // turn 0
});

test("an exam stage uses the row's 応援 until cheers are entered", () => {
  const row = getStage("exam-1");
  assert.equal(row.cheersEntered, false);
  assert.equal(row.cheers.length, 3);
  assert.deepEqual(row.effects, ProduceExams.getById(1).effects);

  const cheers = [
    { turn: 8, kind: "goodImpression", amount: 9, min: 9 },
    { turn: 4, kind: "goodImpression", amount: 5, min: 1 },
  ];
  const stage = getStage("exam-1", { cheers });
  assert.equal(stage.cheersEntered, true);
  assert.deepEqual(stage.cheers, [cheers[1], cheers[0]]);
  assert.deepEqual(stage.effects, [
    ...deserializeEffectSequence(SEEN[0][1]),
    ...deserializeEffectSequence(SEEN[1][1]),
  ]);

  const none = getStage("exam-1", { cheers: [] });
  assert.equal(none.cheersEntered, true);
  assert.deepEqual(none.effects, []);

  // Invalid cheers fall back to the row.
  const bad = getStage("exam-1", { cheers: [{ turn: 40, kind: "genki", amount: 3 }] });
  assert.equal(bad.cheersEntered, false);
  assert.deepEqual(bad.effects, ProduceExams.getById(1).effects);
});

test("entered cheers ride in the simulator URL; the row's don't", () => {
  const base = {
    stageId: "exam-1",
    supportBonus: 0,
    params: [1000, 1000, 1000, 40],
    pItemIds: [0, 0, 0, 0],
    skillCardIdGroups: [[0, 0, 0, 0, 0, 0]],
    customizationGroups: [[{}, {}, {}, {}, {}, {}]],
  };
  const plain = loadoutToSearchParams({ ...base, customStage: {} });
  assert.equal(plain.has("cheers"), false);
  assert.equal(loadoutFromSearchParams(plain).customStage.cheers, undefined);

  const cheers = [{ turn: 3, kind: "genki", amount: 7 }];
  const params = loadoutToSearchParams({ ...base, customStage: { cheers } });
  assert.equal(params.get("cheers"), "3g7");
  assert.deepEqual(loadoutFromSearchParams(params).customStage.cheers, cheers);

  const none = loadoutToSearchParams({ ...base, customStage: { cheers: [] } });
  assert.equal(none.get("cheers"), "0");
  assert.deepEqual(loadoutFromSearchParams(none).customStage.cheers, []);
});

// 応援 of the 初 レギュラー 最終試験 rows from 2026-12-07 (g1738), as their
// turn lists word them.
const CHEERS_6_TO_9 = {
  6: [
    { turn: 2, kind: "fullPower", amount: 5 },
    { turn: 5, kind: "genki", amount: 10, cond: { on: "preservationTimes", min: 1 } },
    { turn: 7, kind: "fullPower", amount: 5, cond: { on: "fullPowerTimes", min: 1 } },
  ],
  7: [
    { turn: 3, kind: "genki", amount: 5, cond: { on: "goodCondition" } },
    { turn: 5, kind: "genki", amount: 5, cond: { on: "goodCondition" } },
    { turn: 6, kind: "goodCondition", amount: 4, cond: { on: "goodCondition" } },
    { turn: 7, kind: "perfectCondition", amount: 3, cond: { on: "goodConditionTurns", min: 8 } },
  ],
  8: [
    { turn: 4, kind: "genki", amount: 10 },
    { turn: 7, kind: "goodCondition", amount: 3, cond: { on: "concentration", min: 10 } },
    { turn: 9, kind: "concentration", amount: 9, cond: { on: "concentration", min: 14 } },
  ],
  9: [
    { turn: 2, kind: "motivation", amount: 3 },
    { turn: 5, kind: "motivation", amount: 9, cond: { on: "genki", min: 18 } },
  ],
};

test("every exam row's 応援 read as cheers, and back to the same effects", () => {
  for (const exam of ProduceExams.getAll()) {
    if (!exam.effects?.length) continue;
    const cheers = effectsCheers(exam.effects);
    assert.ok(cheers, `exam ${exam.id}`);
    assert.deepEqual(cheers.map(cheerEffect), exam.effects, `exam ${exam.id}`);
    const code = serializeCheers(cheers);
    assert.deepEqual(deserializeCheers(code, 12), cheers, code);
  }
  for (const [id, cheers] of Object.entries(CHEERS_6_TO_9)) {
    assert.deepEqual(effectsCheers(ProduceExams.getById(Number(id)).effects), cheers);
  }
});

test("the new kinds and conditions round-trip through the URL code", () => {
  assert.equal(serializeCheers(CHEERS_6_TO_9[6]), "2f5-5g10p1-7f5u1");
  assert.equal(serializeCheers(CHEERS_6_TO_9[7]), "3g5o-5g5o-6c4o-7e3d8");
  assert.equal(serializeCheers(CHEERS_6_TO_9[8]), "4g10-7c3z10-9n9z14");
  assert.equal(serializeCheers(CHEERS_6_TO_9[9]), "2m3-5m9y18");
  assert.equal(deserializeCheers("3g5o1", 12), null); // 好調状態 has no number
  assert.equal(deserializeCheers("7e3d", 12), null); // 好調のターン needs one
  assert.equal(deserializeCheers("5m9y0", 12), null); // 0以上 is no condition
});
