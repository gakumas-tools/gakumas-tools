import { test } from "node:test";
import assert from "node:assert/strict";
import { ProduceExams } from "gakumas-data";
import {
  examCheerLines,
  examPath,
  examPaths,
  getReferenceExam,
  referenceExams,
} from "../../../../gakumas-tools/utils/examReference";

test("every exam row has a page", () => {
  const exams = ProduceExams.getAll();
  assert.equal(referenceExams().length, exams.length);
  assert.deepEqual(
    examPaths(),
    exams.map((e) => `/dex/reference/stages/exam-${e.id}`),
  );
  assert.equal(examPath(5), "/dex/reference/stages/exam-5");
  assert.equal(getReferenceExam("exam-5").produceExamId, 5);
  for (const id of ["5", 5, "exam-", "exam-x", "exam-999", "exam-other", "lesson"]) {
    assert.equal(getReferenceExam(id), null, String(id));
  }
});

test("every exam's 応援 can be worded", () => {
  for (const exam of ProduceExams.getAll()) {
    assert.ok(examCheerLines(exam), exam.name);
  }
});

// The rows whose source quotes the 応援 as the turn list words them.
test("応援 read as the game words them", () => {
  for (const exam of ProduceExams.getAll()) {
    const quoted = /; 応援 (.*?); split/.exec(exam.source || "")?.[1];
    if (!quoted) continue;
    assert.equal(
      examCheerLines(exam)
        .map((l) => l.text)
        .join(", "),
      quoted,
      exam.name,
    );
  }
  assert.equal(
    examCheerLines(ProduceExams.getById(5))[1].text,
    "3ターン後 温存になった回数が1回以上の場合、スコア上昇量増加50%（3ターン）",
  );
  assert.deepEqual(examCheerLines(ProduceExams.getById(2)), []);
});

test("a 応援 it can't word hides the list", () => {
  const exam = ProduceExams.getById(5);
  const odd = {
    ...exam,
    effects: [
      ...exam.effects,
      { ...exam.effects[0], actions: [{ type: "call", name: "unknown", args: [] }] },
    ],
  };
  assert.equal(examCheerLines(odd), null);
});

test("rows 4 to 9 quote their 応援", () => {
  for (const id of [4, 5, 6, 7, 8, 9]) {
    assert.match(ProduceExams.getById(id).source, /; 応援 .*?; split/, String(id));
  }
});
