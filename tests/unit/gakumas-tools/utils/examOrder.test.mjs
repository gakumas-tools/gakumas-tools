import { test } from "node:test";
import assert from "node:assert/strict";
import { PIdols } from "gakumas-data";
import {
  examIdolName,
  examsForPIdolFirst,
} from "../../../../gakumas-tools/utils/examOrder";

const exams = [
  { id: 1, name: "初 プロ 最終試験 (花海咲季・好印象)" },
  { id: 2, name: "初 プロ 中間試験 (花海咲季)" },
  { id: 3, name: "初 レギュラー 中間試験 (秦谷美鈴)" },
  { id: 4, name: "初 レギュラー 最終試験 (秦谷美鈴・強気)" },
  { id: "exam-other", name: "Other exam" },
];
const ids = (list) => list.map((e) => e.id);
const pIdolOf = (idolId) =>
  PIdols.getAll().find((p) => p.idolId == idolId).id;

test("examIdolName reads the idol from the row's brackets", () => {
  assert.equal(examIdolName("初 プロ 最終試験 (花海咲季・好印象)"), "花海咲季");
  assert.equal(examIdolName("初 プロ 中間試験 (花海咲季)"), "花海咲季");
  assert.equal(examIdolName("Other exam"), null);
  assert.equal(examIdolName(undefined), null);
});

test("the P-idol's own exams come first, each group in its order", () => {
  // idol 12 is 秦谷 美鈴 (idols.csv writes a space; exam names don't).
  assert.deepEqual(ids(examsForPIdolFirst(exams, pIdolOf(12))), [3, 4, 1, 2, "exam-other"]);
  assert.deepEqual(ids(examsForPIdolFirst(exams, pIdolOf(1))), [1, 2, 3, 4, "exam-other"]);
});

test("no P-idol, an unknown one, or one with no exams leaves the list as it was", () => {
  assert.equal(examsForPIdolFirst(exams, null), exams);
  assert.equal(examsForPIdolFirst(exams, 999999), exams);
  assert.equal(examsForPIdolFirst(exams, pIdolOf(2)), exams);
});
