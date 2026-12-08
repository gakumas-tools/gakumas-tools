import { memo, useContext } from "react";
import { useTranslations } from "next-intl";
import { LESSON_MAX_SCORE } from "gakumas-loadout";
import Input from "@/components/Input";
import LoadoutContext, {
  LoadoutActionsContext,
} from "@/contexts/LoadoutContext";
import styles from "./StageLesson.module.scss";

// A lesson's lines as its screen shows them (CLEARまで, PERFECTまで) and the
// stat's % from the produce screen, which the gain adds to the score.
function StageLesson() {
  const t = useTranslations("StageLesson");
  const { stage } = useContext(LoadoutContext);
  const { setLessonField } = useContext(LoadoutActionsContext);

  if (!stage.lesson) return null;

  const fields = [
    { key: "clearScore", max: LESSON_MAX_SCORE, round: true },
    { key: "perfectScore", max: LESSON_MAX_SCORE, round: true },
    { key: "bonusPercent", max: 1000, step: 0.1 },
  ];

  return (
    <div className={styles.stageLesson}>
      <div className={styles.fields}>
        {fields.map(({ key, max, round, step }) => (
          <div key={key} className={styles.field}>
            <label htmlFor={`lesson_${key}`}>{t(key)}</label>
            <Input
              id={`lesson_${key}`}
              className={styles.input}
              type="number"
              round={round}
              step={step}
              min={0}
              max={max}
              value={stage[key] || null}
              placeholder="0"
              onChange={(value) => setLessonField(key, value || null)}
            />
          </div>
        ))}
      </div>
      <p className={styles.note}>{t("note")}</p>
    </div>
  );
}

export default memo(StageLesson);
