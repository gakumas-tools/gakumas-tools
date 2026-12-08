import { memo, useContext } from "react";
import { useTranslations } from "next-intl";
import { FaMinus, FaPlus } from "react-icons/fa6";
import { OTHER_EXAM_MAX_TURNS, TURN_TYPES } from "gakumas-loadout";
import IconButton from "@/components/IconButton";
import LoadoutContext, { LoadoutActionsContext } from "@/contexts/LoadoutContext";
import c from "@/utils/classNames";
import styles from "./TurnOrder.module.scss";

// A produce exam shows its turn order before it starts, and it changes
// between runs. Each tap cycles one turn through Vo, Da and Vi. An exam
// with no row also takes its number of turns from the player, and so does a
// lesson, whose turns are all one type: a tap there turns them all.
function TurnOrder() {
  const t = useTranslations("TurnOrder");
  const { stage } = useContext(LoadoutContext);
  const { setTurnType, setTurnTypes } = useContext(LoadoutActionsContext);

  if (!stage.turnTypes) return null;

  function cycle(turnIndex) {
    const current = TURN_TYPES.indexOf(stage.turnTypes[turnIndex]);
    const next = TURN_TYPES[(current + 1) % TURN_TYPES.length];
    if (stage.lesson) {
      setTurnTypes(stage.turnTypes.map(() => next));
    } else {
      setTurnType(turnIndex, next);
    }
  }

  const turnCount = stage.turnTypes.length;

  function addTurn() {
    setTurnTypes([...stage.turnTypes, stage.turnTypes[turnCount - 1]]);
  }

  function removeTurn() {
    setTurnTypes(stage.turnTypes.slice(0, -1));
  }

  return (
    <div className={styles.turnOrder}>
      <label>{t("label")}</label>
      {stage.otherExam && <p className={styles.note}>{t("otherExamNote")}</p>}
      {stage.lesson && <p className={styles.note}>{t("lessonNote")}</p>}
      <div className={styles.turns}>
        {stage.turnTypes.map((type, i) => (
          <button
            key={i}
            type="button"
            className={c(styles.turn, styles[type])}
            aria-label={t("turnLabel", { turn: i + 1, type: t(type) })}
            onClick={() => cycle(i)}
          >
            {t(`${type}Short`)}
          </button>
        ))}
        {(stage.otherExam || stage.lesson) && (
          <span className={styles.count}>
            <IconButton
              icon={FaMinus}
              size="small"
              ariaLabel={t("removeTurn")}
              disabled={turnCount <= 1}
              onClick={removeTurn}
            />
            <IconButton
              icon={FaPlus}
              size="small"
              ariaLabel={t("addTurn")}
              disabled={turnCount >= OTHER_EXAM_MAX_TURNS}
              onClick={addTurn}
            />
          </span>
        )}
      </div>
    </div>
  );
}

export default memo(TurnOrder);
