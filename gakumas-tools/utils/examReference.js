import { ProduceExams } from "gakumas-data";
import { getProduceExamStage, produceExamIdOf, produceExamStageId } from "gakumas-loadout";
import { stagePath } from "./stageReference";

// The reference pages for produce exams: listed with the stages, each at
// /dex/reference/stages/exam-<id>, with its turn split and 応援.

export function examPath(examId) {
  return stagePath(produceExamStageId(examId));
}

// Only "exam-<id>" of an exam row has a page.
export function getReferenceExam(id) {
  const examId = produceExamIdOf(String(id));
  return examId ? getProduceExamStage(examId) : null;
}

export function referenceExams() {
  return ProduceExams.getAll().map((exam) => getProduceExamStage(exam.id));
}

export function examPaths() {
  return ProduceExams.getAll().map((exam) => examPath(exam.id));
}

// 応援 as the exam's turn list words them, in Japanese in every locale.
const CONDITIONS = {
  preservationTimes: (n) => `温存になった回数が${n}回以上の場合、`,
  strengthTimes: (n) => `強気になった回数が${n}回以上の場合、`,
  fullPowerTimes: (n) => `全力になった回数が${n}回以上の場合、`,
  goodImpressionTurns: (n) => `好印象が${n}以上の場合、`,
  concentration: (n) => `集中が${n}以上の場合、`,
  genki: (n) => `元気が${n}以上の場合、`,
  goodConditionTurns: (n) =>
    n == 1 ? "好調状態の場合、" : `好調が${n}ターン以上の場合、`,
};
const GIFTS = {
  genki: (n) => `元気+${n}`,
  stamina: (n) => `体力回復${n}`,
  halfCostTurns: (n) => `消費体力減少${n}ターン`,
  fullPowerCharge: (n) => `全力値+${n}`,
  goodConditionTurns: (n) => `好調${n}ターン`,
  perfectConditionTurns: (n) => `絶好調${n}ターン`,
  concentration: (n) => `集中+${n}`,
  motivation: (n) => `やる気+${n}`,
  goodImpressionTurns: (n) => `好印象+${n}`,
  score: (n) => `スコア+${n}`,
};

const numberOf = (node) => (node?.type == "number" ? node.value : null);

function conditionText(cond) {
  if (cond?.type == "identifier" && cond.name == "isStrength") return "強気の場合、";
  if (cond?.type != "comparison" || cond.op != ">=") return null;
  const word = CONDITIONS[cond.left?.name];
  const n = numberOf(cond.right);
  return word && n != null ? word(n) : null;
}

function giftText(action) {
  if (action?.type == "assignment" && action.op == "+=") {
    const word = GIFTS[action.lhs];
    const n = numberOf(action.rhs);
    return word && n != null ? word(n) : null;
  }
  if (action?.type == "call" && action.name == "setScoreBuff") {
    const [buff, turns] = action.args.map(numberOf);
    if (buff == null || turns == null) return null;
    return `スコア上昇量増加${Math.round(buff * 100)}%（${turns}ターン）`;
  }
  return null;
}

function cheerLine(effect) {
  if (effect?.phase != "startOfTurn" || effect.actions?.length != 1) return null;
  const [timing, ...rest] = effect.conditions || [];
  if (timing?.left?.name != "turnsElapsed" || timing.op != "==") return null;
  const after = numberOf(timing.right);
  const conds = rest.map(conditionText);
  const gift = giftText(effect.actions[0]);
  if (after == null || conds.some((c) => c == null) || gift == null) return null;
  return { after, text: `${after}ターン後 ${conds.join("")}${gift}` };
}

/**
 * The exam's 応援, one line each ({ after, text }, after = turns before it
 * comes), or null when one of them can't be worded, so a page never shows
 * part of the list.
 */
export function examCheerLines(exam) {
  const lines = (exam?.effects || []).map(cheerLine);
  return lines.every(Boolean) ? lines : null;
}
