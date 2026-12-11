import { test } from "node:test";
import { PItems, SkillCards } from "gakumas-data";
import assert from "node:assert/strict";
import {
  applyMove,
  applyMoves,
  combineMoves,
  composeCandidates,
  composeFixedLocks,
  composeLocks,
  defaultLocks,
  isAllowed,
  loadoutIdentity,
  memoryCandidates,
  planCandidates,
  singleMoves,
} from "../../../../../gakumas-tools/utils/loadoutExplorer/moves.js";

// A shared S56 stage 1 run: 十王星南 ガラクタロード (logic), her cards first.
const LOADOUT = {
  stageId: 193,
  params: [2000, 800, 2700, 50],
  pItemIds: [75, 71, 82, 404],
  skillCardIdGroups: [
    [874, 131, 127, 297, 521, 778],
    [872, 617, 299, 305, 173, 181],
  ],
  customizationGroups: [
    [{}, {}, { 36: 1, 55: 1 }, {}, {}, {}],
    [{}, {}, {}, { 46: 1 }, {}, {}],
  ],
};
const IDENTITY = loadoutIdentity(LOADOUT);

test("the loadout plays as its P-idol's plan, and her own cards are locked", () => {
  assert.deepEqual(IDENTITY, { pIdolId: 155, plan: "logic" });
  assert.deepEqual([...defaultLocks(LOADOUT)].sort(), ["c0.0", "c1.0"]);
});

test("data rules: idol, plan, unique once per deck", () => {
  assert.equal(isAllowed(LOADOUT, "c0.1", 96, IDENTITY), true); // みんな大好き, unique, logic
  assert.equal(isAllowed(LOADOUT, "c0.1", 126, IDENTITY), false); // ファンシーチャーム: its + is in the deck
  assert.equal(isAllowed(LOADOUT, "c0.2", 126, IDENTITY), true); // ...unless it replaces it
  assert.equal(isAllowed(LOADOUT, "c0.1", 186, IDENTITY), false); // another P-idol's card
  assert.equal(isAllowed(LOADOUT, "c0.1", 24, IDENTITY), false); // a sense card
  assert.equal(isAllowed(LOADOUT, "c0.1", 131, IDENTITY), false); // already there
  assert.equal(isAllowed(LOADOUT, "c1.1", 131, IDENTITY), true); // not unique: a second copy is fine
  assert.equal(isAllowed(LOADOUT, "i0", 485, IDENTITY), true); // her own P-item
  assert.equal(isAllowed(LOADOUT, "i0", 7, IDENTITY), false); // another P-idol's
  assert.equal(isAllowed(LOADOUT, "i0", 91, IDENTITY), false); // sense
  assert.equal(isAllowed(LOADOUT, "i0", 71, IDENTITY), false); // already in another slot
});

test("singles skip locked slots and carry the candidate's カスタム", () => {
  const moves = singleMoves(LOADOUT, { cards: [{ id: 96, customizations: { 21: 1 } }], pItemIds: [485, 7] });
  assert.equal(moves.filter((m) => m.id == 96).length, 10);
  assert.ok(!moves.some((m) => ["c0.0", "c1.0"].includes(m.slot)));
  assert.equal(moves.filter((m) => m.id == 485).length, 4);
  assert.ok(!moves.some((m) => m.id == 7));
  const after = applyMove(LOADOUT, moves[0]);
  assert.equal(after.skillCardIdGroups[0][1], 96);
  assert.deepEqual(after.customizationGroups[0][1], { 21: 1 });
  assert.equal(LOADOUT.skillCardIdGroups[0][1], 131); // the original is untouched
  const locked = singleMoves(LOADOUT, { cards: [{ id: 96 }] }, { locks: new Set(["c0.1"]) });
  assert.ok(locked.some((m) => m.slot == "c0.0") && !locked.some((m) => m.slot == "c0.1"));
});

test("combinations use different slots and stay legal in turn", () => {
  const ranked = [
    { slot: "c0.1", id: 96 },
    { slot: "c0.2", id: 96 }, // a second unique みんな大好き: never with the first
    { slot: "c0.3", id: 131 },
    { slot: "c0.1", id: 131 }, // same slot as the first
  ];
  const combos = combineMoves(LOADOUT, ranked, { depth: 3, top: 4 });
  const keys = combos.map((c) => c.map((m) => `${m.slot}:${m.id}`).join(" "));
  assert.ok(keys.includes("c0.1:96 c0.3:131"));
  assert.ok(!keys.some((k) => k.includes("c0.1:96") && k.includes("c0.2:96")));
  assert.ok(!keys.some((k) => k.includes("c0.1:96") && k.includes("c0.1:131")));
  assert.ok(combos.every((c) => c.length >= 2 && c.length <= 3));
  assert.equal(applyMoves(LOADOUT, combos[0]).skillCardIdGroups[0][1], 96);
});

test("memory candidates: what fits the loadout, each card and カスタム once", () => {
  const memories = [
    { skillCardIds: [96, 186, 24, 131, 0, 96], customizations: [{ 21: 1 }, {}, {}, {}, {}, { 21: 1 }], pItemIds: [485, 7, 91, 71] },
    { skillCardIds: [96, 131, 127, 127], customizations: [{ 21: 0 }, {}, { 36: 1, 55: 1 }, { 36: 1 }], pItemIds: [485] },
  ];
  const got = memoryCandidates(LOADOUT, memories, { cards: [{ id: 131, customizations: {} }], pItemIds: [] });
  assert.deepEqual(got.cards, [
    { id: 131, customizations: {} }, // already a candidate, kept first
    { id: 96, customizations: { 21: 1 } },
    { id: 96, customizations: { 21: 0 } }, // another カスタム of the same card
    { id: 127, customizations: { 36: 1 } }, // 127 with 36 and 55 is in the loadout
  ]);
  assert.deepEqual(got.pItemIds, [485]); // 7 another P-idol's, 91 sense, 71 already in the loadout
});

test("plan candidates: every upgraded SSR/SR card and exam P-item of the plan", () => {
  const got = planCandidates(LOADOUT, { cards: [{ id: 131, customizations: {} }], pItemIds: [] });
  assert.deepEqual(got.cards[0], { id: 131, customizations: {} });
  const ids = got.cards.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids.slice(1)) {
    const card = SkillCards.getById(id);
    assert.ok(["SSR", "SR"].includes(card.rarity) && card.upgraded, `${id} upgraded SSR/SR`);
    assert.ok(["logic", "free"].includes(card.plan) && !card.pIdolId && card.type != "trouble", `${id}`);
  }
  // 127 is held with カスタム, so plain 127 is new; the loadout's plain cards are not.
  assert.ok(ids.includes(127));
  for (const id of [617, 299, 173, 181, 297, 521, 778]) assert.ok(!ids.includes(id), `${id} held`);
  for (const id of got.pItemIds) {
    const item = PItems.getById(id);
    assert.ok(item.mode == "stage" && item.sourceType == "support" && ["logic", "free"].includes(item.plan), `${id}`);
  }
  assert.ok(!got.pItemIds.includes(71) && !got.pItemIds.includes(82), "the loadout's own P-items left out");
  const exam = planCandidates(LOADOUT, {}, { produceExam: true });
  assert.ok(exam.pItemIds.some((id) => PItems.getById(id).sourceType == "produce"));
  assert.ok(ids.length > 50 && got.pItemIds.length > 20);
});

test("メモリー合成 locks every slot but the 合成先's uncustomized cards", () => {
  const sorted = (set) => [...set].sort();
  // 合成先 memory 1: memory 2 and the P-items are fixed, and so is c0.2 (カスタム).
  assert.deepEqual(sorted(composeFixedLocks(LOADOUT, 0)), [
    "c0.2", "c1.0", "c1.1", "c1.2", "c1.3", "c1.4", "c1.5", "i0", "i1", "i2", "i3",
  ]);
  // ...and her own card starts locked, as without the preset.
  assert.deepEqual(sorted(composeLocks(LOADOUT, 0)), [
    "c0.0", "c0.2", "c1.0", "c1.1", "c1.2", "c1.3", "c1.4", "c1.5", "i0", "i1", "i2", "i3",
  ]);
  assert.deepEqual(sorted(composeLocks(LOADOUT, 1)), [
    "c0.0", "c0.1", "c0.2", "c0.3", "c0.4", "c0.5", "c1.0", "c1.3", "i0", "i1", "i2", "i3",
  ]);
  // The swaps are the 合成先's open slots times the 候補, no P-items.
  const candidates = composeCandidates({
    cards: [{ id: 96, customizations: { 21: 1 } }, { id: 96 }, { id: 1 }],
    pItemIds: [485],
  });
  assert.deepEqual(candidates, {
    cards: [{ id: 96, customizations: {} }, { id: 1, customizations: {} }],
    pItemIds: [],
  });
  const moves = singleMoves(LOADOUT, candidates, { locks: composeLocks(LOADOUT, 0) });
  assert.deepEqual([...new Set(moves.map((m) => m.slot))].sort(), ["c0.1", "c0.3", "c0.4", "c0.5"]);
  assert.ok(moves.every((m) => !Object.keys(m.customizations).length));
});
