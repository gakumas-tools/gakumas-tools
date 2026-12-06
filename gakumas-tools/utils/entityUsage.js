import { PItems, SkillCards } from "gakumas-data";
import { EntityTypes, isEntityHidden } from "@/utils/entities";
import { runPIdolId } from "@/utils/runStats";
import { getReferenceStage } from "@/utils/stageReference";

// Who uses a skill card or P-item, from the newest listed runs on the site:
// how many players have it in a run, and the P-idols and stages they use it
// with most. A card and its + form count as one (players upgrade cards in
// produce, so a run may hold either), and so do a P-item and its +. Each
// player counts once, with their newest run that has it. What the site hides
// elsewhere stays hidden here.

// Below this many players, a tally says more about one player than about
// the card, so none is shown.
export const ENTITY_USAGE_MIN_PLAYERS = 3;
// How many players' runs each card's tally reads (their newest with it).
export const ENTITY_USAGE_MAX_PLAYERS = 50;
// How many P-idols and stages are shown.
export const ENTITY_USAGE_TOP = 5;

const DATA = {
  [EntityTypes.SKILL_CARD]: SkillCards,
  [EntityTypes.P_ITEM]: PItems,
};

// A card's family: the id of its base form, found by name ("X+" → "X").
const baseIds = new Map();
function baseId(type, id) {
  const key = `${type}:${id}`;
  if (!baseIds.has(key)) {
    const data = DATA[type];
    const entity = data.getById(id);
    let base = entity ? entity.id : null;
    if (entity?.upgraded && entity.name.endsWith("+")) {
      const name = entity.name.slice(0, -1);
      // Some P-items share a name (a ポーチ in each カスタマイズ), so the base
      // is the nearest one listed before it.
      const found = data
        .getAll()
        .filter(
          (other) =>
            !other.upgraded && other.name == name && other.id < entity.id,
        )
        .reduce((best, other) => (!best || other.id > best.id ? other : best), null);
      if (found) base = found.id;
    }
    baseIds.set(key, base);
  }
  return baseIds.get(key);
}

function familyKeys(type, ids) {
  const keys = new Set();
  for (const id of ids) {
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    if (isEntityHidden(type, id)) continue;
    const base = baseId(type, id);
    if (base) keys.add(`${type}:${base}`);
  }
  return keys;
}

function runKeys(run) {
  const cards = (Array.isArray(run?.skillCardIdGroups) ? run.skillCardIdGroups : [])
    .flat()
    // An entry is a card id, or { id, level } for a ++ card.
    .map((entry) => entry?.id ?? entry);
  const items = Array.isArray(run?.pItemIds) ? run.pItemIds : [];
  return new Set([
    ...familyKeys(EntityTypes.SKILL_CARD, cards),
    ...familyKeys(EntityTypes.P_ITEM, items),
  ]);
}

function tally(counts, id) {
  counts.set(id, (counts.get(id) || 0) + 1);
}

function ranked(counts, top) {
  return [...counts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, top);
}

/**
 * Every card's and P-item's tally from the newest listed runs (newest
 * first, each with an account): { players, entities }, where players is how
 * many players the runs come from.
 */
export function indexEntityUsage(
  runs,
  { maxPlayers = ENTITY_USAGE_MAX_PLAYERS } = {},
) {
  const list = Array.isArray(runs) ? runs.filter(Boolean) : [];
  const players = new Set();
  const entities = new Map();
  for (const run of list) {
    if (run.account == null) continue;
    players.add(run.account);
    const pIdolId = run.pIdolId || runPIdolId(run);
    const stage = getReferenceStage(run.stageId);
    for (const key of runKeys(run)) {
      let entry = entities.get(key);
      if (!entry) {
        entry = { players: new Set(), pIdols: new Map(), stages: new Map() };
        entities.set(key, entry);
      }
      // Each player once, with their newest run that has it.
      if (entry.players.has(run.account)) continue;
      if (entry.players.size >= maxPlayers) continue;
      entry.players.add(run.account);
      if (pIdolId && !isEntityHidden(EntityTypes.P_IDOL, pIdolId))
        tally(entry.pIdols, pIdolId);
      if (stage) tally(entry.stages, stage.id);
    }
  }
  return { players: players.size, entities };
}

/**
 * { players, total, pIdols, stages } for one skill card or P-item: players
 * is how many of the total players use it (up to the cap), pIdols and stages
 * [{ id, count }] most used first. null when too few players use it.
 */
export function entityUsage(
  index,
  type,
  id,
  { min = ENTITY_USAGE_MIN_PLAYERS, top = ENTITY_USAGE_TOP } = {},
) {
  if (!index || !DATA[type] || isEntityHidden(type, id)) return null;
  const base = baseId(type, id);
  const entry = base && index.entities.get(`${type}:${base}`);
  if (!entry || entry.players.size < min) return null;
  return {
    players: entry.players.size,
    total: index.players,
    pIdols: ranked(entry.pIdols, top),
    stages: ranked(entry.stages, top),
  };
}
