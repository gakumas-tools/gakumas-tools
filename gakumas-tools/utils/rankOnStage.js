import { PIdols } from "gakumas-data";
import { isProduceExamStageId } from "gakumas-loadout";
import { fitPItemSlots } from "./pItemSlots";
import { deriveRunMeta, summarizeScores } from "./simulationRun";

// Ranking a player's own saved and recent loadouts on the stage that's open:
// each is played as it is, moved to this stage. Nothing is combined.
export const RANK_MAX = 30;
export const RANK_RUNS = 400;
export const RANK_SEED = 1;

// A stage the loadouts can be moved to: one idol, no lesson, no produce
// exam (its drinks and turn order belong to the run that entered them).
export function canRankOnStage(stage) {
  return (
    !!stage &&
    stage.type != "linkContest" &&
    !stage.lesson &&
    !isProduceExamStageId(stage.id)
  );
}

// The loadout played on the open stage: its cards, P-items and params kept,
// the stage and its settings taken from the open loadout.
export function moveToStage(loadout, current) {
  return {
    ...loadout,
    stageId: current.stageId,
    customStage: current.customStage,
    enterPercents: current.enterPercents,
    pItemIds: fitPItemSlots(loadout.pItemIds || [], false),
    pDrinkIds: [0, 0, 0],
    pDrinkTurns: [0, 0, 0],
    startStamina: null,
  };
}

function identity(loadout) {
  return JSON.stringify([
    loadout.params,
    loadout.supportBonus,
    fitPItemSlots(loadout.pItemIds || [], false),
    loadout.skillCardIdGroups,
    loadout.customizationGroups,
  ]);
}

function planOf(loadout) {
  const pIdolId = deriveRunMeta(loadout).pIdolId;
  return (pIdolId && PIdols.getById(pIdolId)?.plan) || null;
}

// What to play: the open loadout first, then saved runs, then recent ones,
// each loadout once, only those whose plan the stage allows, at most
// RANK_MAX. Each { run, loadout, source } (source: current, saved, history).
export function rankCandidates({ current, saved = [], history = [], stage }) {
  const seen = new Set();
  const out = [];
  const add = (run, loadout, source) => {
    if (!loadout?.skillCardIdGroups?.length || out.length >= RANK_MAX) return;
    if (run?.linkLoadouts?.length > 1) return;
    const plan = planOf(loadout);
    if (stage.plan && stage.plan != "free" && plan && plan != stage.plan) return;
    const key = identity(loadout);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ run, loadout: moveToStage(loadout, current), source });
  };
  add(null, current, "current");
  for (const run of saved) add(run, run.loadout, "saved");
  for (const run of history) add(run, run.loadout, "history");
  return out;
}

// Rows for the Compare tab, best mean first: each candidate's run with its
// loadout on this stage and the scores it got here.
export function rankedRuns(candidates, scoreLists) {
  return candidates
    .map(({ run, loadout, source }, i) => ({
      id: `rank-${run ? run.id || run._id : "current"}`,
      name: run?.name || null,
      // The run it came from, for its stage's name.
      from: run,
      source,
      loadout,
      derived: deriveRunMeta(loadout),
      stats: summarizeScores(scoreLists[i]),
    }))
    .filter((r) => r.stats)
    .sort((a, b) => b.stats.mean - a.stats.mean);
}
