// A ++ card is the id of its + card at level 2. For every ++ row, a state
// holding the card at level 2 (from a loadout, or upgraded in the stage) must
// read the ++ card on every engine lookup path, while getById(id) still
// returns the + card.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SkillCards } from "gakumas-data";
import {
  S,
  getBaseId,
  handLogCard,
  hasCardId,
  isSameSkillCard,
  skillCardLogEntity,
  skillCardOf,
} from "gakumas-engine";
import { createEngine } from "./helpers.mjs";

const PLUS_PLUS_IDS = [
  ...new Set(
    SkillCards.getAll()
      .map((c) => c.id)
      .filter((id) => SkillCards.getPlusPlus(id)),
  ),
];
const ATTRIBUTES = ["conditions", "cost", "actions", "effects"];
const same = (a, b) => JSON.stringify(a ?? []) == JSON.stringify(b ?? []);

function stateWith(skillCardIds) {
  const engine = createEngine({ skillCardIds });
  const state = engine.getInitialState(true);
  return { engine, state };
}

test("there are ++ rows to check, each at the id of an upgraded (+) card", () => {
  assert.ok(PLUS_PLUS_IDS.length >= 33);
  for (const id of PLUS_PLUS_IDS) {
    const plus = SkillCards.getById(id);
    const plusPlus = SkillCards.getPlusPlus(id);
    assert.equal(plus.upgraded, true, `${id}`);
    assert.notEqual(plus.upgradeLevel, 2, `${id}`);
    assert.equal(plusPlus.id, id);
    assert.equal(plusPlus.upgradeLevel, 2);
    assert.equal(plusPlus.name, `${plus.name}+`);
    assert.equal(SkillCards.getAtLevel(id, 2), plusPlus);
    assert.equal(SkillCards.getAtLevel(id), plus);
    assert.equal(SkillCards.getAtLevel(id, 1), plus);
  }
});

for (const id of PLUS_PLUS_IDS) {
  const plus = SkillCards.getById(id);
  const plusPlus = SkillCards.getPlusPlus(id);

  test(`${plusPlus.name} (${id} at level 2) reads as the ++ card everywhere`, () => {
    // From the loadout.
    const { engine, state } = stateWith([{ id, level: 2 }]);
    const cm = engine.cardManager;
    const k = state[S.cardMap].findIndex((c) => c.id == id && c.level == 2);
    assert.ok(k >= 0, "the ++ card is in the deck");
    const entry = state[S.cardMap][k];
    assert.equal(entry.baseId, getBaseId(plusPlus));
    assert.equal(entry.baseId, id - 1);

    // The one lookup every path goes through, and getById left alone.
    assert.equal(skillCardOf(entry), plusPlus);
    assert.equal(SkillCards.getById(entry.id), plus);

    // Lines, conditions, costs and effects come from the ++ row.
    for (const attribute of ATTRIBUTES) {
      assert.deepEqual(
        cm.computeLines(entry, attribute),
        plusPlus[attribute] || [],
        attribute,
      );
    }

    // The profile is the ++ card's own, not the + card's.
    const plusState = stateWith([id]);
    const p = plusState.state[S.cardMap].findIndex((c) => c.id == id);
    assert.equal(plusState.state[S.cardMap][p].level, undefined);
    for (const attribute of ATTRIBUTES) {
      const ppLines = cm.getLines(state, k, attribute);
      const pLines = plusState.engine.cardManager.getLines(
        plusState.state,
        p,
        attribute,
      );
      assert.equal(ppLines.length, (plusPlus[attribute] || []).length);
      assert.equal(
        same(ppLines, pLines),
        same(plusPlus[attribute], plus[attribute]),
        `${attribute}: ++ and + lines differ exactly when their rows do`,
      );
    }
    assert.notEqual(cm.profileOf(state, k), plusState.engine.cardManager.profileOf(plusState.state, p));

    // Static fields.
    assert.equal(cm.getCardSourceType(state, k), plusPlus.sourceType);
    assert.equal(cm.getCardRarity(state, k), plusPlus.rarity);
    assert.equal(cm.isForceInitialHand(state, k), !!plusPlus.forceInitialHand);
    assert.equal(typeof cm.isCardUsable(state, k), "boolean");

    // Targeting: type, basic, pIdol and baseId pick it; an exact id doesn't.
    assert.ok(cm.getTargetRuleCards(state, plusPlus.type).has(k));
    assert.equal(
      cm.getTargetRuleCards(state, "basic").has(k),
      plusPlus.name.includes("基本"),
    );
    assert.equal(
      cm.getTargetRuleCards(state, "pIdol").has(k),
      plusPlus.sourceType == "pIdol",
    );
    assert.ok(cm.getTargetRuleCards(state, String(id - 1)).has(k));
    assert.equal(hasCardId(entry, id), false);

    // Card effects set at the start carry the ++ card as their source.
    state[S.effects] = [];
    engine.effectManager.initializeCardEffects(state);
    const sources = state[S.effects]
      .map((e) => e.source)
      .filter((s) => s?.idx == k && s.primary);
    assert.equal(sources.length > 0, !!(plusPlus.effects || []).length);
    for (const source of sources) {
      assert.equal(source.id, id);
      assert.equal(source.level, 2);
    }

    // Logs and hand lists carry the level.
    assert.deepEqual(skillCardLogEntity(entry), { type: "skillCard", id, level: 2 });
    assert.deepEqual(handLogCard(entry), { id, c: undefined, level: 2 });

    // スキルカードサポート raises the base card to +, then a レッスン中強化
    // raises that copy to the same ++ card.
    const upgraded = stateWith([id - 1]);
    const u = upgraded.state[S.cardMap].findIndex((c) => c.id == id - 1);
    assert.equal(upgraded.engine.cardManager.supportUpgrade(upgraded.state, u), true);
    assert.equal(upgraded.state[S.cardMap][u].id, id);
    assert.equal(upgraded.engine.cardManager.upgradeToPlusPlus(upgraded.state, u), true);
    const upEntry = upgraded.state[S.cardMap][u];
    assert.equal(upEntry.id, id);
    assert.equal(upEntry.level, 2);
    assert.ok(isSameSkillCard(upEntry, entry));
    assert.equal(skillCardOf(upEntry), plusPlus);
    for (const attribute of ATTRIBUTES) {
      assert.deepEqual(
        upgraded.engine.cardManager.getLines(upgraded.state, u, attribute),
        cm.getLines(state, k, attribute),
        attribute,
      );
    }
    assert.equal(upgraded.engine.cardManager.upgradeToPlusPlus(upgraded.state, u), false);

    // スキルカードサポート to ++, then undone: back to the + id, no level.
    const support = stateWith([id]);
    const s = support.state[S.cardMap].findIndex((c) => c.id == id);
    assert.equal(support.engine.cardManager.supportUpgrade(support.state, s), true);
    assert.equal(skillCardOf(support.state[S.cardMap][s]), plusPlus);
    support.engine.cardManager.revertSupportUpgrade(support.state, s);
    const reverted = support.state[S.cardMap][s];
    assert.equal(reverted.id, id);
    assert.equal("level" in reverted, false);
    assert.equal(skillCardOf(reverted), plus);
  });
}
