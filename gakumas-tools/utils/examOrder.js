// The produce exam rows are named for the idol they were seen with, as
// "初 プロ 最終試験 (花海咲季・好印象)". Put the rows of the loadout's idol
// first, keeping each group in its listed order. Rows without an idol in
// their name (the player-entered exam, the lesson) stay where they were
// relative to the rest. Only the order changes.

function compact(name) {
  return String(name || "").replace(/\s+/g, "");
}

export function isExamForIdol(exam, idolName) {
  const idol = compact(idolName);
  if (!idol || !exam?.name) return false;
  const match = compact(exam.name).match(/\(([^)・]+)/);
  return !!match && match[1] == idol;
}

export function orderExamsForIdol(exams, idolName) {
  const mine = exams.filter((exam) => isExamForIdol(exam, idolName));
  if (!mine.length) return exams;
  return [...mine, ...exams.filter((exam) => !mine.includes(exam))];
}
