import { PIdols, PItems, SkillCards } from "gakumas-data";
import { GRAPHED_FIELDS, S } from "gakumas-engine";
import { MIN_BUCKET_SIZE } from "@/simulator/constants";

export function bucketScores(scores) {
  let data = {};

  const maxScore = Math.max(...scores);
  const minScore = Math.min(...scores);
  const bucketSize =
    MIN_BUCKET_SIZE *
    Math.max(Math.floor((maxScore - minScore) / MIN_BUCKET_SIZE / 100), 1);

  for (let score of scores) {
    const bucket = Math.floor(score / bucketSize);
    data[bucket] = (data[bucket] || 0) + 1;
  }

  const keys = Object.keys(data);
  const minKey = Math.min(...keys);
  const maxKey = Math.max(...keys);
  // Pad an empty bucket on each side, but none below 0: scores aren't
  // negative, and a "-1" key would be listed after every positive one.
  for (let i = Math.max(minKey - 1, 0); i <= maxKey + 1; i++) {
    if (!data[i]) data[i] = 0;
  }

  return {
    bucketedScores: data,
    bucketSize,
  };
}

export function getMedianScore(scores) {
  const sorted = [...scores].sort((a, b) => b - a);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : Math.floor((sorted[mid - 1] + sorted[mid]) / 2);
}

export function formatRun(run) {
  return {
    score: run.score,
    logs: [].concat(...run.logs),
  };
}

export function addScoreByType(dst, src, multiplier = 1) {
  dst.vocal += src.vocal * multiplier;
  dst.dance += src.dance * multiplier;
  dst.visual += src.visual * multiplier;
}

export function mergeResults(results) {
  let scores = [];
  for (let result of results) {
    scores = scores.concat(result.scores);
  }
  const averageScore = Math.round(
    scores.reduce((acc, cur) => acc + cur, 0) / scores.length
  );

  let minRun, averageRun, maxRun;
  for (let result of results) {
    if (!minRun || result.minRun.score < minRun.score) {
      minRun = result.minRun;
    }
    if (!maxRun || result.maxRun.score > maxRun.score) {
      maxRun = result.maxRun;
    }
    if (
      !averageRun ||
      Math.abs(result.averageRun.score - averageScore) <
        Math.abs(averageRun.score - averageScore)
    ) {
      averageRun = result.averageRun;
    }
  }

  const { graphData, graphRunCounts } = mergeGraphDatas(
    results.map((result) => result.graphData),
    results.map((result) => result.graphRunCounts)
  );

  // Merge cardUsage across workers: element-wise per turn, key-wise per card.
  const cardUsage = { numRuns: 0, turns: [] };
  for (let result of results) {
    if (result.cardUsage) mergeCardUsage(cardUsage, result.cardUsage);
  }

  // Merge scoreStats across workers.
  const scoreStats = { numRuns: 0, turns: [] };
  for (let result of results) {
    const s = result.scoreStats;
    if (!s) continue;
    scoreStats.numRuns += s.numRuns || 0;
    for (let t = 0; t < s.turns.length; t++) {
      const from = s.turns[t];
      if (!from) continue;
      if (!scoreStats.turns[t]) {
        scoreStats.turns[t] = {
          turnTypeCounts: { vocal: 0, dance: 0, visual: 0 },
          totalScore: 0,
          totalScoreByType: { vocal: 0, dance: 0, visual: 0 },
          byEntity: {},
        };
      }
      const into = scoreStats.turns[t];
      into.turnTypeCounts.vocal += from.turnTypeCounts.vocal;
      into.turnTypeCounts.dance += from.turnTypeCounts.dance;
      into.turnTypeCounts.visual += from.turnTypeCounts.visual;
      into.totalScore += from.totalScore;
      into.totalScoreByType.vocal += from.totalScoreByType.vocal;
      into.totalScoreByType.dance += from.totalScoreByType.dance;
      into.totalScoreByType.visual += from.totalScoreByType.visual;
      for (const key in from.byEntity) {
        const src = from.byEntity[key];
        if (!into.byEntity[key]) {
          into.byEntity[key] = {
            ...src,
            scoreByType: { ...src.scoreByType },
          };
        } else {
          into.byEntity[key].uses =
            (into.byEntity[key].uses || 0) + (src.uses || 0);
          into.byEntity[key].score += src.score;
          addScoreByType(into.byEntity[key].scoreByType, src.scoreByType);
        }
      }
    }
  }

  return {
    graphData,
    graphRunCounts,
    minRun,
    averageRun,
    maxRun,
    averageScore,
    scores,
    cardUsage,
    scoreStats,
  };
}

// A skill card's identity in the stats: its id, and "++" for a ++ card (the
// id of its + card at level 2), so a ++ card keeps a row of its own.
export function cardStatId(id, level) {
  return level == 2 ? `${id}++` : `${id}`;
}

const plainCardKeys = new Map();
const customizedCardKeys = new WeakMap();

// Same string as JSON.stringify({ id, c: c || null }) ({ id, level: 2, c }
// for a ++ card), memoized per card.
function cardUsageKey(id, c, level) {
  let keys = plainCardKeys;
  if (c) {
    keys = customizedCardKeys.get(c);
    if (!keys) {
      keys = new Map();
      customizedCardKeys.set(c, keys);
    }
  }
  const statId = cardStatId(id, level);
  let key = keys.get(statId);
  if (key === undefined) {
    key = JSON.stringify(
      level == 2 ? { id, level: 2, c: c || null } : { id, c: c || null },
    );
    keys.set(statId, key);
  }
  return key;
}

/**
 * Walk a single run's flat log stream and accumulate per-turn
 * {id, c, use, draw} counts into `cardUsage.turns`. Also ticks
 * `cardUsage.numRuns`.
 *
 * Shape: cardUsage.turns[turnIndex] is an object keyed by stringified
 * `{id, c}`; values are `{ id, c, use, draw }`. A synthetic `{id: 0}` row
 * counts skipped turns (selectedIndex === null).
 *
 * Given the run's final `score`, it also counts, per card, the runs that
 * used it and the sum of those runs' scores: on each turn's row (`runs`,
 * `runScore`: runs that used it that turn) and in `cardUsage.byRun` (runs
 * that used it on any turn), with every run's score in
 * `cardUsage.totalScore`. So a card's mean score when used can be set
 * against the runs without it.
 */
export function accumulateCardUsage(logs, cardUsage, score) {
  cardUsage.numRuns = (cardUsage.numRuns || 0) + 1;
  if (!cardUsage.turns) cardUsage.turns = [];

  let turnIndex = -1;
  let drawCountThisTurn = null;
  // Keys used on each turn of this run, by turn index.
  const usedByTurn = [];

  for (const log of logs) {
    if (log.logType === "startTurn") {
      turnIndex++;
      if (!cardUsage.turns[turnIndex]) cardUsage.turns[turnIndex] = {};
      drawCountThisTurn = new Map();
      continue;
    }
    if (log.logType !== "hand") continue;
    if (turnIndex < 0 || !drawCountThisTurn) continue;

    const turnData = cardUsage.turns[turnIndex];
    const { handCards, selectedIndex } = log.data;

    // Count occurrences of each (id, c) in the current hand. If this hand
    // shows more copies of a key than any prior hand this turn, the extras
    // are fresh draws. This way, a deck with two copies of the same card
    // counts both as drawn — but a moveToHand re-presenting the same card
    // doesn't double-count.
    const handCounts = new Map();
    for (let i = 0; i < handCards.length; i++) {
      const { id, c, level } = handCards[i];
      const key = cardUsageKey(id, c, level);
      handCounts.set(key, (handCounts.get(key) || 0) + 1);
    }
    for (const [key, count] of handCounts) {
      const prev = drawCountThisTurn.get(key) || 0;
      if (count > prev) {
        const sample = handCards.find(
          (h) => cardUsageKey(h.id, h.c, h.level) === key,
        );
        if (!turnData[key]) {
          turnData[key] = {
            id: sample.id,
            c: sample.c || null,
            use: 0,
            draw: count,
          };
          if (sample.level == 2) turnData[key].level = 2;
        } else {
          turnData[key].draw += count - prev;
        }
        drawCountThisTurn.set(key, count);
      }
    }

    if (selectedIndex != null && handCards[selectedIndex]) {
      const { id, c, level } = handCards[selectedIndex];
      const key = cardUsageKey(id, c, level);
      if (!turnData[key]) {
        turnData[key] = { id, c: c || null, use: 0, draw: 0 };
        if (level == 2) turnData[key].level = 2;
      }
      turnData[key].use++;
      (usedByTurn[turnIndex] ??= new Set()).add(key);
      // The played copy has left the hand, so a copy drawn later this turn
      // counts as a new draw.
      drawCountThisTurn.set(
        key,
        Math.max(0, (drawCountThisTurn.get(key) || 0) - 1),
      );
    }

    if (selectedIndex == null) {
      const key = "SKIP";
      if (!turnData[key]) {
        turnData[key] = { id: 0, c: null, use: 1, draw: 0 };
      } else {
        turnData[key].use++;
      }
    }
  }

  if (typeof score !== "number") return;
  cardUsage.totalScore = (cardUsage.totalScore || 0) + score;
  if (!cardUsage.byRun) cardUsage.byRun = {};
  const usedInRun = new Set();
  usedByTurn.forEach((keys, t) => {
    if (!keys) return;
    for (const key of keys) {
      const row = cardUsage.turns[t][key];
      row.runs = (row.runs || 0) + 1;
      row.runScore = (row.runScore || 0) + score;
      usedInRun.add(key);
    }
  });
  for (const key of usedInRun) {
    if (!cardUsage.byRun[key]) {
      const { id, c, level } = JSON.parse(key);
      cardUsage.byRun[key] = { id, c: c || null, runs: 0, runScore: 0 };
      if (level == 2) cardUsage.byRun[key].level = 2;
    }
    cardUsage.byRun[key].runs++;
    cardUsage.byRun[key].runScore += score;
  }
}

/** Adds one worker's cardUsage (turns, byRun, totalScore) into `into`. */
export function mergeCardUsage(into, from) {
  into.numRuns = (into.numRuns || 0) + (from.numRuns || 0);
  if (!into.turns) into.turns = [];
  const turns = from.turns || [];
  for (let t = 0; t < turns.length; t++) {
    if (!into.turns[t]) into.turns[t] = {};
    const to = into.turns[t];
    const rows = turns[t] || {};
    for (const key in rows) {
      if (!to[key]) {
        to[key] = { ...rows[key] };
        continue;
      }
      to[key].use += rows[key].use;
      to[key].draw += rows[key].draw;
      if (rows[key].runs) {
        to[key].runs = (to[key].runs || 0) + rows[key].runs;
        to[key].runScore = (to[key].runScore || 0) + rows[key].runScore;
      }
    }
  }
  if (typeof from.totalScore === "number") {
    into.totalScore = (into.totalScore || 0) + from.totalScore;
  }
  for (const key in from.byRun || {}) {
    if (!into.byRun) into.byRun = {};
    const r = from.byRun[key];
    if (!into.byRun[key]) into.byRun[key] = { ...r };
    else {
      into.byRun[key].runs += r.runs;
      into.byRun[key].runScore += r.runScore;
    }
  }
  return into;
}

/**
 * Walk a single run's log stream and accumulate per-turn score attribution
 * into `scoreStats.turns`. Ticks `scoreStats.numRuns`.
 *
 * Attribution: entityStart/entityEnd logs bracket an entity's window. We
 * maintain a stack; each score `diff` log is credited only to the INNERMOST
 * entity on the stack. A few normalizations reshape the raw stack into the
 * attribution the UI wants:
 *
 *   - `skillCardEffect` (delayed effects registered by a card, e.g. "next
 *     turn do X") folds into the card that registered it — they share the
 *     skill-card id, so a card still "owns" the score it set up.
 *   - `stage` is transparent: its score bubbles up to the enclosing entity
 *     so a card that triggered a stage effect gets credit. When a stage
 *     effect fires with no parent (turn-boundary phases), its score is
 *     dropped from byEntity (it still contributes to the turn total).
 *   - `pItem` tracks a `uses` count in addition to score. Only "primary"
 *     activations (effects registered at init, flagged by the engine via
 *     source.primary) count toward uses — delayed/registered sub-effects
 *     contribute their score to the same p-item but don't tick the
 *     counter. Within primary activations we also require at least one
 *     observable log; if the only action was `effectCounter += N` (no log
 *     emitted), the activation is still skipped so counter-bookkeeping
 *     p-items don't inflate usage stats.
 *
 * scoreByType buckets each credit by the turn-type rolled that run, so the
 * UI can show "this card produced X on dance turns."
 */
export function accumulateScoreStats(logs, scoreStats) {
  scoreStats.numRuns = (scoreStats.numRuns || 0) + 1;
  if (!scoreStats.turns) scoreStats.turns = [];

  let turnIndex = -1;
  let turnType = null;
  const groupStack = [];

  for (const log of logs) {
    if (log.logType === "startTurn") {
      turnIndex++;
      turnType = log.data.type;
      const turn = ensureScoreTurn(scoreStats.turns, turnIndex);
      turn.turnTypeCounts[turnType] = (turn.turnTypeCounts[turnType] || 0) + 1;
      continue;
    }

    if (log.logType === "entityStart") {
      groupStack.push({
        entity: log.data,
        ownScore: 0,
        hasActivity: false,
        startTurn: turnIndex,
        startTurnType: turnType,
      });
      continue;
    }

    if (log.logType === "entityEnd") {
      const group = groupStack.pop();
      if (!group) continue;

      // Bubble activity to the parent so ancestors reflect any work done
      // in descendant frames — required for a primary p-item whose work
      // happens inside a nested stage/sub-effect frame.
      const parent = groupStack.length
        ? groupStack[groupStack.length - 1]
        : null;
      if (parent && group.hasActivity) parent.hasActivity = true;

      const entityType = group.entity.type;

      // Stage: transparent. Hand ownScore to the parent; never create a
      // stage row in byEntity. A stage effect fired outside any entity
      // (turn-boundary) just vanishes from byEntity.
      if (entityType === "stage") {
        if (parent) parent.ownScore += group.ownScore;
        continue;
      }

      if (group.startTurn < 0) continue;

      // Fold skillCardEffect → skillCard so a card's delayed effects
      // aggregate under the card.
      const keyType =
        entityType === "skillCardEffect" ? "skillCard" : entityType;

      // A primary p-item activation with any observable work counts as a
      // fresh "use." Derived (runtime-registered) p-item effects still
      // contribute their score to the same row but do not tick the
      // counter.
      const countsAsUse =
        keyType === "pItem" && !!group.entity.primary && group.hasActivity;

      // Record a row if there's either score to attribute or a new
      // activation to count.
      const shouldRecord = countsAsUse || group.ownScore !== 0;
      if (!shouldRecord) continue;

      const turn = ensureScoreTurn(scoreStats.turns, group.startTurn);
      const { id, level } = group.entity;
      const key = `${keyType}:${keyType == "skillCard" ? cardStatId(id, level) : id}`;
      if (!turn.byEntity[key]) {
        turn.byEntity[key] = {
          type: keyType,
          id,
          uses: 0,
          score: 0,
          scoreByType: { vocal: 0, dance: 0, visual: 0 },
        };
        if (keyType == "skillCard" && level == 2) turn.byEntity[key].level = 2;
      }
      if (countsAsUse) {
        turn.byEntity[key].uses += 1;
      }
      turn.byEntity[key].score += group.ownScore;
      if (group.startTurnType) {
        turn.byEntity[key].scoreByType[group.startTurnType] += group.ownScore;
      }
      continue;
    }

    // Any non-frame log marks the innermost frame as "active"; activity
    // bubbles to ancestors on each entityEnd. Critical for p-items: a
    // counter-only effect emits no log, so its frame ends with
    // hasActivity=false and the activation is skipped.
    if (groupStack.length) {
      groupStack[groupStack.length - 1].hasActivity = true;
    }

    if (log.logType === "diff" && log.data.field === S.score) {
      const delta = parseFloat(log.data.next) - parseFloat(log.data.prev);
      if (groupStack.length) {
        // Innermost only — ancestors aren't credited for a child's delta.
        groupStack[groupStack.length - 1].ownScore += delta;
      }
      if (turnIndex >= 0) {
        const turn = scoreStats.turns[turnIndex];
        turn.totalScore += delta;
        if (turnType) turn.totalScoreByType[turnType] += delta;
      }
    }
  }
}

function ensureScoreTurn(turns, i) {
  if (!turns[i]) {
    turns[i] = {
      turnTypeCounts: { vocal: 0, dance: 0, visual: 0 },
      totalScore: 0,
      totalScoreByType: { vocal: 0, dance: 0, visual: 0 },
      byEntity: {},
    };
  }
  return turns[i];
}

export function createGraphAverage() {
  const sums = GRAPHED_FIELDS.reduce((acc, cur) => {
    acc[cur] = [];
    return acc;
  }, {});
  const graphRunCounts = [];

  function add(graphData, runCounts) {
    const length = graphData[GRAPHED_FIELDS[0]].length;
    for (let i = 0; i < length; i++) {
      const count = runCounts ? runCounts[i] : 1;
      graphRunCounts[i] = (graphRunCounts[i] || 0) + count;
      for (let field of GRAPHED_FIELDS) {
        sums[field][i] = (sums[field][i] || 0) + graphData[field][i] * count;
      }
    }
  }

  function result() {
    const graphData = {};
    for (let field of GRAPHED_FIELDS) {
      graphData[field] = sums[field].map((sum, i) => sum / graphRunCounts[i]);
    }
    return { graphData, graphRunCounts: [...graphRunCounts] };
  }

  return { add, result };
}

export function mergeGraphDatas(graphDatas, runCounts) {
  const average = createGraphAverage();
  graphDatas.forEach((graphData, g) => average.add(graphData, runCounts?.[g]));
  return average.result();
}

export function getIndications(config, loadout) {
  const pIdolId = config.idol.pIdolId;
  const idolId = config.idol.idolId;
  const plan =
    config.stage.plan != "free" ? config.stage.plan : config.idol.plan;
  const dupeIndices = config.idol.dupeIndices;

  let pItemIndications = [];
  for (let id of loadout.pItemIds) {
    const pItem = PItems.getById(id);

    if (!pItem) {
      pItemIndications.push(null);
      continue;
    }

    let indications = {};

    // Plan mismatch
    if (plan && pItem.plan != "free" && pItem.plan != plan) {
      indications.planMismatch = true;
    }

    // P-idol mismatch
    if (pIdolId && pItem.sourceType == "pIdol" && pItem.pIdolId != pIdolId) {
      indications.pIdolMismatch = true;
    }
    pItemIndications.push(indications);
  }

  let skillCardIndicationGroups = [];
  let curIndex = 0;
  for (let i = 0; i < loadout.skillCardIdGroups.length; i++) {
    let skillCardIndications = [];
    for (let id of loadout.skillCardIdGroups[i]) {
      const skillCard = SkillCards.getById(id);

      if (!skillCard) {
        skillCardIndications.push(null);
        curIndex++;
        continue;
      }

      let indications = {};

      // Plan mismatch
      if (plan && skillCard.plan != "free" && skillCard.plan != plan) {
        indications.planMismatch = true;
      }

      // Idol mismatch
      if (
        idolId &&
        skillCard.sourceType == "pIdol" &&
        PIdols.getById(skillCard.pIdolId).idolId != idolId
      ) {
        indications.idolMismatch = true;
      }

      // Duplicate
      if (dupeIndices.includes(curIndex)) {
        indications.duplicate = true;
      }

      skillCardIndications.push(indications);
      curIndex++;
    }
    skillCardIndicationGroups.push(skillCardIndications);
  }

  return {
    pItemIndications,
    skillCardIndicationGroups,
  };
}

// The block a player's own action opens (a card played, a drink taken), as
// opposed to an effect that action or an item set up.
function isPlayerAction(entity) {
  if (entity?.type === "pDrink") return true;
  return entity?.type === "skillCard" && entity.idx === undefined;
}

export function structureLogs(logs) {
  if (!logs) return null;

  let i = 0;
  let inTurn = false;

  function getLogGroup() {
    let group = [];
    while (i < logs.length) {
      const log = logs[i];
      if (log.logType === "entityStart") {
        i++;
        const childLogs = getLogGroup();
        // An effect that triggered but changed nothing (a counter step, an
        // unmet inner condition) would show as an empty block that reads as
        // if it fired. A card played or a drink taken still shows.
        if (childLogs.length || isPlayerAction(log.data)) {
          group.push({ logType: "group", entity: log.data, childLogs });
        }
        i++;
      } else if (log.logType === "entityEnd") {
        return group;
      } else if (log.logType === "startTurn") {
        if (inTurn) {
          inTurn = false;
          return group;
        }
        inTurn = true;
        i++;
        const childLogs = getLogGroup();
        group.push({ logType: "turn", data: log.data, childLogs });
      } else {
        group.push(log);
        i++;
      }
    }
    return group;
  }

  return getLogGroup();
}
