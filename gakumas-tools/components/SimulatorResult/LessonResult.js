import { memo, useMemo } from "react";
import { useTranslations } from "next-intl";
import { lessonResult, storedLessonResult } from "@/utils/lessonResult";
import { formatChance } from "@/utils/targetChance";
import styles from "./SimulatorResult.module.scss";

// A lesson's runs: how many reach CLEAR and Perfect, the turns they take
// (a lesson ends at its last line) and the stat they give on average.
// A saved or shared run passes the readout it kept as `stored`.
function LessonResult({ scores, scoreStats, stage, stored }) {
  const t = useTranslations("SimulatorResult");
  const result = useMemo(
    () =>
      stored !== undefined
        ? storedLessonResult(stored)
        : lessonResult(scores, scoreStats, stage),
    [stored, scores, scoreStats, stage],
  );
  if (!result) return null;

  const rows = [];
  for (const key of ["clear", "perfect"]) {
    const chance = result[key];
    if (!chance) continue;
    rows.push([
      t(`lesson_${key}`),
      t("lessonChance", {
        chance: formatChance(chance.rate),
        reached: chance.reached,
        runs: chance.runs,
      }),
    ]);
  }
  if (result.turnsUsed != null) {
    rows.push([
      t("lessonTurns"),
      t("lessonTurnsValue", {
        turns: result.turnsUsed.toFixed(1),
        count: result.turnCount,
      }),
    ]);
  }
  rows.push([
    t("lessonGain"),
    t("lessonGainValue", {
      gain: Math.round(result.gain).toLocaleString("en-US"),
      percent: result.bonusPercent,
    }),
  ]);

  return (
    <div role="status">
      <dl className={styles.lessonResult}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.lessonRow}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {!result.clear && !result.perfect && (
        <p className={styles.lessonHint}>{t("lessonHint")}</p>
      )}
    </div>
  );
}

export default memo(LessonResult);
