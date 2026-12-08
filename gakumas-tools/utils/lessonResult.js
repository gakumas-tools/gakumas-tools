import { targetChance } from "./targetChance";

// The stat a lesson's score gives: the score plus floor(score × the stat's
// %), as the game showed it (54 → 63, 41 → 47, 165 → 193). The small
// epsilon keeps a % typed with a decimal (16.7) from flooring a whole
// product one low.
export function lessonGain(score, bonusPercent) {
  const bonus = Math.floor((score * (bonusPercent || 0)) / 100 + 1e-9);
  return score + Math.max(bonus, 0);
}

// What a lesson's runs come to: the share reaching CLEAR and Perfect, the
// turns played (a lesson ends when it reaches its last line) and the mean
// stat gained. Turns are counted from the turns each run started, in the
// result's per-turn stats. Null with no runs.
export function lessonResult(scores, scoreStats, stage) {
  if (!Array.isArray(scores) || !scores.length) return null;
  const { clearScore, perfectScore, bonusPercent, turnTypes } = stage || {};

  let turnsUsed = null;
  if (scoreStats?.numRuns && Array.isArray(scoreStats.turns)) {
    let started = 0;
    for (const turn of scoreStats.turns) {
      if (!turn) continue;
      const { vocal = 0, dance = 0, visual = 0 } = turn.turnTypeCounts || {};
      started += vocal + dance + visual;
    }
    turnsUsed = started / scoreStats.numRuns;
  }

  let gain = 0;
  for (const score of scores) gain += lessonGain(score, bonusPercent);

  return {
    clear: targetChance(scores, clearScore),
    perfect: targetChance(scores, perfectScore),
    turnsUsed,
    turnCount: turnTypes?.length ?? null,
    gain: gain / scores.length,
  };
}
