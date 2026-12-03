// The loadout explorer's second mode: which main + sub pair of the player's
// saved memories scores best on the stage in the simulator. A pair is played
// as the simulator plays two memories set in turn (setMemorySlot): params by
// multiplier, P-items from the main, cards and カスタム from both.

import { PIdols } from "gakumas-data";
import {
  getMemorySlotCustomizations,
  getMemorySlotSkillCardIds,
  setMemorySlot,
} from "@/utils/memorySlots";
import { finalRuns } from "./explore";
import { finalRanking, halve } from "./halving";

const KEEP = 5;
const MAX_RUNS = 1024;
// Above this many memories rung 1 plays 32 runs, not 64: n memories make
// n(n-1) pairs.
const MANY_MEMORIES = 60;

// The sub memory's params count at 20%, except in a link contest.
export function subMultiplier(stage) {
  return stage.type == "linkContest" ? 1 : 0.2;
}

export function memoryPlan(memory) {
  return PIdols.getById(memory.pIdolId)?.plan ?? null;
}

// The loadout with main in memory slot 0 and sub in slot 1, as setting them
// one after the other in the simulator does.
export function pairLoadout(loadout, main, sub, multiplier) {
  let applied = setMemorySlot(
    { params: loadout.params, slots: [null, null] },
    0,
    main.params,
    1,
  );
  applied = setMemorySlot(applied, 1, sub.params, multiplier);
  const skillCardIdGroups = [...loadout.skillCardIdGroups];
  const customizationGroups = [...loadout.customizationGroups];
  [main, sub].forEach((memory, i) => {
    skillCardIdGroups[i] = getMemorySlotSkillCardIds(memory);
    customizationGroups[i] = getMemorySlotCustomizations(memory);
  });
  return {
    ...loadout,
    params: applied.params,
    pItemIds: [...(main.pItemIds || [])],
    skillCardIdGroups,
    customizationGroups,
  };
}

// Every ordered pair of two different memories of one plan: the stage's, or
// on a stage open to every plan, the main's.
export function memoryPairs(memories, stagePlan) {
  const planned = memories
    .map((memory) => ({ memory, plan: memoryPlan(memory) }))
    .filter(({ plan }) => plan && (!stagePlan || stagePlan == "free" || plan == stagePlan));
  const pairs = [];
  for (const main of planned)
    for (const sub of planned)
      if (main != sub && main.plan == sub.plan)
        pairs.push({ main: main.memory, sub: sub.memory });
  return pairs;
}

// Returns null when cancelled, else { pairs, runs, rows }: rows are
// finalRanking's, each config { main, sub, loadout } (the current loadout's
// is { loadout }).
export async function exploreMemoryPairs(loadout, memories, stage, {
  scoreBatch,
  budgetSeconds = 30,
  now = () => Date.now(),
  onPhase,
  isCancelled,
} = {}) {
  const started = now();
  let runsDone = 0;
  const score = async (configs, seed, runs) => {
    const scores = await scoreBatch(configs.map((c) => c.loadout), seed, runs);
    runsDone += configs.length * runs;
    return scores;
  };
  const multiplier = subMultiplier(stage);
  const configs = memoryPairs(memories, stage.plan).map(({ main, sub }) => ({
    main,
    sub,
    loadout: pairLoadout(loadout, main, sub, multiplier),
  }));
  if (!configs.length) return { pairs: 0, rows: [] };

  onPhase?.("pairs", configs.length);
  let finalists = configs;
  if (configs.length > KEEP) {
    const best = await halve(configs, score, {
      seed: 1,
      runs: memories.length > MANY_MEMORIES ? 32 : 64,
      keep: KEEP,
      maxRuns: MAX_RUNS,
      isCancelled,
    });
    if (!best) return null;
    finalists = best.map(({ index }) => configs[index]);
  }

  if (isCancelled?.()) return null;
  const seconds = Math.max(0.001, (now() - started) / 1000);
  const rate = runsDone ? runsDone / seconds : 0;
  const left = Math.max(0, budgetSeconds - seconds);
  const runs = rate ? finalRuns(rate, left, finalists.length + 1) : 2000;
  onPhase?.("final", finalists.length);
  const rows = await finalRanking({ loadout }, finalists, score, { runs });
  if (isCancelled?.()) return null;
  return { pairs: configs.length, runs, rows };
}
