// 応援 in a produce exam: gifts at the start of a turn. The turn bar shows
// each one with its amount before the exam starts, and they change between
// runs, so the player enters the ones their exam shows. Only the kinds the
// game has shown are here:
//   genki           元気+{amount}
//   stamina         体力+{amount}
//   halfCost        消費体力減少 {amount}
//   scoreBuff       スコア上昇量増加 {amount}% {turns}ターン
//   goodImpression  好印象が{min}以上の場合 好印象+{amount}
//   score           スコア+{amount}
//   fullPower       全力値+{amount}
//   goodCondition   好調{amount}ターン
//   perfectCondition 絶好調{amount}ターン
//   concentration   集中+{amount}
//   motivation      やる気+{amount}
// Any kind but goodImpression may also carry a condition the game writes in
// front of it (cond.on):
//   preservationTimes   温存になった回数が{min}回以上の場合
//   strengthTimes       強気になった回数が{min}回以上の場合
//   strength            強気の場合
//   fullPowerTimes      全力になった回数が{min}回以上の場合
//   goodCondition       好調状態の場合
//   goodConditionTurns  好調が{min}ターン以上の場合
//   concentration       集中が{min}以上の場合
//   genki               元気が{min}以上の場合
// A cheer is { turn, kind, amount, turns?, min?, cond? }, turn 1-based.

const ADD_TARGETS = {
  genki: "genki",
  stamina: "stamina",
  halfCost: "halfCostTurns",
  goodImpression: "goodImpressionTurns",
  score: "score",
  fullPower: "fullPowerCharge",
  goodCondition: "goodConditionTurns",
  perfectCondition: "perfectConditionTurns",
  concentration: "concentration",
  motivation: "motivation",
};

export const CHEER_KINDS = [
  "genki",
  "stamina",
  "halfCost",
  "scoreBuff",
  "goodImpression",
  "score",
  "fullPower",
  "goodCondition",
  "perfectCondition",
  "concentration",
  "motivation",
];

export const CHEER_CONDITIONS = [
  "preservationTimes",
  "strengthTimes",
  "strength",
  "fullPowerTimes",
  "goodCondition",
  "goodConditionTurns",
  "concentration",
  "genki",
];

// Conditions with a number: the identifier they compare (identifier >= min).
const COUNTED = {
  preservationTimes: "preservationTimes",
  strengthTimes: "strengthTimes",
  fullPowerTimes: "fullPowerTimes",
  goodConditionTurns: "goodConditionTurns",
  concentration: "concentration",
  genki: "genki",
};

// Conditions without one: the condition they are.
const FLAGS = {
  strength: { type: "identifier", name: "isStrength" },
  // 好調状態の場合: any 好調 left.
  goodCondition: {
    type: "comparison",
    op: ">=",
    left: { type: "identifier", name: "goodConditionTurns" },
    right: { type: "number", value: 1 },
  },
};

// Whether a condition takes a number ({min}).
export function cheerCondHasMin(on) {
  return !!COUNTED[on];
}

const CODES = {
  genki: "g",
  stamina: "t",
  halfCost: "h",
  scoreBuff: "s",
  goodImpression: "i",
  score: "r",
  fullPower: "f",
  goodCondition: "c",
  perfectCondition: "e",
  concentration: "n",
  motivation: "m",
};

const COND_CODES = {
  preservationTimes: "p",
  strengthTimes: "q",
  strength: "k",
  fullPowerTimes: "u",
  goodCondition: "o",
  goodConditionTurns: "d",
  concentration: "z",
  genki: "y",
};

const num = (value) => ({ type: "number", value });
const compare = (name, op, value) => ({
  type: "comparison",
  op,
  left: { type: "identifier", name },
  right: num(value),
});

const isCount = (value, min) => Number.isInteger(value) && value >= min;

export function isValidCheer(cheer, turnCount) {
  if (!cheer || !CHEER_KINDS.includes(cheer.kind)) return false;
  if (!isCount(cheer.turn, 1) || cheer.turn > turnCount) return false;
  if (!isCount(cheer.amount, 1)) return false;
  if (cheer.kind == "scoreBuff" && !isCount(cheer.turns, 1)) return false;
  if (cheer.kind == "goodImpression" && !isCount(cheer.min, 0)) return false;
  return cheer.cond == null || isValidCond(cheer.cond, cheer.kind);
}

function isValidCond(cond, kind) {
  if (kind == "goodImpression") return false;
  if (!CHEER_CONDITIONS.includes(cond.on)) return false;
  if (COUNTED[cond.on]) return isCount(cond.min, 1);
  return cond.min == null;
}

// The stage effect a cheer is: at the start of its turn, once.
export function cheerEffect(cheer) {
  const conditions = [compare("turnsElapsed", "==", cheer.turn - 1)];
  if (cheer.kind == "goodImpression") {
    conditions.push(compare("goodImpressionTurns", ">=", cheer.min));
  } else if (cheer.cond) {
    conditions.push(
      COUNTED[cheer.cond.on]
        ? compare(COUNTED[cheer.cond.on], ">=", cheer.cond.min)
        : structuredClone(FLAGS[cheer.cond.on]),
    );
  }
  const action =
    cheer.kind == "scoreBuff"
      ? {
          type: "call",
          name: "setScoreBuff",
          target: null,
          args: [num(cheer.amount / 100), num(cheer.turns)],
        }
      : {
          type: "assignment",
          lhs: ADD_TARGETS[cheer.kind],
          op: "+=",
          rhs: num(cheer.amount),
        };
  return { phase: "startOfTurn", conditions, actions: [action], limit: 1 };
}

function numberOf(node) {
  return node?.type == "number" ? node.value : null;
}

function turnsElapsedOf(condition) {
  return condition?.type == "comparison" &&
    condition.op == "==" &&
    condition.left?.name == "turnsElapsed"
    ? numberOf(condition.right)
    : null;
}

// The cheer a stage effect is, or null when it isn't one.
export function effectCheer(effect) {
  if (effect?.phase != "startOfTurn" || effect.limit != 1) return null;
  if (effect.actions?.length != 1) return null;
  const [first, second, ...rest] = effect.conditions || [];
  const elapsed = turnsElapsedOf(first);
  if (elapsed == null || rest.length) return null;
  const turn = elapsed + 1;
  const [action] = effect.actions;
  let cheer = null;
  if (action.type == "call" && action.name == "setScoreBuff") {
    const [buff, turns] = (action.args || []).map(numberOf);
    if (buff == null || turns == null) return null;
    cheer = {
      turn,
      kind: "scoreBuff",
      amount: Math.round(buff * 100),
      turns,
    };
  } else if (action.type == "assignment" && action.op == "+=") {
    const kind = CHEER_KINDS.find((k) => ADD_TARGETS[k] == action.lhs);
    const amount = numberOf(action.rhs);
    if (!kind || amount == null) return null;
    cheer = { turn, kind, amount };
  }
  if (!cheer) return null;
  if (cheer.kind == "goodImpression") {
    if (
      second?.type != "comparison" ||
      second.op != ">=" ||
      second.left?.name != "goodImpressionTurns"
    ) {
      return null;
    }
    cheer.min = numberOf(second.right);
    if (cheer.min == null) return null;
  } else if (second) {
    cheer.cond = condOf(second);
    if (!cheer.cond) return null;
  }
  return cheer;
}

function condOf(condition) {
  if (condition?.type == "identifier" && condition.name == "isStrength") {
    return { on: "strength" };
  }
  if (condition?.type != "comparison" || condition.op != ">=") return null;
  const min = numberOf(condition.right);
  if (condition.left?.name == "goodConditionTurns" && min == 1) {
    return { on: "goodCondition" };
  }
  const on = CHEER_CONDITIONS.find(
    (c) => COUNTED[c] && COUNTED[c] == condition.left?.name,
  );
  return on && min != null && min >= 1 ? { on, min } : null;
}

// The cheers a list of stage effects is, or null when one isn't a cheer.
export function effectsCheers(effects) {
  const cheers = (effects || []).map(effectCheer);
  return cheers.every(Boolean) ? cheers : null;
}

export function sortCheers(cheers) {
  return [...cheers].sort(
    (a, b) =>
      a.turn - b.turn || CHEER_KINDS.indexOf(a.kind) - CHEER_KINDS.indexOf(b.kind),
  );
}

// In the URL: "cheers=2h3-4s50x3-5i8x3" (turn, kind code, amount, then the
// turns of a scoreBuff or the min of a goodImpression, then a condition:
// p{min} 温存になった回数, q{min} 強気になった回数, k 強気の場合,
// u{min} 全力になった回数, o 好調状態の場合, d{min} 好調のターン,
// z{min} 集中, y{min} 元気, as in "5g14q2-6r15k"). Kinds past score:
// f 全力値, c 好調, e 絶好調, n 集中, m やる気. "0" is no cheers.
export function serializeCheers(cheers) {
  if (!cheers.length) return "0";
  return cheers
    .map((cheer) => {
      const extra =
        cheer.kind == "scoreBuff"
          ? `x${cheer.turns}`
          : cheer.kind == "goodImpression"
            ? `x${cheer.min}`
            : "";
      const cond = cheer.cond
        ? `${COND_CODES[cheer.cond.on]}${cheer.cond.min ?? ""}`
        : "";
      return `${cheer.turn}${CODES[cheer.kind]}${cheer.amount}${extra}${cond}`;
    })
    .join("-");
}

export function deserializeCheers(value, turnCount) {
  if (value == null || value === "") return null;
  if (value == "0") return [];
  const cheers = value.split("-").map((part) => {
    const match = part.match(/^(\d+)([a-z])(\d+)(?:x(\d+))?(?:([pqkuodzy])(\d+)?)?$/);
    if (!match) return null;
    const kind = CHEER_KINDS.find((k) => CODES[k] == match[2]);
    const cheer = {
      turn: parseInt(match[1], 10),
      kind,
      amount: parseInt(match[3], 10),
    };
    const extra = match[4] == null ? null : parseInt(match[4], 10);
    if (kind == "scoreBuff") cheer.turns = extra;
    else if (kind == "goodImpression") cheer.min = extra;
    else if (extra != null) return null;
    if (match[5]) {
      cheer.cond = {
        on: CHEER_CONDITIONS.find((c) => COND_CODES[c] == match[5]),
      };
      if (match[6] != null) cheer.cond.min = parseInt(match[6], 10);
    }
    return isValidCheer(cheer, turnCount) ? cheer : null;
  });
  return cheers.every(Boolean) ? cheers : null;
}
