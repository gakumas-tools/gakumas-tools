import STAGES from "../csv/stages.csv";
import STAGE_TEXTS from "../csv/stage_texts.csv";
import { deserializeEffectSequence } from "../utils/effects";
import { lazyParse } from "../utils/lazyParse";

STAGES.forEach((stage) => {
  const [vo, da, vi] = stage.criteria.split(",").map((p) => parseFloat(p));
  stage.criteria = { vocal: vo, dance: da, visual: vi };
  const [voT, daT, viT] = stage.turnCounts
    .split(",")
    .map((p) => parseInt(p, 10));
  stage.turnCounts = { vocal: voT, dance: daT, visual: viT };
  const [voFt, daFt, viFt] = stage.firstTurns
    .split(",")
    .map((p) => parseFloat(p));
  stage.firstTurns = { vocal: voFt, dance: daFt, visual: viFt };
  // A single count is parsed as a number, so split its string form.
  stage.linkTurnCounts = String(stage.linkTurnCounts ?? "")
    .split(",")
    .map((p) => parseInt(p, 10));
});

const parsed = lazyParse(STAGES, (stage) => {
  stage.effects = deserializeEffectSequence(stage.effects);
});

const STAGES_BY_ID = STAGES.reduce((acc, cur) => {
  acc[cur.id] = cur;
  return acc;
}, Object.create(null));

// stage_texts.csv: a contest stage's P-item as the game shows it (its 詳細 or
// the season's 予告), its name on the first line, then its text. Shown, never
// simulated: the stage's effects column is what the simulator runs. Idol
// Road's lines are in idol_road_texts.csv, by おすすめ効果.
const TEXTS_BY_STAGE = Object.create(null);
for (const row of STAGE_TEXTS) {
  (TEXTS_BY_STAGE[row.stageId] ??= []).push({
    turn: null,
    kind: row.kind || null,
    text: row.text,
  });
}

class Stages {
  static getAll() {
    return parsed.all();
  }

  static getById(id) {
    return parsed.one(STAGES_BY_ID[id]);
  }

  // The stage's lines in in-game wording, each with its kind ("pItem"),
  // or [] when the game's text wasn't read for it.
  static getTexts(id) {
    return TEXTS_BY_STAGE[id] || [];
  }

  static findLast(predicate) {
    return parsed.one(STAGES.findLast(predicate));
  }
}

export default Stages;
