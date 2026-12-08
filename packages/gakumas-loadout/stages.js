import { ProduceExams, Stages } from "gakumas-data";
import { cheerEffect, effectsCheers, isValidCheer, sortCheers } from "./cheers";

const DEFAULT_PARAMS_BY_TREND_RANK = [2700, 2000, 800];
const DEFAULT_STAMINA = 50;

export const FALLBACK_STAGE = {
  id: "custom",
  type: "custom",
  plan: "free",
  turnCounts: { vocal: 4, dance: 4, visual: 4 },
  firstTurns: {
    vocal: 0.33,
    dance: 0.33,
    visual: 0.33,
  },
  criteria: {
    vocal: 0,
    dance: 0,
    visual: 0,
  },
  effects: [],
  linkTurnCounts: [],
};

export function getDefaultParams(stage) {
  const criteria = [
    stage.criteria.vocal,
    stage.criteria.dance,
    stage.criteria.visual,
  ];
  const trendOrder = [0, 1, 2].sort((a, b) => criteria[b] - criteria[a]);
  const params = [];
  trendOrder.forEach((paramIndex, rank) => {
    params[paramIndex] = DEFAULT_PARAMS_BY_TREND_RANK[rank];
  });
  return [...params, DEFAULT_STAMINA];
}

// Produce exams aren't in Stages. Their loadouts use the id "exam-<id>",
// and customStage carries the turn order the game showed and, once the
// player has entered them, the exam's 応援 (cheers; see cheers.js).
const PRODUCE_EXAM_PREFIX = "exam-";
export const TURN_TYPES = ["vocal", "dance", "visual"];

export function produceExamStageId(examId) {
  return `${PRODUCE_EXAM_PREFIX}${examId}`;
}

export function produceExamIdOf(stageId) {
  if (typeof stageId != "string" || !stageId.startsWith(PRODUCE_EXAM_PREFIX)) {
    return null;
  }
  const rest = stageId.slice(PRODUCE_EXAM_PREFIX.length);
  if (!/^\d+$/.test(rest)) return null;
  const examId = parseInt(rest, 10);
  return ProduceExams.getById(examId) ? examId : null;
}

// An exam with no row: the player enters its turns, 応援 and their
// percentages from their own exam screen. Nothing in it comes from data.
export const OTHER_EXAM_STAGE_ID = "exam-other";
export const OTHER_EXAM_MAX_TURNS = 30;
const OTHER_EXAM_DEFAULT_TURN_COUNTS = { vocal: 4, dance: 4, visual: 4 };

// A lesson: its turns (all one type), the CLEAR and Perfect lines it shows
// and the stat's % that the gain adds. In a lesson the score is the raw sum
// (no Vo/Da/Vi %), it stops at Perfect (or at CLEAR when the lesson shows
// none), and the stat gained is score + floor(score × %): 54 → 63 at 16%,
// 165 → 193 at 17%. Played like an exam: P-drinks and 体力 carry in.
export const LESSON_STAGE_ID = "lesson";
export const LESSON_MAX_SCORE = 99999;
const LESSON_DEFAULT_TURN_COUNTS = { vocal: 12, dance: 0, visual: 0 };

// Stages played with a produce's kit: P-drinks, start 体力, a turn order.
export function isProduceExamStageId(stageId) {
  return (
    stageId == OTHER_EXAM_STAGE_ID ||
    stageId == LESSON_STAGE_ID ||
    !!produceExamIdOf(stageId)
  );
}

export function defaultTurnTypes(turnCounts) {
  return TURN_TYPES.flatMap((type) => Array(turnCounts[type]).fill(type));
}

function isValidTurnTypes(turnTypes, length) {
  return (
    Array.isArray(turnTypes) &&
    turnTypes.length == length &&
    turnTypes.every((type) => TURN_TYPES.includes(type))
  );
}

// The cheers a player entered, if they are a list of valid cheers.
export function validCheers(cheers, turnCount) {
  return Array.isArray(cheers) &&
    cheers.every((cheer) => isValidCheer(cheer, turnCount))
    ? sortCheers(cheers)
    : null;
}

export function getProduceExamStage(examId, turnTypes, cheers) {
  const exam = ProduceExams.getById(examId);
  if (!exam) return null;
  const { vocal, dance, visual } = exam.turnCounts;
  const entered = validCheers(cheers, vocal + dance + visual);
  return {
    ...exam,
    id: produceExamStageId(exam.id),
    produceExamId: exam.id,
    plan: "free",
    firstTurns: { vocal: 1 / 3, dance: 1 / 3, visual: 1 / 3 },
    criteria: { vocal: 0, dance: 0, visual: 0 },
    linkTurnCounts: [],
    turnTypes: isValidTurnTypes(turnTypes, vocal + dance + visual)
      ? [...turnTypes]
      : defaultTurnTypes(exam.turnCounts),
    // The row's 応援 until the player enters their own.
    cheers: entered || effectsCheers(exam.effects),
    cheersEntered: !!entered,
    effects: entered ? entered.map(cheerEffect) : exam.effects,
  };
}

function countTurnTypes(turnTypes) {
  const counts = { vocal: 0, dance: 0, visual: 0 };
  turnTypes.forEach((type) => counts[type]++);
  return counts;
}

export function getOtherExamStage(turnTypes, cheers) {
  const types =
    Array.isArray(turnTypes) &&
    turnTypes.length >= 1 &&
    turnTypes.length <= OTHER_EXAM_MAX_TURNS &&
    isValidTurnTypes(turnTypes, turnTypes.length)
      ? [...turnTypes]
      : defaultTurnTypes(OTHER_EXAM_DEFAULT_TURN_COUNTS);
  const entered = validCheers(cheers, types.length);
  return {
    id: OTHER_EXAM_STAGE_ID,
    type: "produceExam",
    otherExam: true,
    name: null,
    plan: "free",
    turnCounts: countTurnTypes(types),
    firstTurns: { vocal: 1 / 3, dance: 1 / 3, visual: 1 / 3 },
    criteria: { vocal: 0, dance: 0, visual: 0 },
    linkTurnCounts: [],
    turnTypes: types,
    cheers: entered || [],
    cheersEntered: !!entered,
    effects: entered ? entered.map(cheerEffect) : [],
  };
}

function lessonScore(value) {
  const score = Math.floor(Number(value));
  return score > 0 && score <= LESSON_MAX_SCORE ? score : null;
}

function lessonPercent(value) {
  const percent = Number(value);
  return percent >= 0 && percent <= 1000 ? percent : 0;
}

export function getLessonStage(turnTypes, lesson = {}) {
  const types =
    Array.isArray(turnTypes) &&
    turnTypes.length >= 1 &&
    turnTypes.length <= OTHER_EXAM_MAX_TURNS &&
    isValidTurnTypes(turnTypes, turnTypes.length)
      ? [...turnTypes]
      : defaultTurnTypes(LESSON_DEFAULT_TURN_COUNTS);
  const clearScore = lessonScore(lesson.clearScore);
  const perfectScore = lessonScore(lesson.perfectScore);
  return {
    id: LESSON_STAGE_ID,
    type: "produceExam",
    lesson: true,
    name: null,
    plan: "free",
    turnCounts: countTurnTypes(types),
    firstTurns: { vocal: 1 / 3, dance: 1 / 3, visual: 1 / 3 },
    criteria: { vocal: 0, dance: 0, visual: 0 },
    linkTurnCounts: [],
    turnTypes: types,
    cheers: [],
    cheersEntered: false,
    effects: [],
    clearScore,
    perfectScore,
    bonusPercent: lessonPercent(lesson.bonusPercent),
    // The lesson ends here: at Perfect, or at CLEAR when it shows none.
    passScore: perfectScore || clearScore || undefined,
  };
}

// What a produce exam or lesson keeps of the player's input: the turn
// order, the 応援 once entered, and a lesson's lines and %.
export function customStageOf(stage) {
  const custom = { turnTypes: stage.turnTypes };
  if (stage.cheersEntered) custom.cheers = stage.cheers;
  if (stage.lesson) {
    if (stage.clearScore) custom.clearScore = stage.clearScore;
    if (stage.perfectScore) custom.perfectScore = stage.perfectScore;
    if (stage.bonusPercent) custom.bonusPercent = stage.bonusPercent;
  }
  return custom;
}

export function getStage(stageId, customStage) {
  if (stageId == "custom") return customStage;
  if (stageId == LESSON_STAGE_ID) {
    return getLessonStage(customStage?.turnTypes, customStage || {});
  }
  if (stageId == OTHER_EXAM_STAGE_ID) {
    return getOtherExamStage(customStage?.turnTypes, customStage?.cheers);
  }
  const examId = produceExamIdOf(stageId);
  if (examId) {
    return getProduceExamStage(
      examId,
      customStage?.turnTypes,
      customStage?.cheers,
    );
  }
  return (stageId && Stages.getById(stageId)) || FALLBACK_STAGE;
}

export function knownStageId(stageId) {
  if (
    stageId == "custom" ||
    isProduceExamStageId(stageId) ||
    (stageId && Stages.getById(stageId))
  ) {
    return stageId;
  }
  return null;
}
