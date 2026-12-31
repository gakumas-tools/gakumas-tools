import { test } from "node:test";
import assert from "node:assert/strict";
import { SupportCards } from "gakumas-data";
import { EntityTypes } from "../../../../gakumas-tools/utils/entities.js";
import {
  getReferenceSupportCard,
  groupedSupportCards,
  supportCardBrings,
  supportCardPath,
  supportCardPaths,
  supportCardsBringing,
} from "../../../../gakumas-tools/utils/supportCardReference.js";

test("support card rows split their screen lines", () => {
  for (const card of SupportCards.getAll()) {
    assert.equal(card._type, "supportCard");
    assert.ok(card.events.length > 0, `#${card.id} events`);
    assert.ok(card.abilities.length > 0 && card.abilities.length <= 6, `#${card.id} abilities`);
    assert.ok(card.events.every((l) => l && !l.includes("|")));
  }
});

test("getReferenceSupportCard finds a card by a plain id only", () => {
  const card = SupportCards.getAll()[0];
  assert.equal(getReferenceSupportCard(String(card.id))?.id, card.id);
  assert.equal(getReferenceSupportCard(`0${card.id}`), null);
  assert.equal(getReferenceSupportCard("999999"), null);
  assert.equal(getReferenceSupportCard("1.5"), null);
});

test("groupedSupportCards groups by type, rarest first, then newest", () => {
  const cards = [
    { id: 1, type: "visual", rarity: "R" },
    { id: 2, type: "visual", rarity: "SSR" },
    { id: 3, type: "vocal", rarity: "SR" },
    { id: 4, type: "visual", rarity: "SSR" },
  ];
  assert.deepEqual(
    groupedSupportCards(cards).map((g) => [g.type, g.supportCards.map((c) => c.id)]),
    [["vocal", [3]], ["visual", [4, 2, 1]]],
  );
});

test("every support card has one path", () => {
  const paths = supportCardPaths();
  assert.equal(new Set(paths).size, SupportCards.getAll().length);
  assert.ok(paths.includes(supportCardPath(SupportCards.getAll()[0].id)));
});

test("what a card brings links back to the card", () => {
  for (const card of SupportCards.getAll()) {
    const { skillCard, pItem } = supportCardBrings(card);
    if (skillCard)
      assert.deepEqual(supportCardsBringing(EntityTypes.SKILL_CARD, skillCard.id), [card]);
    if (pItem) assert.deepEqual(supportCardsBringing(EntityTypes.P_ITEM, pItem.id), [card]);
  }
  assert.deepEqual(supportCardsBringing(EntityTypes.P_DRINK, 1), []);
});
