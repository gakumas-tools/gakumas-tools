import { Customizations, PItems, SkillCards } from "gakumas-data";
import { parseCsvRecords } from "gakumas-data/utils/csv.js";

// What the top 100 players of an H.I.F ranking run, one CSV per idol
// (data/hifTop100/<idolId>.csv): header kind,name,count. kind is pItem,
// memory (a skill card on a memory) or customization; name is the in-game
// name as shown (cards with their + / ++, a customization as
// "<card name>:<customization>"); count is how many of the 100 use it.
// An optional 4th column, plan (センス / ロジック / アノマリー), tells apart
// P-items that share a name across plans. A name ending " (base/+)" is one
// whose icon couldn't show whether it was upgraded: it resolves to the base.
// Counts only: nothing about any one player.

export const HIF_TOP100_KINDS = ["pItem", "memory", "customization"];
export const HIF_TOP100_PLAYERS = 100;

const HEADER = ["kind", "name", "count"];
const PLANS = { センス: "sense", ロジック: "logic", アノマリー: "anomaly" };
const PLAN_IDS = new Set(Object.values(PLANS));
const EITHER_SUFFIX = " (base/+)";

// "name (base/+)" → the base name, and whether it was marked so.
function splitEither(name) {
  if (!name.endsWith(EITHER_SUFFIX)) return { name, either: false };
  return { name: name.slice(0, -EITHER_SUFFIX.length).trim(), either: true };
}

// Rows as the csv loader or parseCsvRecords gives them: checks each one and
// returns { kind, name, count, plan } with name a string and count an
// integer no more than players, the entries read for that idol.
export function validateHifTop100Records(
  records,
  players = HIF_TOP100_PLAYERS,
) {
  if (
    !Number.isInteger(players) ||
    players < 1 ||
    players > HIF_TOP100_PLAYERS
  ) {
    throw new Error(`hifTop100: players must be 1-${HIF_TOP100_PLAYERS}`);
  }
  return records.map((record, i) => {
    const line = i + 2;
    const keys = Object.keys(record);
    if (HEADER.some((key) => !keys.includes(key))) {
      throw new Error(`hifTop100: the header must be ${HEADER.join(",")}`);
    }
    const kind = String(record.kind ?? "").trim();
    const name = String(record.name ?? "").trim();
    const count = Number(record.count);
    if (!HIF_TOP100_KINDS.includes(kind)) {
      throw new Error(`hifTop100: line ${line} has unknown kind "${kind}"`);
    }
    if (!name) throw new Error(`hifTop100: line ${line} has no name`);
    if (!Number.isInteger(count) || count < 0 || count > players) {
      throw new Error(`hifTop100: line ${line} count must be 0-${players}`);
    }
    const planText = String(record.plan ?? "").trim();
    const plan = PLANS[planText] ?? (PLAN_IDS.has(planText) ? planText : null);
    if (planText && !plan) {
      throw new Error(`hifTop100: line ${line} has unknown plan "${planText}"`);
    }
    return { kind, name, count, plan };
  });
}

export function parseHifTop100Csv(text) {
  const records = parseCsvRecords(text);
  if (!records.length) return [];
  return validateHifTop100Records(records);
}

const byName = (entities) =>
  entities.reduce((acc, entity) => {
    (acc[entity.name] ||= []).push(entity);
    return acc;
  }, Object.create(null));

let index = null;
function getIndex() {
  if (index) return index;
  const skillCards = SkillCards.getAll();
  // ++ cards are looked up by id only (never listed), so add them by name.
  const plusPlus = skillCards
    .map((skillCard) => SkillCards.getPlusPlus(skillCard.id))
    .filter(Boolean);
  index = {
    pItems: byName(PItems.getAll()),
    skillCards: byName([...skillCards, ...plusPlus]),
  };
  return index;
}

// The one entity with this name, or null when none or several have it (a few
// P-item names are shared by items of different plans).
function unique(candidates) {
  if (candidates?.length == 1)
    return { entity: candidates[0], ambiguous: false };
  return { entity: null, ambiguous: (candidates?.length || 0) > 1 };
}

function resolvePItem(shown, plan) {
  const { name, either } = splitEither(shown);
  let candidates = getIndex().pItems[name];
  if (plan && candidates) {
    candidates = candidates.filter((pItem) => pItem.plan == plan);
  }
  const { entity, ambiguous } = unique(candidates);
  return { pItemId: entity?.id ?? null, ambiguous, either };
}

function resolveSkillCard(shown) {
  const { name, either } = splitEither(shown);
  const { entity, ambiguous } = unique(getIndex().skillCards[name]);
  // A ++ card has its + card's id; level 2 tells them apart.
  const level = entity?.upgradeLevel == 2 ? 2 : undefined;
  return { skillCardId: entity?.id ?? null, level, ambiguous, either };
}

// "<card name>:<customization>": the card is the part before a colon that
// names a known card (card names have no colon today, but try each split),
// and the customization is one of that card's by its in-game name.
function resolveCustomization(name) {
  const splits = [];
  for (let i = name.indexOf(":"); i > 0; i = name.indexOf(":", i + 1)) {
    splits.push([name.slice(0, i).trim(), name.slice(i + 1).trim()]);
  }
  const known = splits.find(([cardName]) => getIndex().skillCards[cardName]);
  const [cardName, customizationName] = known || splits[0] || [name, null];
  const { skillCardId, level, ambiguous } = resolveSkillCard(cardName);
  let customizationId = null;
  if (skillCardId != null && customizationName) {
    const matches = (
      SkillCards.getAtLevel(skillCardId, level) ?? {}
    ).availableCustomizations
      ?.map((id) => Customizations.getById(id))
      .filter((c11n) => c11n?.name == customizationName);
    if (matches.length == 1) customizationId = matches[0].id;
  }
  return {
    cardName,
    customizationName,
    skillCardId,
    level,
    customizationId,
    ambiguous,
  };
}

// Groups the rows by kind, most used first (ties keep the file's order).
// Each row keeps its name and count; a name that doesn't resolve to one
// entity keeps a null id and is shown as plain text.
export function resolveHifTop100(records, players) {
  const groups = Object.fromEntries(HIF_TOP100_KINDS.map((kind) => [kind, []]));
  for (const { kind, name, count, plan } of validateHifTop100Records(
    records,
    players,
  )) {
    let resolved;
    if (kind == "pItem") resolved = resolvePItem(name, plan);
    else if (kind == "memory") resolved = resolveSkillCard(name);
    else resolved = resolveCustomization(name);
    groups[kind].push({ name, count, plan, ...resolved });
  }
  for (const kind of HIF_TOP100_KINDS) {
    groups[kind].sort((a, b) => b.count - a.count);
  }
  return groups;
}
