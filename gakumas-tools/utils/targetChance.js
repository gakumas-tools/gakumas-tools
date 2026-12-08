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

// The share of runs at or above a target, read from a run's stored summary
// (utils/simulationRun summarizeScores) rather than its scores: from its
// percentiles when it has them, else from its histogram, assuming the runs
// in the bucket the target falls in are spread evenly. Null when it can't say.
export function chanceFromStats(stats, target) {
  if (!stats || target == null || !Number.isFinite(target) || target <= 0) {
    return null;
  }
  if (Number.isFinite(stats.min) && target <= stats.min) return 1;
  if (Number.isFinite(stats.max) && target > stats.max) return 0;

  const qs = stats.percentiles;
  if (Array.isArray(qs) && qs.length > 1) {
    const last = qs.length - 1;
    // qs[i] is the score at fraction i/last; find where target sits.
    for (let i = 1; i <= last; i++) {
      if (qs[i] >= target) {
        const lo = qs[i - 1];
        const span = qs[i] - lo;
        const within = span > 0 ? (target - lo) / span : 1;
        return 1 - (i - 1 + within) / last;
      }
    }
    return 0;
  }

  const { buckets, bucketMin, bucketSize, count } = stats;
  if (!Array.isArray(buckets) || !(bucketSize > 0) || !Number.isFinite(bucketMin)) {
    return null;
  }
  const total = count || buckets.reduce((a, b) => a + b, 0);
  if (!total) return null;
  let above = 0;
  for (let i = 0; i < buckets.length; i++) {
    const start = bucketMin + i * bucketSize;
    const end = start + bucketSize;
    if (start >= target) above += buckets[i];
    else if (end > target) above += (buckets[i] * (end - target)) / bucketSize;
  }
  return Math.min(Math.max(above / total, 0), 1);
}
