import { test } from "node:test";
import assert from "node:assert/strict";
import { Stages } from "gakumas-data";
import { simulatorLoadout } from "../../../../gakumas-tools/utils/sharedLoadouts.js";

const params = (query) => new URLSearchParams(query);
const contest = Stages.getAll().find((s) => s.type == "contest" && !s.preview);

test("simulatorLoadout keeps a link's shared params and the stage it names", () => {
  const kept = simulatorLoadout(
    params(`cards=5-6&utm_source=x&stage=${contest.id}&params=1-2-3`),
  );
  assert.deepEqual(kept, {
    query: `stage=${contest.id}&params=1-2-3&cards=5-6`,
    stageId: contest.id,
  });
});

test("simulatorLoadout keeps nothing for links with no stage, an unknown stage, or nothing shared", () => {
  // No stage: the simulator opens its default, which changes with the season.
  assert.equal(simulatorLoadout(params("cards=5-6")), null);
  assert.equal(simulatorLoadout(params("stage=999999999&cards=5-6")), null);
  assert.equal(simulatorLoadout(params("stage=custom&cards=5-6")), null);
  assert.equal(simulatorLoadout(params(`stage=${contest.id}`)), null);
  assert.equal(simulatorLoadout(params(`stage=${contest.id}&cards=5&from=dex`)), null);
});
