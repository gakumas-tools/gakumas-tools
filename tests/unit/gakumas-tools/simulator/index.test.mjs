import { test } from "node:test";
import assert from "node:assert/strict";
import { Stages } from "gakumas-data";
import {
  IdolConfig,
  IdolStageConfig,
  StageConfig,
  resetRand,
} from "gakumas-engine";
import {
  createSimulation,
  scoreLoadoutRuns,
} from "../../../../gakumas-tools/simulator/index.js";

function simulation() {
  const idol = new IdolConfig({
    params: [100, 200, 300, 50],
    pItemIds: [],
    skillCardIdGroups: [[1, 13]],
    customizationGroups: [[{}, {}]],
  });
  const stage = new StageConfig(Stages.getById(1));
  return createSimulation(
    new IdolStageConfig(idol, stage),
    null,
    "HeuristicStrategy",
  );
}

test("runs in two chunks give the same result as one batch", async () => {
  resetRand(12345);
  const batch = simulation();
  await batch.run(10);

  resetRand(12345);
  const chunked = simulation();
  await chunked.run(4);
  await chunked.run(6);

  assert.deepEqual(chunked.result(), batch.result());
});

function stageConfig(skillCardIds) {
  const idol = new IdolConfig({
    params: [100, 200, 300, 50],
    pItemIds: [],
    skillCardIdGroups: [skillCardIds],
    customizationGroups: [skillCardIds.map(() => ({}))],
  });
  return new IdolStageConfig(idol, new StageConfig(Stages.getById(1)));
}

const score = (ids, from, count, seed = 7) =>
  scoreLoadoutRuns(stageConfig(ids), null, "HeuristicStrategy", {
    seed,
    from,
    count,
  });

test("a loadout scores the same on the same seeds, however its runs are split", async () => {
  const whole = await score([1, 13, 5], 0, 12);
  assert.equal(whole.length, 12);
  assert.deepEqual(await score([1, 13, 5], 0, 12), whole);
  const split = [...(await score([1, 13, 5], 0, 5)), ...(await score([1, 13, 5], 5, 7))];
  assert.deepEqual(split, whole);
  assert.notDeepEqual(await score([1, 13, 5], 0, 12, 8), whole);
});

test("scoring one loadout doesn't change another's scores", async () => {
  const alone = await score([1, 13, 5], 0, 8);
  await score([3, 9, 15], 0, 8);
  assert.deepEqual(await score([1, 13, 5], 0, 8), alone);
});

test("scoring leaves the random numbers reseeded, not on the batch's seeds", async () => {
  await score([1, 13, 5], 0, 8);
  const after = await createSimulationScores();
  await score([1, 13, 5], 0, 8);
  assert.notDeepEqual(await createSimulationScores(), after);
});

async function createSimulationScores() {
  const sim = simulation();
  await sim.run(5);
  return sim.result();
}
