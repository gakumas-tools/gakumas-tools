"use client";
import { memo } from "react";
import { useTranslations } from "next-intl";
import { getStage } from "gakumas-loadout";
import Button from "@/components/Button";
import Select from "@/components/Select";
import SharedRunsList from "@/components/SharedRunsList";
import { useRouter } from "@/i18n/routing";
import { formatStageName } from "@/utils/stages";
import styles from "./SharedRunsBrowse.module.scss";

// A contest season's board: each of its stages' listed runs, ranked by the
// score the site simulated, one row per account (its best run there).
// children head its card (the page's title and view switch).
function SeasonBoard({ seasons, season, board, children }) {
  const t = useTranslations("SharedRunsBrowse");
  const tStage = useTranslations("StageSummary");
  const router = useRouter();

  const options = seasons.map((value) => ({
    value,
    label: t("seasonOption", { season: value }),
  }));

  function pickSeason(value) {
    router.push({ pathname: "/shared", query: { season: String(value) } });
  }

  return (
    <>
      <div className={styles.header}>
        {children}
        <label className={styles.stagePicker}>
          {t("season")}
          <Select
            value={season}
            options={options}
            onChange={pickSeason}
            size="sm"
          />
        </label>
        <p className={styles.seasonHint}>{t("seasonHint")}</p>
      </div>
      {board.map(({ stageId, runs }) => (
        <section key={stageId} className={styles.seasonStage}>
          <h3 className={styles.seasonStageName}>
            {formatStageName(getStage(stageId), tStage)}
          </h3>
          {runs.length ? (
            <SharedRunsList runs={runs} stageId={stageId} ranked />
          ) : (
            <div className={styles.empty}>
              <p>{t("seasonEmpty")}</p>
              <Button href="/simulator" style="primary" size="sm">
                {t("emptyAction")}
              </Button>
            </div>
          )}
        </section>
      ))}
    </>
  );
}

export default memo(SeasonBoard);
