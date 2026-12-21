"use client";
import { memo, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import Button from "@/components/Button";
import LoadoutSummary from "@/components/LoadoutHistory/LoadoutSummary";
import { previewLoadoutFromSearchParams } from "@/utils/previewLoadout";
import styles from "@/components/SharedRunsList/SharedRunsList.module.scss";

// Loadouts players are passing around as simulator links, most opened first
// (listSharedLoadouts): each shows what it carries, how many opened it, and
// opens it in the simulator. No names and no scores: a link carries neither.
function SharedLoadoutsList({ loadouts }) {
  const tRun = useTranslations("SharedRun");
  const t = useTranslations("StagePage");
  const locale = useLocale();

  const listed = useMemo(
    () =>
      loadouts
        .map((shared) => {
          try {
            const loadout = previewLoadoutFromSearchParams(
              new URLSearchParams(shared.query),
            );
            return { ...shared, loadout };
          } catch {
            return null;
          }
        })
        .filter(Boolean),
    [loadouts],
  );

  return (
    <ol className={styles.runs}>
      {listed.map(({ query, openedBy, openedByMore, loadout }, i) => (
        <li key={query} className={styles.run}>
          <div className={styles.runLink}>
            <span className={styles.rank}>{i + 1}</span>
            <span className={styles.opened}>
              {tRun(openedByMore ? "openedByMore" : "openedBy", {
                count: openedBy,
              })}
            </span>
          </div>
          <LoadoutSummary loadout={loadout} showStage={false} />
          <div>
            <Button href={`/simulator?${query}`} locale={locale} reload>
              {t("openSimulator")}
            </Button>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default memo(SharedLoadoutsList);
