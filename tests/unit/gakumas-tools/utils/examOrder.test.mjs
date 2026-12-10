import { test } from "node:test";
import assert from "node:assert/strict";
import { Idols, ProduceExams } from "gakumas-data";
import {
  isExamForIdol,
  orderExamsForIdol,
} from "../../../../gakumas-tools/utils/examOrder.js";

const exams = [
  { id: 1, name: "初 プロ 最終試験 (花海咲季・好印象)" },
  { id: 3, name: "初 レギュラー 中間試験 (秦谷美鈴)" },
  { id: 2, name: "初 プロ 中間試験 (花海咲季)" },
  { id: "other" },
  { id: "lesson" },
];

test("an exam matches its idol with or without the name's space", () => {
  assert.equal(isExamForIdol(exams[0], "花海 咲季"), true);
  assert.equal(isExamForIdol(exams[2], "花海咲季"), true);
  assert.equal(isExamForIdol(exams[1], "花海 咲季"), false);
  assert.equal(isExamForIdol(exams[3], "花海 咲季"), false);
  assert.equal(isExamForIdol(exams[0], undefined), false);
});

test("the idol's exams come first, each group in listed order", () => {
  assert.deepEqual(
    orderExamsForIdol(exams, "花海 咲季").map((e) => e.id),
    [1, 2, 3, "other", "lesson"],
  );
});

test("no idol, or one with no rows, leaves the list as it is", () => {
  assert.equal(orderExamsForIdol(exams, undefined), exams);
  assert.equal(orderExamsForIdol(exams, "月村 手毬"), exams);
});

test("every exam row names an idol the data knows", () => {
  const names = Idols.getAll().map((idol) => idol.name);
  for (const exam of ProduceExams.getAll()) {
    assert.ok(
      names.some((name) => isExamForIdol(exam, name)),
      `row ${exam.id} (${exam.name}) names no known idol`,
    );
  }
});
