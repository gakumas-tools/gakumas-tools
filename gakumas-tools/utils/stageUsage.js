import { PItems, SkillCards } from "gakumas-data";
import { EntityTypes, isEntityHidden } from "@/utils/entities";
import { runPIdolId } from "@/utils/runStats";

// What players' listed runs for a stage use: each P-idol, skill card and
// P-item, with how many of the runs have it, most used first. One run per
// player goes in (their best), so a player who lists many runs counts once.
// A P-idol's own cards and P-item, and the cards every deck starts with,
// come with the P-idol, so they're left out: the P-idol row says it. What
// the site hides elsewhere stays hidden here.

// Below this many players' runs, a tally says more about one player than
// about the stage, so none is shown.
export const STAGE_USAGE_MIN_RUNS = 3;
// How many of each kind are shown.
export const STAGE_USAGE_TOP = 8;

const ownedByPIdol = (entity) =>
  entity?.sourceType == "pIdol" || entity?.sourceType == "default";

function skillCardIds(run) {
  const groups = Array.isArray(run?.skillCardIdGroups)
    ? run.skillCardIdGroups
    : [];
  return groups
    .flat()
    // An entry is a card id, or { id, level } for a ++ card.
    .map((entry) => entry?.id ?? entry)
    .filter((id) => Number.isSafeInteger(id) && id > 0)
    .filter((id) => {
      const card = SkillCards.getById(id);
      return (
        card &&
        !ownedByPIdol(card) &&
        !isEntityHidden(EntityTypes.SKILL_CARD, id)
      );
    });
}

function pItemIds(run) {
  const ids = Array.isArray(run?.pItemIds) ? run.pItemIds : [];
  return ids
    .filter((id) => Number.isSafeInteger(id) && id > 0)
    .filter((id) => {
      const item = PItems.getById(id);
      return (
        item && !ownedByPIdol(item) && !isEntityHidden(EntityTypes.P_ITEM, id)
      );
    });
}

// [{ id, count }], most used first; ties keep the order first seen, which is
// the order of the best runs.
function ranked(counts, top) {
  return [...counts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, top);
}

function tally(counts, ids) {
  for (const id of new Set(ids)) counts.set(id, (counts.get(id) || 0) + 1);
}

/**
 * { runs, pIdols, skillCards, pItems } from a stage's listed runs (one per
 * player), or null when there are too few to say anything.
 */
export function tallyStageUsage(
  runs,
  { min = STAGE_USAGE_MIN_RUNS, top = STAGE_USAGE_TOP } = {},
) {
  const list = Array.isArray(runs) ? runs.filter(Boolean) : [];
  if (list.length < min) return null;
  const pIdols = new Map();
  const skillCards = new Map();
  const pItems = new Map();
  for (const run of list) {
    const pIdolId = runPIdolId(run);
    if (pIdolId && !isEntityHidden(EntityTypes.P_IDOL, pIdolId))
      tally(pIdols, [pIdolId]);
    tally(skillCards, skillCardIds(run));
    tally(pItems, pItemIds(run));
  }
  return {
    runs: list.length,
    pIdols: ranked(pIdols, top),
    skillCards: ranked(skillCards, top),
    pItems: ranked(pItems, top),
  };
}
