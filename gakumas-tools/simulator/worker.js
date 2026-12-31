import "@/utils/installPolyfills";
import { createSimulation, scoreLoadoutRuns, scorePDrinkOptions } from ".";
import { suggestPlays } from "@/utils/playSuggestions";
import { WORKER_MESSAGE } from "./constants";
import { workerErrorFields } from "@/utils/crashReport";

const simulations = new Map();
let queue = Promise.resolve();

async function handle({ type, runId, ...data }) {
  if (type === WORKER_MESSAGE.START) {
    const { idolStageConfig, linkConfigs, strategyName, pDrinkTurns } = data;
    simulations.set(
      runId,
      createSimulation(idolStageConfig, linkConfigs, strategyName, pDrinkTurns)
    );
  } else if (type === WORKER_MESSAGE.SCORE_P_DRINKS) {
    const { idolStageConfig, linkConfigs, strategyName, ...share } = data;
    const scores = await scorePDrinkOptions(
      idolStageConfig,
      linkConfigs,
      strategyName,
      share
    );
    postMessage({ type: WORKER_MESSAGE.P_DRINK_SCORES, runId, scores });
  } else if (type === WORKER_MESSAGE.SCORE_LOADOUT) {
    const { idolStageConfig, linkConfigs, strategyName, ...runs } = data;
    const scores = await scoreLoadoutRuns(
      idolStageConfig,
      linkConfigs,
      strategyName,
      runs
    );
    postMessage({ type: WORKER_MESSAGE.LOADOUT_SCORES, runId, scores });
  } else if (type === WORKER_MESSAGE.SUGGEST_PLAYS) {
    const { idolStageConfig, linkConfigs, state } = data;
    const suggestions = suggestPlays(idolStageConfig, linkConfigs, state);
    postMessage({ type: WORKER_MESSAGE.PLAY_SUGGESTIONS, runId, suggestions });
  } else if (type === WORKER_MESSAGE.CANCEL) {
    simulations.delete(runId);
  } else if (!simulations.has(runId)) {
    return;
  } else if (type === WORKER_MESSAGE.CHUNK) {
    await simulations.get(runId).run(data.numRuns);
    postMessage({ type: WORKER_MESSAGE.CHUNK_DONE, runId, numRuns: data.numRuns });
  } else if (type === WORKER_MESSAGE.FINISH) {
    const result = simulations.get(runId).result();
    simulations.delete(runId);
    postMessage({ type: WORKER_MESSAGE.RESULT, runId, result });
  }
}

addEventListener("message", ({ data }) => {
  queue = queue.then(() =>
    handle(data).catch((err) => {
      console.error(err);
      simulations.delete(data.runId);
      postMessage({
        type: WORKER_MESSAGE.ERROR,
        runId: data.runId,
        ...workerErrorFields(err),
      });
    })
  );
});
