import { Idols, PIdols } from "gakumas-data";

// The idol a produce exam row is for, as its name gives it:
// "初 プロ 最終試験 (花海咲季・好印象)" → "花海咲季". Null when the name
// names no idol (the exam with no row, the lesson).
export function examIdolName(name) {
  const match = /\(([^)・]+)/.exec(name || "");
  return match ? match[1].replace(/\s/g, "") : null;
}

/**
 * Produce exams with the P-idol's own idol's exams first, each group in
 * the order given. Only the order changes. With no P-idol, or one with no
 * exam rows, the list comes back as it was.
 */
export function examsForPIdolFirst(exams, pIdolId) {
  const idolId = PIdols.getById(pIdolId)?.idolId;
  const idolName = Idols.getById(idolId)?.name?.replace(/\s/g, "");
  if (!idolName) return exams;
  const own = [];
  const rest = [];
  for (const exam of exams) {
    (examIdolName(exam.name) == idolName ? own : rest).push(exam);
  }
  return own.length ? [...own, ...rest] : exams;
}
