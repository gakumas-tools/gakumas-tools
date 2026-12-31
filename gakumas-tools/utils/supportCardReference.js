import {
  PItems,
  SkillCards,
  SupportCards,
} from "gakumas-data";
import { EntityTypes } from "@/utils/entities";

// The reference pages for support cards: /dex/reference/support-cards lists
// them, /dex/reference/support-cards/<id> shows one as its detail screen does,
// at the level the row was read (level, limitBreak).

export const SUPPORT_CARD_TYPES = ["vocal", "dance", "visual", "assist"];
const RARITY_ORDER = { SSR: 0, SR: 1, R: 2 };

export function supportCardPath(id) {
  return `/dex/reference/support-cards/${id}`;
}

// Only a plain id is looked up, so each support card has one URL.
export function getReferenceSupportCard(id) {
  if (!/^[1-9]\d*$/.test(String(id))) return null;
  return SupportCards.getById(Number(id)) || null;
}

// Rarest first, then newest.
function compareSupportCards(a, b) {
  return (
    (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9) || b.id - a.id
  );
}

// [{ type, supportCards }] in SUPPORT_CARD_TYPES order, leaving out empty types.
export function groupedSupportCards(cards = SupportCards.getAll()) {
  return SUPPORT_CARD_TYPES.map((type) => ({
    type,
    supportCards: cards.filter((c) => c.type == type).sort(compareSupportCards),
  })).filter((group) => group.supportCards.length);
}

export function supportCardPaths() {
  return SupportCards.getAll().map((c) => supportCardPath(c.id));
}

// What the card's event brings that has a page of ours: { skillCard, pItem }.
export function supportCardBrings(card) {
  return {
    skillCard: card.skillCardId ? SkillCards.getById(card.skillCardId) : null,
    pItem: card.pItemId ? PItems.getById(card.pItemId) : null,
  };
}

// The support card whose event brings this skill card or P-item, as a list.
export function supportCardsBringing(type, id) {
  const card =
    type == EntityTypes.SKILL_CARD
      ? SupportCards.getBySkillCardId(id)
      : type == EntityTypes.P_ITEM
        ? SupportCards.getByPItemId(id)
        : null;
  return card ? [card] : [];
}
