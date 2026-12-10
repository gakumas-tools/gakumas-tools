import { memo, useContext, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FaPlus, FaXmark } from "react-icons/fa6";
import {
  CHEER_CONDITIONS,
  CHEER_KINDS,
  cheerCondHasMin,
  isValidCheer,
  serializeCheers,
  sortCheers,
} from "gakumas-loadout";
import Button from "@/components/Button";
import IconButton from "@/components/IconButton";
import Input from "@/components/Input";
import Select from "@/components/Select";
import LoadoutContext, {
  LoadoutActionsContext,
} from "@/contexts/LoadoutContext";
import styles from "./StageCheers.module.scss";

// The words after a condition's number, as the game writes them.
const COND_UNITS = {
  goodConditionTurns: "condMinUnitTurns",
  concentration: "condMinUnitValue",
  genki: "condMinUnitValue",
};

// Kinds the game gives in turns (消費体力減少5ターン, 好調4ターン).
const TURN_KINDS = ["halfCost", "goodCondition", "perfectCondition"];

// The 応援 a produce exam shows on its turn bar before it starts, each with
// its turn and amount. They change between runs, so the player enters the
// ones their exam shows; until then the exam keeps the ones it was built
// from. Rows being typed stay here until they are whole.
function StageCheers() {
  const t = useTranslations("StageCheers");
  const { stage } = useContext(LoadoutContext);
  const { setCheers } = useContext(LoadoutActionsContext);
  const turnCount = stage.turnTypes?.length || 0;
  const [rows, setRows] = useState(stage.cheers || []);
  const pushed = useRef(null);

  // A loadout loaded from elsewhere (history, a shared run) replaces the rows.
  const stageKey = stage.cheers ? serializeCheers(stage.cheers) : "";
  useEffect(() => {
    if (stageKey !== pushed.current) setRows(stage.cheers || []);
    pushed.current = null;
  }, [stageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!stage.turnTypes) return null;

  function update(next) {
    setRows(next);
    const whole = next.filter((cheer) => isValidCheer(cheer, turnCount));
    pushed.current = serializeCheers(sortCheers(whole));
    setCheers(whole);
  }

  function change(index, fields) {
    update(rows.map((row, i) => (i == index ? { ...row, ...fields } : row)));
  }

  function changeKind(index, kind) {
    const { turn, amount, cond } = rows[index];
    const row = { turn, kind, amount };
    if (kind == "scoreBuff") row.turns = null;
    if (kind == "goodImpression") row.min = null;
    else if (cond) row.cond = cond;
    update(rows.map((cur, i) => (i == index ? row : cur)));
  }

  // A cheer's condition: none, or the one the game writes in front of it.
  function changeCond(index, on) {
    const { cond, ...row } = rows[index];
    if (on != "always") row.cond = cheerCondHasMin(on) ? { on, min: null } : { on };
    update(rows.map((cur, i) => (i == index ? row : cur)));
  }

  function add() {
    const last = rows[rows.length - 1];
    const turn = Math.min((last?.turn || 0) + 1, turnCount);
    update([...rows, { turn, kind: "genki", amount: null }]);
  }

  function reset() {
    pushed.current = null;
    setCheers(null);
  }

  const turns = Array.from({ length: turnCount }, (_, i) => ({
    value: i + 1,
    label: t("turn", { turn: i + 1 }),
  }));
  const kinds = CHEER_KINDS.map((kind) => ({ value: kind, label: t(kind) }));
  const conds = ["always", ...CHEER_CONDITIONS].map((on) => ({
    value: on,
    label: t(`cond.${on}`),
  }));

  return (
    <div className={styles.stageCheers}>
      <label>{t("label")}</label>
      {!stage.cheersEntered && !stage.otherExam && (
        <p className={styles.note}>{t("examNote")}</p>
      )}
      {rows.length == 0 && <p className={styles.note}>{t("none")}</p>}
      {rows.map((row, i) => (
        <div
          key={i}
          className={styles.row}
          aria-invalid={!isValidCheer(row, turnCount) || undefined}
        >
          <Select
            size="sm"
            value={row.turn}
            options={turns}
            onChange={(turn) => change(i, { turn })}
            aria-label={t("turnLabel", { index: i + 1 })}
          />
          <Select
            size="sm"
            value={row.kind}
            options={kinds}
            onChange={(kind) => changeKind(i, kind)}
            aria-label={t("kindLabel", { index: i + 1 })}
          />
          {row.kind != "goodImpression" && (
            <span className={styles.values}>
              <Select
                size="sm"
                value={row.cond?.on || "always"}
                options={conds}
                onChange={(on) => changeCond(i, on)}
                aria-label={t("condLabel", { index: i + 1 })}
              />
              {row.cond && cheerCondHasMin(row.cond.on) && (
                <>
                  <Input
                    className={styles.input}
                    type="number"
                    round
                    min={1}
                    value={row.cond.min}
                    aria-label={t("condMinLabel", { index: i + 1 })}
                    onChange={(min) => change(i, { cond: { ...row.cond, min } })}
                  />
                  <span className={styles.unit}>
                    {t(COND_UNITS[row.cond.on] || "condMinUnit")}
                  </span>
                </>
              )}
            </span>
          )}
          <span className={styles.values}>
            {row.kind == "goodImpression" && (
              <>
                <Input
                  className={styles.input}
                  type="number"
                  round
                  min={0}
                  value={row.min}
                  placeholder={t("minPlaceholder")}
                  aria-label={t("minLabel", { index: i + 1 })}
                  onChange={(min) => change(i, { min })}
                />
                <span className={styles.unit}>{t("minUnit")}</span>
              </>
            )}
            <span className={styles.unit}>+</span>
            <Input
              className={styles.input}
              type="number"
              round
              min={1}
              value={row.amount}
              aria-label={t("amountLabel", { index: i + 1 })}
              onChange={(amount) => change(i, { amount })}
            />
            {TURN_KINDS.includes(row.kind) && (
              <span className={styles.unit}>{t("turnsUnit")}</span>
            )}
            {row.kind == "scoreBuff" && (
              <>
                <span className={styles.unit}>%</span>
                <Input
                  className={styles.input}
                  type="number"
                  round
                  min={1}
                  value={row.turns}
                  aria-label={t("buffTurnsLabel", { index: i + 1 })}
                  onChange={(turns) => change(i, { turns })}
                />
                <span className={styles.unit}>{t("turnsUnit")}</span>
              </>
            )}
            <IconButton
              icon={FaXmark}
              size="small"
              ariaLabel={t("remove", { index: i + 1 })}
              onClick={() => update(rows.filter((_, j) => j != i))}
            />
          </span>
        </div>
      ))}
      <div className={styles.actions}>
        <Button size="sm" onClick={add}>
          <FaPlus /> {t("add")}
        </Button>
        {stage.cheersEntered && !stage.otherExam && (
          <Button size="sm" style="secondary" onClick={reset}>
            {t("reset")}
          </Button>
        )}
      </div>
    </div>
  );
}

export default memo(StageCheers);
