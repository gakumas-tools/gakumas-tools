// The share of simulated runs whose score reached a target, for questions
// like "will this deck clear the lesson's Perfect line?" or "will it pass
// the exam?". Returns null when there is no target or no runs.
export function targetChance(scores, target) {
  if (!Array.isArray(scores) || !scores.length) return null;
  if (target == null || !Number.isFinite(target) || target <= 0) return null;
  let reached = 0;
  for (const score of scores) if (score >= target) reached++;
  return { reached, runs: scores.length, rate: reached / scores.length };
}

// A rate as a percent with one decimal, never showing 0% or 100% for a
// rate that isn't exactly that.
export function formatChance(rate) {
  if (rate <= 0) return "0%";
  if (rate >= 1) return "100%";
  const pct = Math.min(Math.max(rate * 100, 0.1), 99.9);
  return `${pct.toFixed(1)}%`;
}
