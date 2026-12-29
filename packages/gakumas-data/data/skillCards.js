import SKILL_CARDS from "../csv/skill_cards.csv";
import PLUS_PLUS_CARDS from "../csv/skill_cards_plus_plus.csv";
import PLUS_3_CARDS from "../csv/skill_cards_plus_3.csv";
import { getSkillCardContestPower } from "../utils/contestPower";
import { deserializeEffectSequence } from "../utils/effects";
import { lazyParse } from "../utils/lazyParse";
import { PREVIEW_CARD_IDS } from "../utils/previews";

SKILL_CARDS.forEach((skillCard) => {
  skillCard._type = "skillCard";
  // A single id is parsed as a number, so split its string form.
  skillCard.availableCustomizations = String(
    skillCard.availableCustomizations ?? "",
  )
    .split(",")
    .filter((c) => c);
  skillCard.limit = skillCard.limit || null;
  skillCard.pIdolId = skillCard.pIdolId || null;
  skillCard.preview = PREVIEW_CARD_IDS.has(skillCard.id);
  skillCard.contestPower = getSkillCardContestPower(skillCard);
});

const parsed = lazyParse(SKILL_CARDS, (skillCard) => {
  skillCard.conditions = deserializeEffectSequence(skillCard.conditions);
  skillCard.cost = deserializeEffectSequence(skillCard.cost);
  skillCard.actions = deserializeEffectSequence(skillCard.actions);
  skillCard.effects = deserializeEffectSequence(skillCard.effects);
});

// ++ cards (skill_cards_plus_plus.csv) have no id of their own in the game:
// a ++ card is its + card raised one more level, which スキルカードサポート
// does only inside a lesson or exam. So a ++ row's id is its + card's id, and
// it is found by (id, level 2), never by id alone: getById never returns one,
// and getAll/getFiltered never list them, so card pickers, images and the
// classifiers don't see them.
// +++ cards (skill_cards_plus_3.csv) are the same, one level higher: found
// by (id, level 3). The game shows them in a TOPS deck (red ＋3 badge, a
// cost and score of their own, no カスタマイズ).
[
  [PLUS_PLUS_CARDS, 2],
  [PLUS_3_CARDS, 3],
].forEach(([cards, level]) =>
  cards.forEach((skillCard) => {
    skillCard._type = "skillCard";
    skillCard.availableCustomizations = [];
    skillCard.limit = skillCard.limit || null;
    skillCard.pIdolId = skillCard.pIdolId || null;
    skillCard.upgradeLevel = level;
    skillCard.contestPower = getSkillCardContestPower(skillCard);
  }),
);

function parseLevelCard(skillCard) {
  skillCard.conditions = deserializeEffectSequence(skillCard.conditions);
  skillCard.cost = deserializeEffectSequence(skillCard.cost);
  skillCard.actions = deserializeEffectSequence(skillCard.actions);
  skillCard.effects = deserializeEffectSequence(skillCard.effects);
}
const parsedPlusPlus = lazyParse(PLUS_PLUS_CARDS, parseLevelCard);
const parsedPlus3 = lazyParse(PLUS_3_CARDS, parseLevelCard);

const SKILL_CARDS_BY_ID = SKILL_CARDS.reduce((acc, cur) => {
  acc[cur.id] = cur;
  return acc;
}, Object.create(null));

// Keyed by the + card's id, which is the ++ row's own id.
const PLUS_PLUS_BY_PLUS_ID = PLUS_PLUS_CARDS.reduce((acc, cur) => {
  acc[cur.id] = cur;
  return acc;
}, Object.create(null));

const PLUS_3_BY_PLUS_ID = PLUS_3_CARDS.reduce((acc, cur) => {
  acc[cur.id] = cur;
  return acc;
}, Object.create(null));

class SkillCards {
  static getAll() {
    return parsed.all();
  }

  // The base or + card with this id. Never a ++ card: use getAtLevel.
  static getById(id) {
    return parsed.one(SKILL_CARDS_BY_ID[id]);
  }

  // The card with this id at a level: level 2 is the ++ card of the + card
  // with this id (null if the game has none, or the id isn't a + card);
  // anything else (undefined, 0, 1) is getById(id). A separate name rather
  // than a second getById argument, because getById is passed to .map(),
  // which would hand it the index as the level.
  static getAtLevel(id, level) {
    if (level == 2) return SkillCards.getPlusPlus(id);
    if (level == 3) return SkillCards.getPlus3(id);
    return SkillCards.getById(id);
  }

  // The ++ card スキルカードサポート turns this + card into, if the game has one.
  static getPlusPlus(id) {
    const skillCard = PLUS_PLUS_BY_PLUS_ID[id];
    return skillCard ? parsedPlusPlus.one(skillCard) : null;
  }

  // The +++ card of this + card, if the game has shown one.
  static getPlus3(id) {
    const skillCard = PLUS_3_BY_PLUS_ID[id];
    return skillCard ? parsedPlus3.one(skillCard) : null;
  }

  static getFiltered({
    rarities,
    types,
    plans,
    unlockPlvs,
    sourceTypes,
    pIdolIds,
  }) {
    return SKILL_CARDS.filter((skillCard) => {
      if (rarities && !rarities.includes(skillCard.rarity)) return false;
      if (types && !types.includes(skillCard.type)) return false;
      if (plans && !plans.includes(skillCard.plan)) return false;
      if (unlockPlvs && !unlockPlvs.includes(skillCard.unlockPlv)) return false;
      if (sourceTypes && !sourceTypes.includes(skillCard.sourceType))
        return false;
      if (pIdolIds && !pIdolIds.includes(skillCard.pIdolId)) return false;
      return true;
    }).map(parsed.one);
  }
}

export default SkillCards;
