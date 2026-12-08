import { memo, useMemo } from "react";
import { useTranslations } from "next-intl";
import Input from "@/components/Input";
import { formatChance, targetChance } from "@/utils/targetChance";
import styles from "./SimulatorResult.module.scss";
import useStoredTarget from "./useStoredTarget";

// How many of the simulated runs reach a score the player names: a lesson's
// Perfect line, an exam's pass line, a rank border. Remembered per stage.
function TargetChance({ scores, stageId }) {
  const t = useTranslations("SimulatorResult");
  const [target, change] = useStoredTarget(stageId);

  const chance = useMemo(() => targetChance(scores, target), [scores, target]);

  return (
    <div className={styles.targetChance}>
      <label htmlFor="target_score">{t("targetScore")}</label>
      <Input
        id="target_score"
        className={styles.targetInput}
        type="number"
        round
        min={0}
        value={target}
        placeholder="0"
        onChange={change}
      />
      <span className={styles.targetResult} role="status">
        {chance
          ? t("targetChance", {
              chance: formatChance(chance.rate),
              reached: chance.reached,
              runs: chance.runs,
            })
          : t("targetHint")}
      </span>
    </div>
  );
}

export default memo(TargetChance);
