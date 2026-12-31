// Skill cards, P-items and Pドリンク from TOPS are given only inside a TOPS
// produce, so a loadout offers them only when its stage is a TOPS exam, and
// never anywhere else, with the bank's filter on or off.
export const BASE_SOURCE_TYPES = ["default", "produce", "support"];
const TOPS_SOURCE_TYPES = [...BASE_SOURCE_TYPES, "tops"];

export function isTopsStage(stage) {
  return stage?.type == "produceExam" && stage.scenario == "tops";
}

// The sources the filtered bank lists for a loadout on this stage.
export function stageSourceTypes(stage) {
  return isTopsStage(stage) ? TOPS_SOURCE_TYPES : BASE_SOURCE_TYPES;
}

export function pickableInStage(entity, stage) {
  return entity.sourceType != "tops" || isTopsStage(stage);
}
