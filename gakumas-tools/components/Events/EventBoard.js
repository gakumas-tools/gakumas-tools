import { memo } from "react";
import { useTranslations } from "next-intl";
import LoadoutSummary from "@/components/LoadoutHistory/LoadoutSummary";
import Table from "@/components/Table";
import styles from "./Events.module.scss";

// An event's board: each account's best, as the site's replay scored it,
// with the loadout it was played with when players bring their own.
function EventBoard({ board, showLoadouts = false }) {
  const t = useTranslations("Events");

  if (!board.length) return <p className={styles.hint}>{t("boardEmpty")}</p>;
  return (
    <Table
      className={styles.board}
      headers={[t("rank"), t("player"), t("score")]}
      widths={["15%", "55%", "30%"]}
      rows={board.map(({ rank, name, score, loadout, rescoredFrom, rescoreError }) => [
        rank,
        showLoadouts && loadout ? (
          <div className={styles.boardLoadout}>
            <span>{name ?? t("noName")}</span>
            <span className={styles.hint}>
              {t("params", {
                vocal: loadout.params[0],
                dance: loadout.params[1],
                visual: loadout.params[2],
                stamina: loadout.params[3],
              })}
            </span>
            <LoadoutSummary loadout={loadout} showStage={false} />
          </div>
        ) : (
          (name ?? t("noName"))
        ),
        rescoredFrom != null || rescoreError ? (
          <div className={styles.boardLoadout}>
            <span>{score.toLocaleString("en-US")}</span>
            <span className={rescoreError ? styles.error : styles.hint}>
              {rescoreError
                ? t("rescoreError")
                : t("rescoredFrom", { score: rescoredFrom.toLocaleString("en-US") })}
            </span>
          </div>
        ) : (
          score.toLocaleString("en-US")
        ),
      ])}
    />
  );
}

export default memo(EventBoard);
