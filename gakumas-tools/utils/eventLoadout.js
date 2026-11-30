import {
  Customizations,
  HIDDEN_CARD_IDS,
  HIDDEN_ITEM_IDS,
  PItems,
  SkillCards,
} from "gakumas-data";
import { getParamCap } from "gakumas-engine";
import { loadoutProblems } from "gakumas-loadout";

// The loadout a player brings to an event that takes one (loadout: null in
// events.js): the cards, P-items and params of their own memories, within
// the event's limits. The stage, the seed and the support bonus are the
// event's. The site checks the loadout before replaying an entry on it, so
// the board ranks only plays a contest loadout could make.

export const MEMORY_SLOTS = 2;
export const CARDS_PER_MEMORY = 6;
export const P_ITEM_SLOTS = 4;

/** An event's limits on the loadouts players bring. */
export function eventLimits(event) {
  return {
    param: event.limits?.param ?? getParamCap(event.stage.season),
    stamina: event.limits?.stamina,
  };
}

const isId = (id) => Number.isInteger(id) && id >= 0;
const padded = (ids, length) =>
  ids.concat(new Array(Math.max(0, length - ids.length)).fill(0));

function fitsPlan(entity, plan) {
  return entity.plan == "free" || entity.plan == plan;
}

function cardProblem(id) {
  if (!id) return null;
  const card = SkillCards.getById(id);
  if (!card || HIDDEN_CARD_IDS.has(id) || card.type == "trouble") {
    return "card";
  }
  return null;
}

function pItemProblem(id) {
  if (!id) return null;
  const item = PItems.getById(id);
  if (
    !item ||
    HIDDEN_ITEM_IDS.has(id) ||
    item.mode != "stage" ||
    item.sourceType == "produce"
  ) {
    return "pItem";
  }
  return null;
}

function customizationProblem(cardId, customizations) {
  if (customizations == null) return null;
  if (typeof customizations != "object" || Array.isArray(customizations)) {
    return "customization";
  }
  const available = cardId
    ? SkillCards.getById(cardId).availableCustomizations || []
    : [];
  for (const [key, level] of Object.entries(customizations)) {
    if (level === 0) continue;
    const id = Number(key);
    const max = Customizations.getById(id)?.max;
    if (
      !available.some((a) => a == id) ||
      !Number.isInteger(level) ||
      level < 0 ||
      level > max
    ) {
      return "customization";
    }
  }
  return null;
}

/**
 * The loadout to replay for a player's entry in `event`, or the reason it
 * can't be played there: { loadout } or { problem }. Only the fields the
 * player brings are read; the rest are the event's.
 */
export function eventLoadout(event, brought) {
  if (!brought || typeof brought != "object" || Array.isArray(brought)) {
    return { problem: "shape" };
  }
  const { params, pItemIds, skillCardIdGroups, customizationGroups } = brought;
  if (
    !Array.isArray(params) ||
    params.length != 4 ||
    !params.every(Number.isInteger) ||
    !Array.isArray(pItemIds) ||
    pItemIds.length > P_ITEM_SLOTS ||
    !pItemIds.every(isId) ||
    !Array.isArray(skillCardIdGroups) ||
    !skillCardIdGroups.length ||
    skillCardIdGroups.length > MEMORY_SLOTS ||
    !skillCardIdGroups.every(
      (ids) =>
        Array.isArray(ids) &&
        ids.length <= CARDS_PER_MEMORY &&
        ids.every(isId),
    ) ||
    (customizationGroups != null &&
      (!Array.isArray(customizationGroups) ||
        customizationGroups.length > skillCardIdGroups.length ||
        !customizationGroups.every(
          (group, i) =>
            group == null ||
            (Array.isArray(group) &&
              group.length <= skillCardIdGroups[i].length),
        )))
  ) {
    return { problem: "shape" };
  }

  const limits = eventLimits(event);
  if (params.slice(0, 3).some((p) => p < 0 || p > limits.param)) {
    return { problem: "param" };
  }
  if (params[3] < 1 || (limits.stamina != null && params[3] > limits.stamina)) {
    return { problem: "stamina" };
  }

  const cardIds = skillCardIdGroups.flat().filter(Boolean);
  if (!cardIds.length) return { problem: "noCards" };
  for (const id of cardIds) {
    const problem = cardProblem(id);
    if (problem) return { problem };
  }
  for (const id of pItemIds) {
    const problem = pItemProblem(id);
    if (problem) return { problem };
  }
  for (const [i, ids] of skillCardIdGroups.entries()) {
    for (const [j, id] of ids.entries()) {
      const problem = customizationProblem(id, customizationGroups?.[i]?.[j]);
      if (problem) return { problem };
    }
  }

  // One plan: the stage's, or on a free stage whichever the loadout's
  // planned cards and P-items share.
  const entities = [
    ...cardIds.map((id) => SkillCards.getById(id)),
    ...pItemIds.filter(Boolean).map((id) => PItems.getById(id)),
  ];
  const plans = new Set(
    entities.map((e) => e.plan).filter((plan) => plan != "free"),
  );
  const stagePlan = event.stage.plan;
  if (
    plans.size > 1 ||
    (stagePlan != "free" && !entities.every((e) => fitsPlan(e, stagePlan)))
  ) {
    return { problem: "plan" };
  }

  const groups = skillCardIdGroups.map((ids) => padded(ids, CARDS_PER_MEMORY));
  const items = padded(pItemIds, P_ITEM_SLOTS);
  if (loadoutProblems({ skillCardIdGroups: groups, pItemIds: items }).length) {
    return { problem: "combination" };
  }

  return {
    loadout: {
      stageId: null,
      enterPercents: false,
      supportBonus: event.supportBonus ?? 0,
      params: [...params],
      pItemIds: items,
      skillCardIdGroups: groups,
      customizationGroups: groups.map((ids, i) =>
        ids.map((id, j) => {
          const c = customizationGroups?.[i]?.[j] ?? {};
          return Object.fromEntries(
            Object.entries(c).filter(([, level]) => level > 0),
          );
        }),
      ),
    },
  };
}
