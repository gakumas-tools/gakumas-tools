// One search of the loadout explorer: every legal single swap of the
// player's candidates, ranked by successive halving; combinations of the best
// singles ranked the same way; then the finalists and the current loadout
// replayed on fresh seeds. scoreBatch(loadouts, seed, runs) plays loadouts on
// shared seeds and returns one list of scores per loadout.

import { applyMoves, combineMoves, singleMoves } from "./moves";
import { finalRanking, halve } from "./halving";

export const PHASES = ["singles", "combos", "final"];

const RUNG_RUNS = 64;
const MAX_RUNS = 1024;
const KEEP = 5;
const FINAL_MIN = 500;
const FINAL_MAX = 2000;
// Above this many singles (a whole plan screened) rung 1 plays 16 runs, not
// 64: the rungs after it double from there.
const MANY_SINGLES = 300;
const MANY_RUNG_RUNS = 16;
const MANY_KEEP = 20;

// The first move of each candidate (P-item or card with its カスタム), in order.
export function bestOfEach(moves) {
  const seen = new Set();
  return moves.filter(({ slot, id, customizations }) => {
    const key = `${slot[0]}${id}:${JSON.stringify(customizations || {})}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// The final rung's runs per config: as many as the time left allows, between
// FINAL_MIN and FINAL_MAX.
export function finalRuns(runsPerSecond, secondsLeft, configs) {
  const fit = Math.floor((runsPerSecond * secondsLeft) / configs);
  return Math.max(FINAL_MIN, Math.min(FINAL_MAX, fit));
}

// Returns null when cancelled, else { singles, rows }: rows are
// finalRanking's, each config a list of moves (the current loadout's is []).
// keep: how many singles go on from the halving (KEEP); Infinity takes every
// single to the final ranking unhalved, as メモリー合成 does with depth 1.
export async function explore(loadout, candidates, {
  locks,
  scoreBatch,
  depth = 3,
  keep = KEEP,
  budgetSeconds = 30,
  now = () => Date.now(),
  onPhase,
  isCancelled,
} = {}) {
  const started = now();
  let runsDone = 0;
  // Configs are lists of moves, played as the loadout with them made.
  const score = async (moveLists, seed, runs) => {
    const scores = await scoreBatch(
      moveLists.map((moves) => applyMoves(loadout, moves)),
      seed,
      runs,
    );
    runsDone += moveLists.length * runs;
    return scores;
  };
  const opts = { runs: RUNG_RUNS, keep: KEEP, maxRuns: MAX_RUNS, isCancelled };

  const singles = singleMoves(loadout, candidates, { locks }).map((m) => [m]);
  if (!singles.length) return { singles: 0, rows: [] };

  // With many singles, one strong card can fill every place in a slot of
  // its own; keep more and take each candidate once, at its best slot.
  const many = singles.length > MANY_SINGLES;
  onPhase?.("singles", singles.length);
  const bestSingles = singles.length > keep
    ? await halve(singles, score, {
        ...opts,
        seed: 1,
        runs: many ? MANY_RUNG_RUNS : RUNG_RUNS,
        keep: many ? Math.max(MANY_KEEP, keep) : keep,
      })
    : singles.map((_, index) => ({ index }));
  if (!bestSingles) return null;
  let ranked = bestSingles.map(({ index }) => singles[index][0]);
  if (many) ranked = bestOfEach(ranked).slice(0, Math.max(KEEP, keep));

  const combos = depth > 1 ? combineMoves(loadout, ranked, { depth, top: KEEP }) : [];
  let finalists = ranked.map((m) => [m]);
  if (combos.length) {
    const pool = [...finalists, ...combos];
    onPhase?.("combos", combos.length);
    const best = await halve(pool, score, { ...opts, seed: 100_001 });
    if (!best) return null;
    finalists = best.map(({ index }) => pool[index]);
  }

  if (isCancelled?.()) return null;
  const seconds = Math.max(0.001, (now() - started) / 1000);
  const rate = runsDone ? runsDone / seconds : 0;
  const left = Math.max(0, budgetSeconds - seconds);
  // Nothing played yet to time: a few finalists get the most runs, more than
  // KEEP (every single kept) the fewest.
  const runs = rate
    ? finalRuns(rate, left, finalists.length + 1)
    : finalists.length > KEEP ? FINAL_MIN : FINAL_MAX;
  onPhase?.("final", finalists.length);
  const rows = await finalRanking([], finalists, score, { runs });
  if (isCancelled?.()) return null;
  return { singles: singles.length, runs, rows };
}
