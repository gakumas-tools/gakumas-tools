import { Customizations, SkillCards } from "gakumas-data";
import { countCustomizations } from "gakumas-loadout";
import SAVED_COUNTS from "./customizationCounts.json";

function defined(object) {
  return Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== undefined),
  );
}

function customizedLines(card, c11n, attribute) {
  let lines = card[attribute] || [];
  for (const [id, level] of Object.entries(c11n)) {
    for (const patch of Customizations.getById(id)[attribute] || []) {
      if ((patch.level || 1) != level) continue;
      if (patch.op === "append") lines = lines.concat(patch.effect);
      if (patch.op === "patch") {
        lines = lines.map((line) =>
          line.anchor === patch.anchor
            ? { ...line, ...defined(patch.delta) }
            : line,
        );
      }
    }
  }
  return lines;
}

function growthOf(c11n) {
  const growth = {};
  for (const [id, level] of Object.entries(c11n)) {
    for (const patch of Customizations.getById(id).effects || []) {
      if ((patch.level || 1) != level) continue;
      // Patches that edit an existing effect (op:"patch", e.g. 107 on
      // 一番高い星+) carry a delta instead of an effect.
      if (patch.effect?.phase !== "prestage") continue;
      for (const { lhs, rhs } of patch.effect.actions) {
        const field = lhs.replace(/^g\./, "");
        growth[field] = (growth[field] || 0) + rhs.value;
      }
    }
  }
  return growth;
}

function leadingConstant(rhs) {
  if (rhs.type === "number") return rhs.value;
  if (rhs.type === "binary" && rhs.op === "+") return leadingConstant(rhs.left);
  return null;
}

// Each line's first constant gain: a line that gains twice (手書きのメッセージ
// gains 9 twice) shows one gain on its badge.
function constantGains(lines, field) {
  return lines
    .filter((line) => !line.phase && !line.conditions?.length)
    .map((line) =>
      (line.actions || [])
        .filter(
          (a) => a.type === "assignment" && a.lhs === field && a.op === "+=",
        )
        .map((a) => leadingConstant(a.rhs))
        .find((value) => value !== null),
    )
    .filter((value) => value !== undefined);
}

const ICONS = {
  goodConditionTurns: "goodCondition",
  goodConditionTurnsMultiplier: "goodCondition",
  setGoodConditionTurnsAdditionBuff: "goodCondition",
  perfectConditionTurns: "perfectCondition",
  concentration: "concentration",
  concentrationMultiplier: "concentration",
  setConcentrationBuff: "concentration",
  setConcentrationEffectBuff: "concentration",
  setConcentrationAdditionBuff: "concentration",
  goodImpressionTurns: "goodImpression",
  setGoodImpressionTurnsBuff: "goodImpression",
  setGoodImpressionTurnsAdditionBuff: "goodImpression",
  setGoodImpressionTurnsEffectBuff: "goodImpression",
  motivation: "motivation",
  motivationMultiplier: "motivation",
  setMotivationBuff: "motivation",
  setMotivationAdditionBuff: "motivation",
  fullPowerCharge: "fullPower",
  setFullPowerChargeBuff: "fullPower",
  setFullPowerEffectBuff: "fullPower",
  halfCostTurns: "halfCost",
  costReduction: "costReduction",
  cardUsesRemaining: "cardUses",
  drawCard: "draw",
  upgradeHand: "draw",
  holdSelected: "deck",
  holdSelectedUpto: "deck",
  holdThisCard: "deck",
  addCardToDeck: "deck",
  addCardToTopOfDeck: "deck",
  moveRandomToTopOfDeck: "deck",
  moveRandomToHand: "deck",
  nullifyDebuff: "nullifyDebuff",
  "setStance:strength": "strength",
  "setStance:preservation": "preservation",
};
const MAX_ICONS = 4;
// Cards whose drawCard shows no icon, though other cards' drawCard(n) does
// (アイドル宣言, 完全無欠, フルスロットル). Checked on the gk-img art and on
// contest screens: 仕切り直し and 全身全霊 show three icons, ending in +1.
const NO_DRAW_ICON = new Set([160, 161, 438, 439]);
const SILENT = new Set(["genki", "limit", "ttl", "delay"]);
// Setting these multipliers for the card's own score shows the scaling icon;
// goodConditionTurnsMultiplier shows none.
const SCALING_MULTIPLIERS = new Set([
  "concentrationMultiplier",
  "motivationMultiplier",
]);

// A gain on a line with its own conditions can't be shown as a badge, so it
// shows an icon instead: scaling for score, genki for genki.
function actionIcon(action, conditional) {
  if (action.type === "assignment") {
    if (action.lhs === "genki" && action.op === "+=" && conditional) {
      return "genki";
    }
    if (action.lhs === "score") {
      return conditional || leadingConstant(action.rhs) === null
        ? "scaling"
        : null;
    }
    if (action.op === "=" && SCALING_MULTIPLIERS.has(action.lhs)) {
      return "scaling";
    }
    if (SILENT.has(action.lhs) || action.op === "=") return null;
    return ICONS[action.lhs] || `other:${action.lhs}`;
  }
  const name =
    action.name === "setStance"
      ? `setStance:${(action.args[0]?.name ?? action.args[0]?.value ?? "").replace(/\d/g, "")}`
      : action.name;
  return ICONS[name] || `other:${name}`;
}

// A line shows each icon once, however many of its actions give it.
function lineIcons(line) {
  if (line.phase === "turn") return ["delayed"];
  if (line.phase) return ["lasting"];
  if (line.targets?.length) return ["growth"];
  const conditional = !!line.conditions?.length;
  return [
    ...new Set([
      ...(line.actions || []).map((a) => actionIcon(a, conditional)),
      ...(line.effects || []).flatMap(lineIcons),
    ]),
  ].filter(Boolean);
}

function growsCards(line) {
  return !!line.targets?.length || (line.effects || []).some(growsCards);
}

function effectIcon(line) {
  return growsCards(line) ? "growth" : "lasting";
}

function costValue(card, growth) {
  const action = (card.cost || [])
    .flatMap((line) => line.actions || [])
    .find((a) => a.op === "-=" && a.rhs.type === "number");
  if (!action) return 0;
  const reduction =
    action.lhs === "cost" ? growth.cost || 0 : growth.typedCost || 0;
  return Math.max(0, action.rhs.value - reduction);
}

export function predictBadges(cardId, c11n = {}) {
  const card = SkillCards.getById(cardId);
  const actions = customizedLines(card, c11n, "actions");
  const growth = growthOf(c11n);
  const score = constantGains(actions, "score");
  const genki = constantGains(actions, "genki");
  return {
    dot: countCustomizations(c11n),
    score: score.length ? score[0] + (growth.score || 0) : null,
    genki: genki.length
      ? genki.reduce((sum, gain) => sum + gain + (growth.genki || 0), 0)
      : null,
    cost: costValue(card, growth),
    icon:
      [...actions.flatMap(lineIcons), ...(card.effects || []).map(effectIcon)]
        .filter((icon) => icon !== "draw" || !NO_DRAW_ICON.has(card.id))
        .slice(0, MAX_ICONS)
        .at(-1) ?? null,
  };
}

function* combinations(options, total) {
  if (!options.length) {
    if (total === 0) yield {};
    return;
  }
  const [{ id, max }, ...rest] = options;
  for (let level = Math.min(max, total); level >= 0; level--) {
    for (const combo of combinations(rest, total - level)) {
      yield level ? { [id]: level, ...combo } : combo;
    }
  }
}

const RELAXATIONS = [
  [],
  ["score"],
  ["score", "cost"],
  ["score", "cost", "genki"],
];

function fits(cardId, c11n, badges, ignored) {
  const predicted = predictBadges(cardId, c11n);
  return ["score", "genki", "cost"].every(
    (badge) =>
      ignored.includes(badge) ||
      badges[badge] === undefined ||
      predicted[badge] === badges[badge],
  );
}

function iconMismatch(type, shown) {
  if (shown === null) return type === null ? 0 : 1;
  return type === null ? 1 : (shown[type] ?? 1);
}

function closestIcons(cardId, candidates, shown) {
  if (shown === undefined) return candidates;
  const mismatch = candidates.map((c11n) =>
    iconMismatch(predictBadges(cardId, c11n).icon, shown),
  );
  const best = Math.min(...mismatch);
  return candidates.filter((_, i) => mismatch[i] === best);
}

// A combination as saved loadouts count it: "36x156x1" is {36: 1, 56: 1}.
export function customizationKey(c11n) {
  return Object.entries(c11n)
    .filter(([, level]) => level > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, level]) => `${id}x${level}`)
    .join("");
}

// Look-alikes the screen can't tell apart load in the order players save
// them most (customizationCounts.json, from saved loadouts and memories). This
// only chooses between combinations that match what was read.
function bySaves(cardId, candidates) {
  const counts = SAVED_COUNTS[cardId];
  if (!counts || candidates.length < 2) return candidates;
  const saves = (c11n) => counts[customizationKey(c11n)] || 0;
  return [...candidates].sort((a, b) => saves(b) - saves(a));
}

export function customizationCandidates(cardId, badges) {
  const card = SkillCards.getById(cardId);
  if (!card || !badges || badges.dot === 0) return [{}];
  const options = (card.availableCustomizations || [])
    .map(Customizations.getById)
    .filter(Boolean);
  const maxDot = options.reduce((sum, { max }) => sum + max, 0);
  const dots =
    badges.dot === undefined
      ? Array.from({ length: maxDot }, (_, i) => i + 1)
      : [badges.dot];
  const all = dots.flatMap((dot) => [...combinations(options, dot)]);
  for (const ignored of RELAXATIONS) {
    const matching = all.filter((c11n) => fits(cardId, c11n, badges, ignored));
    if (!matching.length) continue;
    return bySaves(cardId, closestIcons(cardId, matching, badges.icon));
  }
  return [{}];
}

export function inferCustomizations(cardId, badges) {
  return customizationCandidates(cardId, badges)[0];
}
