import { test } from "node:test";
import assert from "node:assert/strict";
import { ProduceExams } from "gakumas-data";
import { IdolConfig, IdolStageConfig, StageConfig } from "gakumas-engine";
import {
  FALLBACK_STAGE,
  getSimulatorUrl,
  getStage,
  knownStageId,
  loadoutFromSearchParams,
  loadoutToSearchParams,
  produceExamIdOf,
} from "gakumas-loadout";

const exam = ProduceExams.getById(1);
// r9's order, as the game showed it before the exam.
const ORDER = [
  "visual", "vocal", "visual", "dance", "visual", "vocal",
  "visual", "dance", "vocal", "dance", "visual",
];

test("exam-<id> resolves to the produce exam with its default order", () => {
  const stage = getStage("exam-1");
  assert.equal(stage.id, "exam-1");
  assert.equal(stage.type, "produceExam");
  assert.equal(stage.name, exam.name);
  assert.equal(stage.turnTypes.length, 11);
  assert.deepEqual(new StageConfig(stage).turnCounts, exam.turnCounts);
});

test("a given turn order is kept, a malformed one replaced", () => {
  assert.deepEqual(getStage("exam-1", { turnTypes: ORDER }).turnTypes, ORDER);
  const short = getStage("exam-1", { turnTypes: ORDER.slice(1) });
  assert.equal(short.turnTypes.length, 11);
  const bad = getStage("exam-1", { turnTypes: [...ORDER.slice(1), "x"] });
  assert.ok(bad.turnTypes.every((t) => t != "x"));
});

test("unknown exam ids are not stages", () => {
  assert.equal(produceExamIdOf("exam-999999"), null);
  assert.equal(produceExamIdOf("exam-1x"), null);
  assert.equal(produceExamIdOf(1), null);
  assert.equal(knownStageId("exam-999999"), null);
  assert.equal(knownStageId("exam-1"), "exam-1");
  assert.equal(getStage("exam-999999"), FALLBACK_STAGE);
});

test("the URL carries the exam and its turn order", () => {
  const base = loadoutFromSearchParams(new URLSearchParams());
  const loadout = { ...base, stageId: "exam-1", customStage: { turnTypes: ORDER } };
  const params = loadoutToSearchParams(loadout);
  assert.equal(params.get("stage"), "exam-1");
  assert.equal(params.get("turns"), "vi-vo-vi-da-vi-vo-vi-da-vo-da-vi");
  const back = loadoutFromSearchParams(new URLSearchParams(params.toString()));
  assert.equal(back.stageId, "exam-1");
  assert.deepEqual(back.customStage.turnTypes, ORDER);
  assert.ok(getSimulatorUrl(loadout, [loadout]).includes("stage=exam-1"));
});

test("a URL with a bad turn order falls back to the default order", () => {
  const back = loadoutFromSearchParams(
    new URLSearchParams("stage=exam-1&turns=vo-xx"),
  );
  assert.equal(back.stageId, "exam-1");
  assert.deepEqual(back.customStage, {});
  assert.equal(getStage(back.stageId, back.customStage).turnTypes.length, 11);
});

test("a produce exam adds no default cards", () => {
  const base = loadoutFromSearchParams(new URLSearchParams());
  const config = new IdolStageConfig(
    new IdolConfig({ ...base, stageId: "exam-1" }),
    new StageConfig(getStage("exam-1", { turnTypes: ORDER })),
    true,
  );
  assert.deepEqual(config.defaultCardIds, []);
  assert.deepEqual(config.stage.turnTypes, ORDER);
});

test("exam-other is a produce exam the player fills in, with nothing from data", () => {
  const stage = getStage("exam-other");
  assert.equal(stage.type, "produceExam");
  assert.equal(stage.otherExam, true);
  assert.equal(stage.turnTypes.length, 12);
  assert.deepEqual(stage.effects, []);
  assert.deepEqual(stage.cheers, []);
  assert.equal(knownStageId("exam-other"), "exam-other");
  assert.equal(produceExamIdOf("exam-other"), null);
});

test("exam-other takes any number of turns from the player", () => {
  const turns = ["vocal", "visual", "dance", "vocal", "vocal"];
  const cheers = [{ turn: 5, kind: "genki", amount: 10 }];
  const stage = getStage("exam-other", { turnTypes: turns, cheers });
  assert.deepEqual(stage.turnTypes, turns);
  assert.deepEqual(new StageConfig(stage).turnCounts, {
    vocal: 3,
    dance: 1,
    visual: 1,
  });
  assert.equal(stage.cheersEntered, true);
  assert.equal(stage.effects.length, 1);
  // A cheer past the last turn makes the list invalid; the stage drops it.
  const past = getStage("exam-other", {
    turnTypes: turns.slice(0, 3),
    cheers,
  });
  assert.equal(past.cheersEntered, false);
  assert.deepEqual(past.effects, []);
});

test("exam-other round-trips through the URL with its turns and cheers", () => {
  const base = loadoutFromSearchParams(new URLSearchParams());
  const turns = ["dance", "dance", "vocal", "visual", "vocal", "dance", "vocal"];
  const cheers = [{ turn: 2, kind: "halfCost", amount: 5 }];
  const loadout = {
    ...base,
    stageId: "exam-other",
    customStage: { turnTypes: turns, cheers },
  };
  const params = loadoutToSearchParams(loadout);
  assert.equal(params.get("stage"), "exam-other");
  const back = loadoutFromSearchParams(new URLSearchParams(params.toString()));
  assert.equal(back.stageId, "exam-other");
  assert.deepEqual(back.customStage.turnTypes, turns);
  assert.deepEqual(back.customStage.cheers, cheers);
  const config = new IdolStageConfig(
    new IdolConfig(back),
    new StageConfig(getStage(back.stageId, back.customStage)),
  );
  assert.equal(config.stage.turnCount, 7);
});

test("exam-other with a row's turns and cheers builds the same engine stage", () => {
  const row = getStage("exam-1", { turnTypes: ORDER });
  const other = getStage("exam-other", {
    turnTypes: ORDER,
    cheers: row.cheers,
  });
  const a = new StageConfig(row);
  const b = new StageConfig(other);
  assert.deepEqual(b.turnCounts, a.turnCounts);
  assert.deepEqual(b.turnTypes, a.turnTypes);
  assert.deepEqual(other.effects, row.effects);
});
