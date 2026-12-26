import SUPPORT_CARDS from "../csv/support_cards.csv";
import { PREVIEW_SUPPORT_CARD_IDS } from "../utils/previews";

// Support cards as the game's detail screen shows them, read at one level:
// level and limitBreak say which (上限解放 count). events and abilities are
// the screen's lines in its order; skillCardId / pItemId is what the card's
// event brings, a row of ours. capture names the screen each row was read from.

const split = (text) =>
  String(text ?? "")
    .split("|")
    .map((line) => line.trim())
    .filter(Boolean);

SUPPORT_CARDS.forEach((card) => {
  card._type = "supportCard";
  card.preview = PREVIEW_SUPPORT_CARD_IDS.has(card.id);
  card.events = split(card.events);
  card.abilities = split(card.abilities);
  card.skillCardId = card.skillCardId || null;
  card.pItemId = card.pItemId || null;
});

const BY_ID = SUPPORT_CARDS.reduce((acc, cur) => {
  acc[cur.id] = cur;
  return acc;
}, Object.create(null));

// The card that brings each skill card and P-item, by our row id.
const BY_SKILL_CARD = Object.create(null);
const BY_P_ITEM = Object.create(null);
for (const card of SUPPORT_CARDS) {
  if (card.skillCardId) BY_SKILL_CARD[card.skillCardId] = card;
  if (card.pItemId) BY_P_ITEM[card.pItemId] = card;
}

class SupportCards {
  static getAll() {
    return SUPPORT_CARDS;
  }

  static getById(id) {
    return BY_ID[id];
  }

  static getBySkillCardId(id) {
    return BY_SKILL_CARD[id] || null;
  }

  static getByPItemId(id) {
    return BY_P_ITEM[id] || null;
  }
}

export default SupportCards;
