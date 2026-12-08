import { memo, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import Input from "@/components/Input";
import { formatChance, targetChance } from "@/utils/targetChance";
import styles from "./SimulatorResult.module.scss";

const STORAGE_PREFIX = "simulatorTarget:";

// How many of the simulated runs reach a score the player names: a lesson's
// Perfect line, an exam's pass line, a rank border. Remembered per stage.
function TargetChance({ scores, stageId }) {
  const t = useTranslations("SimulatorResult");
  const [target, setTarget] = useState(null);

  useEffect(() => {
    try {
      const saved = parseInt(
        localStorage.getItem(STORAGE_PREFIX + stageId),
        10,
      );
      setTarget(saved > 0 ? saved : null);
    } catch {
      setTarget(null);
    }
  }, [stageId]);

  function change(value) {
    setTarget(value);
    try {
      if (value > 0) localStorage.setItem(STORAGE_PREFIX + stageId, value);
      else localStorage.removeItem(STORAGE_PREFIX + stageId);
    } catch {
      // storage blocked: the target still works for this visit.
    }
  }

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
