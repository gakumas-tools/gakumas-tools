// The swaps the loadout explorer tries: one candidate skill card or P-item
// put into one slot of the loadout in the simulator. Only the rules the data
// states are enforced: a P-idol's own cards and items only for that idol,
// the plan's cards and items, a unique card once per deck. カスタム is not
// searched; a candidate card carries the カスタム the player gave it.

import { PItems, SkillCards } from "gakumas-data";
import { getBaseId, isUniqueCard } from "gakumas-engine";

// A slot is "c<group>.<index>" for a skill card, "i<index>" for a P-item.
const cardSlot = (group, index) => `c${group}.${index}`;
const itemSlot = (index) => `i${index}`;

function parseSlot(slot) {
  if (slot[0] == "i") return { kind: "item", index: +slot.slice(1) };
  const [group, index] = slot.slice(1).split(".").map(Number);
  return { kind: "card", group, index };
}

function slotsOf(loadout) {
  const cards = loadout.skillCardIdGroups.flatMap((ids, g) =>
    ids.map((id, i) => ({ slot: cardSlot(g, i), id })),
  );
  const items = loadout.pItemIds.map((id, i) => ({ slot: itemSlot(i), id }));
  return { cards, items };
}

// The P-idol and plan the loadout plays as, as the engine infers them.
export function loadoutIdentity(loadout) {
  const cards = loadout.skillCardIdGroups.flat().map(SkillCards.getById);
  const items = loadout.pItemIds.map(PItems.getById);
  const signature = [...cards, ...items].find((e) => e?.sourceType == "pIdol");
  const planned = [...cards, ...items].find((e) => e && e.plan != "free");
  return {
    pIdolId: signature?.pIdolId ?? null,
    plan: planned?.plan ?? null,
  };
}

// Locked by default: the P-idol's own cards and P-items.
export function defaultLocks(loadout) {
  const { cards, items } = slotsOf(loadout);
  const locked = [
    ...cards.filter(({ id }) => SkillCards.getById(id)?.sourceType == "pIdol"),
    ...items.filter(({ id }) => PItems.getById(id)?.sourceType == "pIdol"),
  ];
  return new Set(locked.map(({ slot }) => slot));
}

function fitsIdol(entity, { pIdolId, plan }) {
  if (!entity) return false;
  if (entity.pIdolId && entity.pIdolId != pIdolId) return false;
  return entity.plan == "free" || !plan || entity.plan == plan;
}

// Whether putting this candidate in this slot keeps the loadout legal.
export function isAllowed(loadout, slot, candidateId, identity) {
  const { kind } = parseSlot(slot);
  const { cards, items } = slotsOf(loadout);
  const others = (kind == "card" ? cards : items).filter((s) => s.slot != slot);
  if ((kind == "card" ? cards : items).find((s) => s.slot == slot)?.id == candidateId)
    return false;
  if (kind == "item") {
    const item = PItems.getById(candidateId);
    return fitsIdol(item, identity) && !others.some((s) => s.id == candidateId);
  }
  const card = SkillCards.getById(candidateId);
  if (!fitsIdol(card, identity)) return false;
  if (!isUniqueCard(card)) return true;
  const base = getBaseId(card);
  return !others.some(({ id }) => {
    const other = SkillCards.getById(id);
    return other && isUniqueCard(other) && getBaseId(other) == base;
  });
}

// The loadout with the move made. A move is { slot, id, customizations }.
export function applyMove(loadout, { slot, id, customizations }) {
  const { kind, group, index } = parseSlot(slot);
  if (kind == "item") {
    const pItemIds = [...loadout.pItemIds];
    pItemIds[index] = id;
    return { ...loadout, pItemIds };
  }
  const skillCardIdGroups = loadout.skillCardIdGroups.map((g) => [...g]);
  const customizationGroups = loadout.customizationGroups.map((g) => [...g]);
  skillCardIdGroups[group][index] = id;
  customizationGroups[group][index] = { ...(customizations || {}) };
  return { ...loadout, skillCardIdGroups, customizationGroups };
}

// Every legal single swap. candidates: { cards: [{ id, customizations }],
// pItemIds: [id] }. Empty slots take candidates too.
export function singleMoves(loadout, candidates, { locks } = {}) {
  const locked = locks || defaultLocks(loadout);
  const identity = loadoutIdentity(loadout);
  const { cards, items } = slotsOf(loadout);
  const moves = [];
  for (const { slot } of cards) {
    if (locked.has(slot)) continue;
    for (const c of candidates.cards || [])
      if (isAllowed(loadout, slot, c.id, identity))
        moves.push({ slot, id: c.id, customizations: c.customizations || {} });
  }
  for (const { slot } of items) {
    if (locked.has(slot)) continue;
    for (const id of candidates.pItemIds || [])
      if (isAllowed(loadout, slot, id, identity)) moves.push({ slot, id });
  }
  return moves;
}

// Greedy depth 2..depth: combinations of the best singles (rankedMoves, best
// first, the first `top` of them) on different slots that stay legal when
// made in turn. Each result is a list of moves.
export function combineMoves(loadout, rankedMoves, { depth = 2, top = 5 } = {}) {
  const best = rankedMoves.slice(0, top);
  const identity = loadoutIdentity(loadout);
  const out = [];
  const grow = (combo, current, from) => {
    if (combo.length >= 2) out.push(combo);
    if (combo.length == depth) return;
    for (let i = from; i < best.length; i++) {
      const move = best[i];
      if (combo.some((m) => m.slot == move.slot)) continue;
      if (!isAllowed(current, move.slot, move.id, identity)) continue;
      grow([...combo, move], applyMove(current, move), i + 1);
    }
  };
  grow([], loadout, 0);
  return out;
}

export function applyMoves(loadout, moves) {
  return moves.reduce(applyMove, loadout);
}

// A card's カスタム as a key: the levels it sets, in id order, zeros left out.
function customizationKey(customizations) {
  return Object.entries(customizations || {})
    .filter(([, level]) => level)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, level]) => `${id}x${level}`)
    .join(",");
}

// The candidates with more cards and P-items added: those that fit the
// loadout's P-idol and plan, each once, leaving out what is already a
// candidate or already in the loadout (a card with the same カスタム, a P-item).
function addCandidates(loadout, candidates, newCards, newPItemIds) {
  const identity = loadoutIdentity(loadout);
  const cards = [...(candidates.cards || [])];
  const pItemIds = [...(candidates.pItemIds || [])];
  const seen = new Set([
    ...cards.map((c) => `${c.id}:${customizationKey(c.customizations)}`),
    ...loadout.skillCardIdGroups.flatMap((ids, g) =>
      ids.map((id, i) => `${id}:${customizationKey(loadout.customizationGroups[g]?.[i])}`),
    ),
  ]);
  const items = new Set([...pItemIds, ...loadout.pItemIds]);
  for (const { id, customizations = {} } of newCards) {
    const key = `${id}:${customizationKey(customizations)}`;
    if (!id || seen.has(key) || !fitsIdol(SkillCards.getById(id), identity)) continue;
    seen.add(key);
    cards.push({ id, customizations: { ...customizations } });
  }
  for (const id of newPItemIds) {
    if (!id || items.has(id) || !fitsIdol(PItems.getById(id), identity)) continue;
    items.add(id);
    pItemIds.push(id);
  }
  return { cards, pItemIds };
}

// The candidates with the skill cards (each with its カスタム) and P-items of
// the player's saved memories added.
export function memoryCandidates(loadout, memories, candidates = {}) {
  const cards = memories.flatMap((memory) =>
    (memory.skillCardIds || []).map((id, i) => ({
      id,
      customizations: memory.customizations?.[i] || {},
    })),
  );
  const pItemIds = memories.flatMap((memory) => memory.pItemIds || []);
  return addCandidates(loadout, candidates, cards, pItemIds);
}

const PLAN_RARITIES = ["SSR", "SR"];

// The candidates with every SSR and SR skill card of the loadout's plan in
// its upgraded form, no カスタム, and every P-item of the plan that acts in an
// exam, added. P-idols' own cards and P-items are left out: only their idol
// holds them, and the loadout's own are in it. Produce P-items only in a
// produce exam (pickablePItem).
export function planCandidates(loadout, candidates = {}, { produceExam = false } = {}) {
  const cards = SkillCards.getAll()
    .filter(
      (card) =>
        PLAN_RARITIES.includes(card.rarity) &&
        card.upgraded &&
        card.type != "trouble" &&
        card.sourceType != "pIdol",
    )
    .map(({ id }) => ({ id }));
  const pItemIds = PItems.getAll()
    .filter(
      (item) =>
        item.mode == "stage" &&
        item.sourceType != "pIdol" &&
        (produceExam || item.sourceType != "produce"),
    )
    .map(({ id }) => id);
  return addCandidates(loadout, candidates, cards, pItemIds);
}

// メモリー合成: one card of the 合成先 (the loadout's card group `group`) is
// swapped for a 候補 from the material memory. The slots a compose can't
// touch: every other group's cards and every P-item, and the group's
// customized cards (a customized card can't be the one swapped).
export function composeFixedLocks(loadout, group) {
  const { cards, items } = slotsOf(loadout);
  const fixed = [
    ...cards.filter(({ slot }) => {
      const { group: g, index } = parseSlot(slot);
      return g != group || !!customizationKey(loadout.customizationGroups[g]?.[index]);
    }),
    ...items,
  ];
  return new Set(fixed.map(({ slot }) => slot));
}

// The locks a compose starts with: the fixed ones and the default ones.
export function composeLocks(loadout, group) {
  return new Set([...defaultLocks(loadout), ...composeFixedLocks(loadout, group)]);
}

// The 候補 of a compose: the candidate cards with no カスタム (a customized
// card in the material isn't a 候補), each once, and no P-items.
export function composeCandidates(candidates) {
  const seen = new Set();
  const cards = [];
  for (const { id } of candidates.cards || []) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    cards.push({ id, customizations: {} });
  }
  return { cards, pItemIds: [] };
}
