import React, { memo, useState } from "react";
import { useTranslations } from "next-intl";
import { PDrinks, SkillCards } from "gakumas-data";
import Button from "@/components/Button";
import Collapse from "@/components/Collapse";
import EntityIcon from "@/components/EntityIcon";
import c from "@/utils/classNames";
import { EntityTypes } from "@/utils/entities";
import HandState from "./HandState";
import HandTitle from "./HandTitle";
import SetHandModal from "./SetHandModal";
import SetValuesModal from "./SetValuesModal";
import styles from "./SimulatorLogs.module.scss";

function InteractiveHand({
  handCards,
  scores,
  selectedIndex,
  state,
  idolId,
  pendingDecision,
  onDecision,
}) {
  const t = useTranslations("stage");

  const [expanded, setExpanded] = useState(true);
  const [settingHand, setSettingHand] = useState(false);
  const [settingValues, setSettingValues] = useState(false);

  const handRef = React.useRef(null);
  React.useEffect(() => {
    if (handRef.current) {
      handRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  const getCardIndex = (i) => {
    return pendingDecision?.handCards[i];
  };

  const isCardUsable = (i) => {
    const cardIndex = getCardIndex(i);
    return pendingDecision?.usableCards.includes(cardIndex);
  };

  const handleCardClick = (i) => {
    const cardIndex = getCardIndex(i);
    if (isCardUsable(i)) {
      onDecision(cardIndex);
    }
  };

  const handleEndTurn = () => {
    onDecision(null);
  };

  // The simulator's expected final score after each play, when shown.
  const suggestions = pendingDecision?.suggestions;
  const expectedFor = (cardIndex) =>
    suggestions?.plays.find((play) => play.card === cardIndex)?.mean;
  const formatScore = (score) => Math.round(score).toLocaleString("en-US");
  const best = suggestions?.best;
  const bestName =
    best &&
    (best.card == null
      ? t("skip")
      : (({ id, level }) => SkillCards.getAtLevel(id, level).name)(
          handCards[pendingDecision.handCards.indexOf(best.card)]
        ));

  // The P-drinks still held: one may be drunk now, before the next card.
  const pDrinks = pendingDecision?.pDrinks || [];

  return (
    <div ref={handRef} className={c(styles.hand, styles.pending)}>
      <HandTitle
        expanded={expanded}
        onToggle={() => setExpanded(!expanded)}
      />
      <Collapse open={expanded}>
        <HandState state={state} />
      </Collapse>
      {best && (
        <div className={styles.simulatorPick}>
          {t("simulatorPick", {
            name: bestName,
            score: formatScore(best.mean),
          })}
        </div>
      )}
      <div className={styles.handCards}>
        {handCards.map((card, i) => (
          <button
            key={i}
            type="button"
            className={c(
              styles.handCard,
              i === selectedIndex && styles.selected,
              best && best.card === getCardIndex(i) && styles.selected,
              scores[i] === -Infinity && styles.unusable,
              styles.interactive,
              !isCardUsable(i) && styles.unusable
            )}
            onClick={() => handleCardClick(i)}
            disabled={!isCardUsable(i)}
          >
            <div className={styles.imgWrapper}>
              <EntityIcon
                type={EntityTypes.SKILL_CARD}
                id={card.id}
                level={card.level}
                customizations={card.c}
                idolId={idolId}
                size="fill"
              />
            </div>
            <span className={styles.cardName}>
              {SkillCards.getAtLevel(card.id, card.level).name}
            </span>
            {expectedFor(getCardIndex(i)) != null && (
              <span className={styles.cardScore}>
                {formatScore(expectedFor(getCardIndex(i)))}
              </span>
            )}
          </button>
        ))}
      </div>
      {pDrinks.length > 0 && (
        <div className={styles.pDrinks}>
          {pDrinks.map((id, index) => (
            <Button
              key={index}
              size="sm"
              onClick={() => onDecision({ pDrink: index })}
              ariaLabel={t("drink", { name: PDrinks.getById(id).name })}
            >
              <span className={styles.pDrinkIcon}>
                <EntityIcon type={EntityTypes.P_DRINK} id={id} size="fill" />
              </span>
              {PDrinks.getById(id).name}
            </Button>
          ))}
        </div>
      )}
      <div className={styles.skip}>
        {pendingDecision?.state && !pendingDecision.fixedDraws && (
          <>
            <Button onClick={() => setSettingHand(true)}>{t("setHand")}</Button>
            <Button onClick={() => setSettingValues(true)}>
              {t("setValues")}
            </Button>
          </>
        )}
        <Button fill onClick={handleEndTurn}>
          {t("skip")}
          {expectedFor(null) != null && ` · ${formatScore(expectedFor(null))}`}
        </Button>
      </div>
      {settingHand && (
        <SetHandModal
          state={pendingDecision.state}
          idolId={idolId}
          onClose={() => setSettingHand(false)}
          onConfirm={(cards) => {
            setSettingHand(false);
            onDecision({ setHand: cards });
          }}
        />
      )}
      {settingValues && (
        <SetValuesModal
          state={pendingDecision.state}
          plan={pendingDecision.plan}
          maxStamina={pendingDecision.maxStamina}
          onClose={() => setSettingValues(false)}
          onConfirm={(values) => {
            setSettingValues(false);
            onDecision({ setValues: values });
          }}
        />
      )}
    </div>
  );
}

export default memo(InteractiveHand);
