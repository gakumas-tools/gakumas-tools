import {
  resetRand,
  scorePDrinkTurns,
  StageEngine,
  StagePlayer,
  STRATEGIES,
} from "gakumas-engine";
import {
  accumulateCardUsage,
  accumulateScoreStats,
  createGraphAverage,
  formatRun,
} from "@/utils/simulator";

function createEngine(idolStageConfig, linkConfigs, strategyName) {
  const engine = new StageEngine(idolStageConfig, linkConfigs);
  const strategy = new STRATEGIES[strategyName](engine);
  engine.strategy = strategy;
  return { engine, strategy };
}

// The config with the P-drink turns planned for it (planPDrinkTurns), if any.
function withPDrinkTurns(idolStageConfig, pDrinkTurns) {
  if (!pDrinkTurns) return idolStageConfig;
  return {
    ...idolStageConfig,
    idol: { ...idolStageConfig.idol, pDrinkTurns },
  };
}

// The mean score of each P-drink turn option, for a worker's share of a plan.
export function scorePDrinkOptions(
  idolStageConfig,
  linkConfigs,
  strategyName,
  { options, seed, runsPerOption },
) {
  // A copy: scoring sets its idol's pDrinkTurns while it plays.
  const { engine, strategy } = createEngine(
    withPDrinkTurns(idolStageConfig, idolStageConfig.idol.pDrinkTurns),
    linkConfigs,
    strategyName,
  );
  return scorePDrinkTurns(engine, strategy, options, { seed, runsPerOption });
}

// The scores of one loadout's runs from .. from + count - 1, run r played on
// seed + r + 1, so a loadout's runs come out the same however they're split
// across workers and every loadout in a batch plays the same seeds. Reseeds
// from Math.random afterwards, so workers that scored the same runs don't
// go on with the same draws.
export async function scoreLoadoutRuns(
  idolStageConfig,
  linkConfigs,
  strategyName,
  { seed, from, count },
) {
  const { engine, strategy } = createEngine(
    idolStageConfig,
    linkConfigs,
    strategyName,
  );
  try {
    const scores = [];
    for (let r = from; r < from + count; r++) {
      resetRand(seed + r + 1);
      scores.push((await new StagePlayer(engine, strategy).play()).score);
    }
    return scores;
  } finally {
    resetRand(Math.floor(Math.random() * 2 ** 32));
  }
}

export function createSimulation(
  idolStageConfig,
  linkConfigs,
  strategyName,
  pDrinkTurns = null,
) {
  const { engine, strategy } = createEngine(
    withPDrinkTurns(idolStageConfig, pDrinkTurns),
    linkConfigs,
    strategyName,
  );

  let totalScore = 0;
  let averageScore = 0;
  let minRun, averageRun, maxRun;
  let scores = [];
  const graph = createGraphAverage();
  const cardUsage = { numRuns: 0, turns: [] };
  const scoreStats = { numRuns: 0, turns: [] };

  async function run(numRuns, onProgress) {
    const progressStep = Math.max(1, Math.floor(numRuns / 20));

    for (let i = 0; i < numRuns; i++) {
      const result = await new StagePlayer(engine, strategy).play();

      // Track min/average/max runs
      if (!minRun || result.score < minRun.score) {
        minRun = result;
      }
      if (!maxRun || result.score > maxRun.score) {
        maxRun = result;
      }
      totalScore += result.score;
      averageScore = Math.round(totalScore / (scores.length + 1));
      if (
        !averageRun ||
        Math.abs(result.score - averageScore) <
          Math.abs(averageRun.score - averageScore)
      ) {
        averageRun = result;
      }

      scores.push(result.score);
      graph.add(result.graphData);

      // Accumulate per-turn stats from this run's log stream. Logs for
      // non-representative runs are dropped after this line, so we must
      // extract stats now.
      accumulateCardUsage(result.logs, cardUsage, result.score);
      accumulateScoreStats(result.logs, scoreStats);

      if (onProgress && ((i + 1) % progressStep === 0 || i === numRuns - 1)) {
        onProgress(i + 1);
      }
    }
  }

  function result() {
    return {
      ...graph.result(),
      minRun: formatRun(minRun),
      averageRun: formatRun(averageRun),
      maxRun: formatRun(maxRun),
      averageScore,
      scores,
      cardUsage,
      scoreStats,
    };
  }

  return { run, result };
}

export async function simulate(
  idolStageConfig,
  linkConfigs,
  strategyName,
  numRuns,
  onProgress,
  pDrinkTurns = null
) {
  const simulation = createSimulation(
    idolStageConfig,
    linkConfigs,
    strategyName,
    pDrinkTurns
  );
  await simulation.run(numRuns, onProgress);
  return simulation.result();
}
