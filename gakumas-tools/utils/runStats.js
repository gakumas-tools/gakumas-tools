import {
  IdolConfig,
  IdolStageConfig,
  StageConfig,
  StageEngine,
  StagePlayer,
  STRATEGIES,
  resetRand,
} from "gakumas-engine";
import { Stages } from "gakumas-data";
import { summarizeScores } from "./simulationRun";

// The stats a shared run shows on its stage's page come from simulating it
// here, never from the stats its owner's browser sent: those are only
// checked for shape, so they could say anything.

export const SERVER_RUNS = 1000;
export const SERVER_TIME_LIMIT_MS = 5000;
// Fewer runs than this and the mean isn't worth ranking on.
const MIN_RUNS = 200;
const YIELD_EVERY = 50;
// Run i of every shared run is played on seed SERVER_SEED + i, so the same
// loadout on the same engine always gets the same stats, and a re-simulation
// moves a run only when the engine changed.
// The seeded stream is the engine's one global stream, so simulations here
// take turns: one that starts while another runs waits for it to end.
export const SERVER_SEED = 1;
let simulating = Promise.resolve();

/**
 * Runs `work` once every simulation started before it here has ended, so
 * nothing else draws from the engine's stream while it runs. Its result.
 */
export function takeTurn(work) {
  const turn = simulating.then(work);
  simulating = turn.catch(() => {});
  return turn;
}
const yieldToServer = () => new Promise((resolve) => setImmediate(resolve));

function stageConfigFor(doc) {
  if (!Number.isSafeInteger(doc?.stageId)) return null;
  const stage = Stages.getById(doc.stageId);
  return stage ? { stage, stageConfig: new StageConfig(stage) } : null;
}

/**
 * The P-idol a shared run is for, as the server reads it from the loadout
 * (its P-idol card, else its P-idol's P-item): the one an Idol Road stage is
 * resolved for when the run is simulated here. Null if there is none.
 */
export function runPIdolId(doc) {
  try {
    return new IdolConfig(doc).pIdolId || null;
  } catch {
    return null;
  }
}

function idolStageConfig(loadout, stageConfig, enterPercents) {
  return new IdolStageConfig(
    new IdolConfig(loadout),
    stageConfig,
    enterPercents,
  );
}

/**
 * Simulates a shared run's loadout on its game stage with the default
 * strategy, on fixed seeds: { stats, numRuns }, or null if it can't be simulated (no such
 * stage, a loadout the engine refuses, or too few runs in the time allowed).
 */
export function simulateRunStats(doc, options) {
  return takeTurn(() => simulateAlone(doc, options));
}

async function simulateAlone(
  doc,
  {
    numRuns = SERVER_RUNS,
    timeLimitMs = SERVER_TIME_LIMIT_MS,
    now = Date.now,
  } = {},
) {
  const found = stageConfigFor(doc);
  if (!found) return null;
  const { stage, stageConfig } = found;
  const enterPercents = !!doc.enterPercents;

  try {
    const config = idolStageConfig(doc, stageConfig, enterPercents);
    let linkConfigs = null;
    if (stage.type === "linkContest") {
      if (!Array.isArray(doc.linkLoadouts) || !doc.linkLoadouts.length) {
        return null;
      }
      linkConfigs = doc.linkLoadouts.map((ld) =>
        idolStageConfig(ld, stageConfig, enterPercents),
      );
    }
    const engine = new StageEngine(config, linkConfigs);
    const strategy = new STRATEGIES.HeuristicStrategy(engine);
    engine.strategy = strategy;

    const deadline = now() + timeLimitMs;
    const scores = [];
    while (scores.length < numRuns && now() < deadline) {
      resetRand(SERVER_SEED + scores.length);
      const result = await new StagePlayer(engine, strategy).play();
      if (!Number.isFinite(result?.score)) return null;
      scores.push(result.score);
      // Let the server answer other requests between batches.
      if (scores.length % YIELD_EVERY == 0) await yieldToServer();
    }
    if (scores.length < Math.min(MIN_RUNS, numRuns)) return null;
    return { stats: summarizeScores(scores), numRuns: scores.length };
  } catch {
    return null;
  }
}
