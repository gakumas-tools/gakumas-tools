// Ranks loadouts by the simulator's score with successive halving on shared
// seeds. scoreBatch(configs, seed, runs) plays every config on the same
// seeds seed..seed+runs-1 and returns one list of scores per config, so a
// difference between two configs is their decks', not their draws'.

const Z95 = 1.96;

function mean(xs) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

// Mean of the per-seed differences a - b, its standard error and 95% interval.
export function pairedDelta(a, b) {
  const d = a.map((x, i) => x - b[i]);
  const m = mean(d);
  const sd = d.length > 1
    ? Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (d.length - 1))
    : 0;
  const se = sd / Math.sqrt(d.length);
  return { delta: m, se, low: m - Z95 * se, high: m + Z95 * se };
}

// Which configs go on from a rung: the top third by mean, and any whose
// paired difference to the best is within 2 standard errors of it.
export function survivors(scores, keep) {
  const means = scores.map(mean);
  const order = means.map((_, i) => i).sort((a, b) => means[b] - means[a]);
  const best = order[0];
  const top = Math.max(keep, Math.ceil(order.length / 3));
  return order.filter((i, rank) => {
    if (rank < top) return true;
    const { delta, se } = pairedDelta(scores[i], scores[best]);
    return delta >= -2 * se;
  });
}

// configs: the loadouts to rank (the current one among them or not).
// Returns the last `keep` standing, best first, with their indices.
export async function halve(configs, scoreBatch, {
  seed = 1,
  runs = 64,
  keep = 5,
  maxRuns = 4096,
  onRung,
  isCancelled,
} = {}) {
  let alive = configs.map((_, i) => i);
  let scores = configs.map(() => []);
  let next = seed;
  let rungRuns = runs;
  while (alive.length > keep) {
    if (isCancelled?.()) return null;
    const batch = await scoreBatch(alive.map((i) => configs[i]), next, rungRuns);
    alive.forEach((i, k) => (scores[i] = scores[i].concat(batch[k])));
    next += rungRuns;
    const kept = survivors(alive.map((i) => scores[i]), keep).map((k) => alive[k]);
    onRung?.({ alive: alive.length, kept: kept.length, runs: scores[alive[0]].length });
    // No config separated from the best: past the run cap, take the top by mean.
    if (kept.length == alive.length && scores[alive[0]].length >= maxRuns) {
      alive = kept.slice(0, keep);
      break;
    }
    alive = kept;
    rungRuns *= 2;
  }
  const means = alive.map((i) => (scores[i].length ? mean(scores[i]) : 0));
  return alive
    .map((i, k) => ({ index: i, mean: means[k] }))
    .sort((a, b) => b.mean - a.mean);
}

// The finalists and the current loadout replayed on fresh seeds, so the
// winner isn't flattered by the seeds it was picked on. Each comes back with
// its mean and its difference to the current one; better only when the 95%
// interval clears 0.
export async function finalRanking(current, finalists, scoreBatch, {
  seed = 1_000_000,
  runs = 2000,
} = {}) {
  const [base, ...rest] = await scoreBatch([current, ...finalists], seed, runs);
  return rest
    .map((scores, k) => {
      const delta = pairedDelta(scores, base);
      return { config: finalists[k], mean: mean(scores), ...delta, better: delta.low > 0 };
    })
    .sort((a, b) => b.delta - a.delta)
    .concat({ config: current, mean: mean(base), current: true });
}
